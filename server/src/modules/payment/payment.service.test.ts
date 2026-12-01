import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  queryRaw: vi.fn(),
  orderFindFirst: vi.fn(),
  paymentFindFirst: vi.fn(),
  paymentCount: vi.fn(),
  paymentCreate: vi.fn(),
  razorpayOrderCreate: vi.fn(),
  paymentUpdate: vi.fn(),
  razorpayOrderAll: vi.fn(),
  paymentUpdateMany: vi.fn(),
  paymentFindUniqueOrThrow: vi.fn(),
  razorpayPaymentFetch: vi.fn(),
  paymentFindUnique: vi.fn(),
  orderUpdateMany: vi.fn(),
  webhookEventCreateMany: vi.fn(),
  webhookEventUpdate: vi.fn(),
  orderFindUnique: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    $transaction: mocks.transaction,
    payment: {
      findFirst: mocks.paymentFindFirst,
      findUnique: mocks.paymentFindUnique,
      count: mocks.paymentCount,
      create: mocks.paymentCreate,
      update: mocks.paymentUpdate,
      updateMany: mocks.paymentUpdateMany,
      findUniqueOrThrow: mocks.paymentFindUniqueOrThrow,
    },
  },
}));

vi.mock("../../lib/razorpay.js", () => ({
  razorpay: {
    orders: {
      create: mocks.razorpayOrderCreate,
      all: mocks.razorpayOrderAll,
    },
    payments: {
      fetch: mocks.razorpayPaymentFetch,
    },
  },
}));

vi.mock("../../Config/env.js", () => ({
  env: {
    RAZORPAY_KEY_ID: "rzp_test_mock_key",
    RAZORPAY_KEY_SECRET: "test_secret",
    RAZORPAY_WEBHOOK_SECRET: undefined,
  },
}));

import {
  createRazorpayOrder,
  PaymentServiceError,
  processRazorpayWebhookEvent,
  reservePaymentAttempt,
  verifyPayment,
  verifyRazorpayWebhookSignature,
} from "./payment.service.js";
import { createHmac } from "node:crypto";

const tx = {
  $queryRaw: mocks.queryRaw,

  order: {
    findFirst: mocks.orderFindFirst,
    updateMany: mocks.orderUpdateMany,
    findUnique: mocks.orderFindUnique,
  },

  payment: {
    findFirst: mocks.paymentFindFirst,
    findUnique: mocks.paymentFindUnique,
    count: mocks.paymentCount,
    create: mocks.paymentCreate,
    update: mocks.paymentUpdate,
    updateMany: mocks.paymentUpdateMany,
    findUniqueOrThrow: mocks.paymentFindUniqueOrThrow,
  },

  razorpayWebhookEvent: {
    createMany: mocks.webhookEventCreateMany,
    update: mocks.webhookEventUpdate,
  },
};

const customerId = "11111111-1111-4111-8111-111111111111";
const orderId = "22222222-2222-4222-8222-222222222222";

const onlineOrder = {
  id: orderId,
  total: new Prisma.Decimal("125.50"),
  status: "PLACED",
  paymentMethod: "ONLINE",
  paymentStatus: "PENDING",
};

describe("Payment Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.transaction.mockImplementation(async (callback) => {
      return callback(tx);
    });

    mocks.orderFindFirst.mockResolvedValue(onlineOrder);
    mocks.paymentFindFirst.mockResolvedValue(null);
    mocks.paymentCount.mockResolvedValue(0);
    mocks.paymentCreate.mockResolvedValue({
      id: "33333333-3333-4333-8333-333333333333",
      orderId,
      attemptNumber: 1,
      amountPaise: 12550,
      receipt: "test-receipt",
      currency: "INR",
      gateway: "RAZORPAY",
      status: "CREATING",
    });

    mocks.razorpayOrderCreate.mockResolvedValue({
      id: "order_razorpay_123",
    });

    mocks.paymentUpdate.mockResolvedValue({
      id: "33333333-3333-4333-8333-333333333333",
      orderId,
      amountPaise: 12550,
      currency: "INR",
      receipt: "test-receipt",
      gatewayOrderId: "order_razorpay_123",
      status: "CREATED",
    });

    mocks.razorpayOrderAll.mockResolvedValue({
      items: [],
    });

    mocks.paymentUpdateMany.mockResolvedValue({ count: 1 });
    mocks.paymentFindUniqueOrThrow.mockResolvedValue({
      id: "33333333-3333-4333-8333-333333333333",
      orderId,
      amountPaise: 12550,
      currency: "INR",
      gatewayOrderId: "order_recovered_123",
      status: "CREATED",
    });

    mocks.webhookEventCreateMany.mockResolvedValue({
      count: 1,
    });

    mocks.webhookEventUpdate.mockResolvedValue({
      id: "webhook-event-123",
      eventId: "evt_test_123",
      event: "payment.captured",
      status: "PROCESSED",
      processedAt: new Date(),
    });

    mocks.orderFindUnique.mockResolvedValue({
      id: "order-123",
      status: "PLACED",
      paymentStatus: "PENDING",
    });

    mocks.paymentFindFirst.mockResolvedValue(null);
  });

  describe("reservePaymentAttempt", () => {
    it("should reserve a new payment attempt", async () => {
      const result = await reservePaymentAttempt({
        orderId,
        userId: customerId,
      });

      expect(mocks.queryRaw).toHaveBeenCalledOnce();

      expect(mocks.paymentCreate).toHaveBeenCalledWith({
        data: {
          orderId,
          attemptNumber: 1,
          amountPaise: 12550,
          receipt: expect.any(String),
          currency: "INR",
          gateway: "RAZORPAY",
          status: "CREATING",
        },
      });

      expect(result.isNewAttempt).toBe(true);
      expect(result.payment.amountPaise).toBe(12550);
    });

    it("should reuse an existing active attempt", async () => {
      const activeAttempt = {
        id: "44444444-4444-4444-8444-444444444444",
        orderId,
        attemptNumber: 1,
        status: "CREATED",
      };

      mocks.paymentFindFirst.mockResolvedValue(activeAttempt);

      const result = await reservePaymentAttempt({
        orderId,
        userId: customerId,
      });

      expect(result.payment).toBe(activeAttempt);
      expect(result.isNewAttempt).toBe(false);
      expect(mocks.paymentCreate).not.toHaveBeenCalled();
      expect(mocks.paymentCount).not.toHaveBeenCalled();
    });

    it("should reject when the order does not exist", async () => {
      mocks.orderFindFirst.mockResolvedValue(null);

      await expect(
        reservePaymentAttempt({ orderId, userId: customerId }),
      ).rejects.toMatchObject({
        message: "Order not found",
        statusCode: 404,
      });

      expect(mocks.paymentCreate).not.toHaveBeenCalled();
    });

    it("should reject COD orders", async () => {
      mocks.orderFindFirst.mockResolvedValue({
        ...onlineOrder,
        paymentMethod: "COD",
      });

      await expect(
        reservePaymentAttempt({ orderId, userId: customerId }),
      ).rejects.toMatchObject({
        message: "This order does not use online payment",
        statusCode: 400,
      });
    });

    it("should reject cancelled orders", async () => {
      mocks.orderFindFirst.mockResolvedValue({
        ...onlineOrder,
        status: "CANCELLED",
      });

      await expect(
        reservePaymentAttempt({ orderId, userId: customerId }),
      ).rejects.toBeInstanceOf(PaymentServiceError);
    });

    it("should reject orders that are already paid", async () => {
      mocks.orderFindFirst.mockResolvedValue({
        ...onlineOrder,
        paymentStatus: "PAID",
      });

      await expect(
        reservePaymentAttempt({ orderId, userId: customerId }),
      ).rejects.toMatchObject({
        message: "This order has already been paid",
        statusCode: 409,
      });
    });

    it("should reject when the maximum number of attempts is reached", async () => {
      mocks.paymentCount.mockResolvedValue(3);

      await expect(
        reservePaymentAttempt({ orderId, userId: customerId }),
      ).rejects.toMatchObject({
        message: "Maximum payment attempts reached for this order",
        statusCode: 409,
      });

      expect(mocks.paymentCreate).not.toHaveBeenCalled();
    });
  });

  describe("createRazorpayOrder", () => {
    it("should create a Razorpay order and update the payment attempt", async () => {
      const result = await createRazorpayOrder({
        orderId,
        userId: customerId,
      });

      expect(mocks.razorpayOrderCreate).toHaveBeenCalledWith({
        amount: 12550,
        currency: "INR",
        receipt: "test-receipt",
        notes: {
          internalPaymentId: "33333333-3333-4333-8333-333333333333",
          internalOrderId: orderId,
        },
      });

      expect(mocks.paymentUpdate).toHaveBeenCalledWith({
        where: {
          id: "33333333-3333-4333-8333-333333333333",
        },
        data: {
          gatewayOrderId: "order_razorpay_123",
          status: "CREATED",
        },
      });

      expect(result).toEqual({
        paymentId: "33333333-3333-4333-8333-333333333333",
        orderId,
        razorpayOrderId: "order_razorpay_123",
        amount: 12550,
        currency: "INR",
        keyId: "rzp_test_mock_key",
      });
    });

    it("should reuse an existing payment attempt without creating another Razorpay order", async () => {
      const existingPayment = {
        id: "33333333-3333-4333-8333-333333333333",
        orderId,
        attemptNumber: 1,
        amountPaise: 12550,
        currency: "INR",
        receipt: "test-receipt",
        gatewayOrderId: "order_existing_123",
        status: "CREATED",
      };

      mocks.paymentFindFirst.mockResolvedValue(existingPayment);

      const result = await createRazorpayOrder({
        orderId,
        userId: customerId,
      });

      expect(mocks.razorpayOrderCreate).not.toHaveBeenCalled();
      expect(mocks.paymentUpdate).not.toHaveBeenCalled();

      expect(result).toEqual({
        paymentId: existingPayment.id,
        orderId,
        razorpayOrderId: "order_existing_123",
        amount: 12550,
        currency: "INR",
        keyId: "rzp_test_mock_key",
      });
    });

    it("should not create another payment attempt when Razorpay order creation fails", async () => {
      mocks.razorpayOrderCreate.mockRejectedValue(
        new Error("Razorpay API unavailable"),
      );

      await expect(
        createRazorpayOrder({
          orderId,
          userId: customerId,
        }),
      ).rejects.toMatchObject({
        message:
          "Unable to create or save the payment order. Please contact support if the issue persists",
        statusCode: 502,
      });

      expect(mocks.paymentUpdate).not.toHaveBeenCalled();
    });
    it("should recover an existing Razorpay order using its receipt", async () => {
      const existingPayment = {
        id: "33333333-3333-4333-8333-333333333333",
        orderId,
        attemptNumber: 1,
        amountPaise: 12550,
        currency: "INR",
        receipt: "test-receipt",
        gatewayOrderId: null,
        status: "CREATING",
      };

      mocks.paymentFindFirst.mockResolvedValue(existingPayment);

      mocks.razorpayOrderAll.mockResolvedValue({
        items: [
          {
            id: "order_recovered_123",
            receipt: "test-receipt",
            amount: 12550,
            currency: "INR",
          },
        ],
      });

      const result = await createRazorpayOrder({
        orderId,
        userId: customerId,
      });

      expect(mocks.razorpayOrderAll).toHaveBeenCalledWith({
        receipt: "test-receipt",
        count: 1,
      });

      expect(mocks.paymentUpdateMany).toHaveBeenCalledWith({
        where: {
          id: existingPayment.id,
          status: "CREATING",
          gatewayOrderId: null,
        },
        data: {
          gatewayOrderId: "order_recovered_123",
          status: "CREATED",
        },
      });

      expect(result.razorpayOrderId).toBe("order_recovered_123");
      expect(mocks.razorpayOrderCreate).not.toHaveBeenCalled();
    });

    it("should not create another Razorpay order when recovery finds no match", async () => {
      mocks.paymentFindFirst.mockResolvedValue({
        id: "33333333-3333-4333-8333-333333333333",
        orderId,
        attemptNumber: 1,
        amountPaise: 12550,
        currency: "INR",
        receipt: "test-receipt",
        gatewayOrderId: null,
        status: "CREATING",
      });

      mocks.razorpayOrderAll.mockResolvedValue({
        items: [],
      });

      await expect(
        createRazorpayOrder({ orderId, userId: customerId }),
      ).rejects.toMatchObject({
        message:
          "Payment order is still being processed. Please try again shortly",
        statusCode: 409,
      });

      expect(mocks.razorpayOrderCreate).not.toHaveBeenCalled();
      expect(mocks.paymentUpdate).not.toHaveBeenCalled();
    });

    it("should reject a recovered Razorpay order with a mismatched amount", async () => {
      mocks.paymentFindFirst.mockResolvedValue({
        id: "33333333-3333-4333-8333-333333333333",
        orderId,
        attemptNumber: 1,
        amountPaise: 12550,
        currency: "INR",
        receipt: "test-receipt",
        gatewayOrderId: null,
        status: "CREATING",
      });

      mocks.razorpayOrderAll.mockResolvedValue({
        items: [
          {
            id: "order_recovered_123",
            receipt: "test-receipt",
            amount: 99900,
            currency: "INR",
          },
        ],
      });

      await expect(
        createRazorpayOrder({ orderId, userId: customerId }),
      ).rejects.toMatchObject({
        message: "Payment order details do not match",
        statusCode: 409,
      });

      expect(mocks.paymentUpdate).not.toHaveBeenCalled();
      expect(mocks.razorpayOrderCreate).not.toHaveBeenCalled();
    });
  });

  describe("verifyPayment", () => {
    const userId = "customer-user-id";
    const orderId = "order-id";
    const paymentId = "payment-attempt-id";
    const razorpayOrderId = "order_gateway_123";
    const razorpayPaymentId = "pay_gateway_123";

    const signature = createHmac("sha256", "test_secret")
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest("hex");

    const payment = {
      id: paymentId,
      orderId,
      gatewayOrderId: razorpayOrderId,
      amountPaise: 25000,
      currency: "INR",
      status: "CREATED",
      gatewayPaymentId: null,
      order: {
        id: orderId,
        status: "PLACED",
        paymentStatus: "PENDING",
      },
    };

    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("should verify and capture a successful payment", async () => {
      mocks.paymentFindFirst.mockResolvedValue(payment);

      mocks.razorpayPaymentFetch.mockResolvedValue({
        id: razorpayPaymentId,
        order_id: razorpayOrderId,
        amount: 25000,
        currency: "INR",
        status: "captured",
      });

      mocks.paymentFindUnique
        .mockResolvedValueOnce({
          orderId,
        })
        .mockResolvedValueOnce(payment);

      mocks.paymentUpdateMany.mockResolvedValue({
        count: 1,
      });

      mocks.orderUpdateMany.mockResolvedValue({
        count: 1,
      });

      mocks.paymentFindUniqueOrThrow.mockResolvedValue({
        ...payment,
        status: "CAPTURED",
        gatewayPaymentId: razorpayPaymentId,
        order: {
          id: orderId,
          paymentStatus: "PAID",
        },
      });

      const result = await verifyPayment({
        userId,
        body: {
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: signature,
        },
      });

      expect(mocks.paymentFindFirst).toHaveBeenCalledWith({
        where: {
          gatewayOrderId: razorpayOrderId,
          order: { userId },
        },
        include: {
          order: {
            select: {
              id: true,
              status: true,
              paymentStatus: true,
            },
          },
        },
      });

      expect(mocks.razorpayPaymentFetch).toHaveBeenCalledWith(
        razorpayPaymentId,
      );

      expect(mocks.paymentUpdateMany).toHaveBeenCalledWith({
        where: {
          id: paymentId,
          status: {
            in: ["CREATED", "AUTHORIZED"],
          },
          gatewayPaymentId: null,
        },
        data: {
          gatewayPaymentId: razorpayPaymentId,
          status: "CAPTURED",
        },
      });

      expect(mocks.orderUpdateMany).toHaveBeenCalledWith({
        where: {
          id: orderId,
          paymentStatus: "PENDING",
          status: {
            notIn: ["CANCELLED", "FAILED"],
          },
        },
        data: {
          paymentStatus: "PAID",
        },
      });

      expect(result).toEqual({
        orderId,
        paymentId,
        paymentStatus: "CAPTURED",
        orderPaymentStatus: "PAID",
        alreadyProcessed: false,
      });
    });

    it("should reject an invalid Razorpay signature", async () => {
      mocks.paymentFindFirst.mockResolvedValue(payment);

      await expect(
        verifyPayment({
          userId,
          body: {
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_signature: "invalid_signature",
          },
        }),
      ).rejects.toMatchObject({
        message: "Invalid payment signature",
        statusCode: 400,
      });

      expect(mocks.razorpayPaymentFetch).not.toHaveBeenCalled();
      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("should reject a payment with a mismatched amount", async () => {
      mocks.paymentFindFirst.mockResolvedValue(payment);

      mocks.razorpayPaymentFetch.mockResolvedValue({
        id: razorpayPaymentId,
        order_id: razorpayOrderId,
        amount: 30000, // Expected: 25000
        currency: "INR",
        status: "captured",
      });

      await expect(
        verifyPayment({
          userId,
          body: {
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_signature: signature,
          },
        }),
      ).rejects.toMatchObject({
        message: "Payment details do not match our records",
        statusCode: 409,
      });

      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("should reject a payment that has not been captured", async () => {
      mocks.paymentFindFirst.mockResolvedValue(payment);

      mocks.razorpayPaymentFetch.mockResolvedValue({
        id: razorpayPaymentId,
        order_id: razorpayOrderId,
        amount: 25000,
        currency: "INR",
        status: "authorized",
      });

      await expect(
        verifyPayment({
          userId,
          body: {
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_signature: signature,
          },
        }),
      ).rejects.toMatchObject({
        message: "Payment has not been captured",
        statusCode: 409,
      });

      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("should reject a payment that does not belong to the customer", async () => {
      mocks.paymentFindFirst.mockResolvedValue(null);

      await expect(
        verifyPayment({
          userId,
          body: {
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_signature: signature,
          },
        }),
      ).rejects.toMatchObject({
        message: "Payment attempt not found",
        statusCode: 404,
      });

      expect(mocks.razorpayPaymentFetch).not.toHaveBeenCalled();
      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("should handle an already processed payment idempotently", async () => {
      const capturedPayment = {
        ...payment,
        status: "CAPTURED",
        gatewayPaymentId: razorpayPaymentId,
        order: {
          ...payment.order,
          paymentStatus: "PAID",
        },
      };

      mocks.paymentFindFirst.mockResolvedValue(capturedPayment);

      mocks.razorpayPaymentFetch.mockResolvedValue({
        id: razorpayPaymentId,
        order_id: razorpayOrderId,
        amount: 25000,
        currency: "INR",
        status: "captured",
      });

      mocks.paymentFindUnique
        .mockResolvedValueOnce({ orderId })
        .mockResolvedValueOnce(capturedPayment);

      const result = await verifyPayment({
        userId,
        body: {
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: signature,
        },
      });

      expect(result).toEqual({
        orderId,
        paymentId,
        paymentStatus: "CAPTURED",
        orderPaymentStatus: "PAID",
        alreadyProcessed: true,
      });

      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("should return 502 when Razorpay payment fetch fails", async () => {
      mocks.paymentFindFirst.mockResolvedValue(payment);

      mocks.razorpayPaymentFetch.mockRejectedValue(
        new Error("Razorpay API unavailable"),
      );

      await expect(
        verifyPayment({
          userId,
          body: {
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_signature: signature,
          },
        }),
      ).rejects.toMatchObject({
        message: "Unable to verify payment with Razorpay",
        statusCode: 502,
      });

      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("should reject a payment belonging to a different Razorpay order", async () => {
      mocks.paymentFindFirst.mockResolvedValue(payment);

      mocks.razorpayPaymentFetch.mockResolvedValue({
        id: razorpayPaymentId,
        order_id: "order_another_customer",
        amount: 25000,
        currency: "INR",
        status: "captured",
      });

      await expect(
        verifyPayment({
          userId,
          body: {
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_signature: signature,
          },
        }),
      ).rejects.toMatchObject({
        message: "Payment details do not match our records",
        statusCode: 409,
      });

      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("should roll back payment capture when the order cannot be marked as paid", async () => {
      mocks.paymentFindFirst.mockResolvedValue(payment);

      mocks.razorpayPaymentFetch.mockResolvedValue({
        id: razorpayPaymentId,
        order_id: razorpayOrderId,
        amount: 25000,
        currency: "INR",
        status: "captured",
      });

      mocks.paymentFindUnique
        .mockResolvedValueOnce({ orderId })
        .mockResolvedValueOnce(payment);

      mocks.paymentUpdateMany.mockResolvedValue({
        count: 1,
      });

      mocks.orderUpdateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        verifyPayment({
          userId,
          body: {
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_signature: signature,
          },
        }),
      ).rejects.toMatchObject({
        message: "Order cannot be marked as paid",
        statusCode: 409,
      });

      expect(mocks.paymentUpdateMany).toHaveBeenCalledTimes(1);
      expect(mocks.orderUpdateMany).toHaveBeenCalledTimes(1);
    });
  });

  describe("verifyRazorpayWebhookSignature", () => {
    const secret = "test_webhook_secret";
    const rawBody = Buffer.from(
      JSON.stringify({
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_test_123",
            },
          },
        },
      }),
    );

    function generateSignature(body: Buffer, webhookSecret: string) {
      return createHmac("sha256", webhookSecret).update(body).digest("hex");
    }

    it("should accept a valid webhook signature", () => {
      const signature = generateSignature(rawBody, secret);

      expect(verifyRazorpayWebhookSignature(rawBody, signature, secret)).toBe(
        true,
      );
    });

    it("should reject a modified request body", () => {
      const signature = generateSignature(rawBody, secret);

      const modifiedBody = Buffer.from(
        JSON.stringify({
          event: "payment.failed",
        }),
      );

      expect(
        verifyRazorpayWebhookSignature(modifiedBody, signature, secret),
      ).toBe(false);
    });

    it("should reject an incorrect webhook secret", () => {
      const signature = generateSignature(rawBody, secret);

      expect(
        verifyRazorpayWebhookSignature(rawBody, signature, "incorrect_secret"),
      ).toBe(false);
    });

    it("should reject a malformed signature", () => {
      expect(
        verifyRazorpayWebhookSignature(rawBody, "invalid-signature", secret),
      ).toBe(false);
    });

    it("should reject an empty signature", () => {
      expect(verifyRazorpayWebhookSignature(rawBody, "", secret)).toBe(false);
    });
  });

  describe("processRazorpayWebhookEvent", () => {
    it("should ignore a duplicate webhook event", async () => {
      mocks.webhookEventCreateMany.mockResolvedValue({
        count: 0,
      });

      const result = await processRazorpayWebhookEvent({
        eventId: "evt_duplicate_123",
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_duplicate_123",
              order_id: "order_razorpay_123",
              amount: 12550,
              currency: "INR",
              status: "captured",
            },
          },
        },
      });

      expect(result).toEqual({
        duplicate: true,
        status: "DUPLICATE",
      });

      expect(mocks.webhookEventCreateMany).toHaveBeenCalledWith({
        data: {
          eventId: "evt_duplicate_123",
          event: "payment.captured",
          status: "IGNORED",
        },
        skipDuplicates: true,
      });

      expect(mocks.webhookEventUpdate).not.toHaveBeenCalled();
      expect(mocks.paymentFindFirst).not.toHaveBeenCalled();
    });

    it("should ignore unsupported webhook events", async () => {
      const result = await processRazorpayWebhookEvent({
        eventId: "evt_unsupported_123",
        event: "order.paid",
        payload: {},
      });

      expect(result).toEqual({
        duplicate: false,
        status: "IGNORED",
      });

      expect(mocks.webhookEventCreateMany).toHaveBeenCalledWith({
        data: {
          eventId: "evt_unsupported_123",
          event: "order.paid",
          status: "IGNORED",
        },
        skipDuplicates: true,
      });

      expect(mocks.webhookEventUpdate).toHaveBeenCalledWith({
        where: {
          eventId: "evt_unsupported_123",
        },
        data: {
          status: "IGNORED",
          processedAt: expect.any(Date),
        },
      });

      expect(mocks.paymentFindFirst).not.toHaveBeenCalled();
    });

    it("should process a captured payment webhook", async () => {
      const paymentId = "33333333-3333-4333-8333-333333333333";
      const gatewayPaymentId = "pay_captured_123";
      const gatewayOrderId = "order_razorpay_123";

      const payment = {
        id: paymentId,
        orderId,
        gatewayOrderId,
        gatewayPaymentId: null,
        amountPaise: 12550,
        currency: "INR",
        status: "CREATED",
        order: {
          paymentStatus: "PENDING",
        },
      };

      mocks.paymentFindFirst.mockResolvedValueOnce({
        id: paymentId,
        orderId,
      });

      mocks.paymentFindUnique
        // Webhook service loads the payment.
        .mockResolvedValueOnce(payment)

        // Capture helper loads the initial payment.
        .mockResolvedValueOnce(payment)

        // Capture helper re-reads the payment after locking.
        .mockResolvedValueOnce(payment);
      mocks.paymentUpdateMany.mockResolvedValueOnce({ count: 1 });
      mocks.orderUpdateMany.mockResolvedValueOnce({ count: 1 });
      mocks.paymentFindUniqueOrThrow.mockResolvedValue({
        ...payment,
        gatewayPaymentId,
        status: "CAPTURED",
        order: {
          paymentStatus: "PAID",
        },
      });

      const result = await processRazorpayWebhookEvent({
        eventId: "evt_captured_123",
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: gatewayPaymentId,
              order_id: gatewayOrderId,
              amount: 12550,
              currency: "INR",
              status: "captured",
            },
          },
        },
      });

      expect(result).toEqual({
        duplicate: false,
        status: "PROCESSED",
      });

      expect(mocks.paymentUpdateMany).toHaveBeenCalled();
      expect(mocks.orderUpdateMany).toHaveBeenCalled();
      expect(mocks.webhookEventUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { eventId: "evt_captured_123" },
          data: expect.objectContaining({
            status: "PROCESSED",
          }),
        }),
      );
    });

    it("should mark a payment attempt as FAILED when payment.failed webhook arrives", async () => {
      const paymentId = "33333333-3333-4333-8333-333333333333";
      const gatewayOrderId = "order_razorpay_123";
      const gatewayPaymentId = "pay_failed_123";

      const payment = {
        id: paymentId,
        orderId,
        gatewayOrderId,
        gatewayPaymentId: null,
        amountPaise: 12550,
        currency: "INR",
        status: "CREATED",
      };

      mocks.paymentFindFirst.mockResolvedValueOnce({
        id: paymentId,
        orderId,
      });

      mocks.paymentFindUnique.mockResolvedValueOnce(payment);

      mocks.paymentUpdateMany.mockResolvedValueOnce({ count: 1 });

      const result = await processRazorpayWebhookEvent({
        eventId: "evt_failed_123",
        event: "payment.failed",
        payload: {
          payment: {
            entity: {
              id: gatewayPaymentId,
              order_id: gatewayOrderId,
              amount: 12550,
              currency: "INR",
              status: "failed",
              error_code: "BAD_REQUEST_ERROR",
              error_description: "Payment declined",
            },
          },
        },
      });

      expect(result).toEqual({
        duplicate: false,
        status: "PROCESSED",
      });

      expect(mocks.paymentUpdateMany).toHaveBeenCalledWith({
        where: {
          id: paymentId,
          status: {
            in: ["CREATING", "CREATED", "AUTHORIZED"],
          },
          gatewayPaymentId: null,
        },
        data: {
          status: "FAILED",
          failureCode: "BAD_REQUEST_ERROR",
          failureDescription: "Payment declined",
        },
      });

      expect(mocks.webhookEventUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { eventId: "evt_failed_123" },
          data: expect.objectContaining({
            status: "PROCESSED",
          }),
        }),
      );
    });

    it("should reject a webhook when the payment amount does not match", async () => {
      const paymentId = "33333333-3333-4333-8333-333333333333";

      mocks.paymentFindFirst.mockResolvedValueOnce({
        id: paymentId,
        orderId,
      });

      mocks.paymentFindUnique.mockResolvedValueOnce({
        id: paymentId,
        orderId,
        gatewayOrderId: "order_razorpay_123",
        gatewayPaymentId: null,
        amountPaise: 12550,
        currency: "INR",
        status: "CREATED",
      });

      await expect(
        processRazorpayWebhookEvent({
          eventId: "evt_amount_mismatch_123",
          event: "payment.captured",
          payload: {
            payment: {
              entity: {
                id: "pay_captured_123",
                order_id: "order_razorpay_123",
                amount: 9999,
                currency: "INR",
                status: "captured",
              },
            },
          },
        }),
      ).rejects.toMatchObject({
        message: "Webhook payment details do not match our records",
        statusCode: 409,
      });

      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdateMany).not.toHaveBeenCalled();
    });

    it("should ignore a failed webhook for an already captured payment", async () => {
      const paymentId = "33333333-3333-4333-8333-333333333333";

      // Clear previous implementations and queued one-time responses.
      mocks.paymentFindFirst.mockReset();
      mocks.paymentFindUnique.mockReset();

      mocks.paymentFindFirst.mockResolvedValueOnce({
        id: paymentId,
        orderId,
      });

      mocks.paymentFindUnique.mockResolvedValueOnce({
        id: paymentId,
        orderId,
        gatewayOrderId: "order_razorpay_123",
        gatewayPaymentId: "pay_captured_123",
        amountPaise: 12550,
        currency: "INR",
        status: "CAPTURED",
      });

      mocks.orderFindUnique.mockResolvedValueOnce({
        id: orderId,
        status: "PLACED",
        paymentStatus: "PAID",
      });

      const result = await processRazorpayWebhookEvent({
        eventId: "evt_late_failure_123",
        event: "payment.failed",
        payload: {
          payment: {
            entity: {
              id: "pay_captured_123",
              order_id: "order_razorpay_123",
              amount: 12550,
              currency: "INR",
              status: "failed",
              error_code: "BAD_REQUEST_ERROR",
              error_description: "Late failure event",
            },
          },
        },
      });

      expect(result).toEqual({
        duplicate: false,
        status: "IGNORED",
      });

      expect(mocks.paymentUpdateMany).not.toHaveBeenCalled();

      expect(mocks.webhookEventUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { eventId: "evt_late_failure_123" },
          data: expect.objectContaining({
            status: "IGNORED",
          }),
        }),
      );
    });
  });
});
