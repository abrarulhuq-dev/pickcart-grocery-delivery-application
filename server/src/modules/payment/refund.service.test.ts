
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  queryRaw: vi.fn(),

  refundFindUnique: vi.fn(),
  refundCreate: vi.fn(),
  refundAggregate: vi.fn(),
  refundUpdateMany: vi.fn(),
  refundUpdate: vi.fn(),

  paymentFindUnique: vi.fn(),

  razorpayRefund: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    $transaction: mocks.transaction,

    paymentRefund: {
      findUnique: mocks.refundFindUnique,
      create: mocks.refundCreate,
      aggregate: mocks.refundAggregate,
      updateMany: mocks.refundUpdateMany,
      update: mocks.refundUpdate,
    },

    payment: {
      findUnique: mocks.paymentFindUnique,
    },
  },
}));

vi.mock("../../lib/razorpay.js", () => ({
  razorpay: {
    payments: {
      refund: mocks.razorpayRefund,
    },
  },
}));

import {
  reserveRefund,
  executeRefund,
  RefundServiceError,
} from "./refund.service.js";

const paymentId = "33333333-3333-4333-8333-333333333333";
const orderId = "22222222-2222-4222-8222-222222222222";
const adminId = "11111111-1111-4111-8111-111111111111";
const refundId = "44444444-4444-4444-8444-444444444444";

const payment = {
  id: paymentId,
  orderId,
  amountPaise: 12550,
  currency: "INR",
  gatewayPaymentId: "pay_test_123",
  status: "CAPTURED",
};

const existingRefund = {
  id: refundId,
  paymentId,
  initiatedById: adminId,
  amountPaise: 5000,
  currency: "INR",
  reason: "Customer order issue",
  requestKey: "refund-request-123",
  receipt: "refund-receipt-123",
  gatewayRefundId: null,
  status: "REQUESTED",
};

const refundWithPayment = {
  ...existingRefund,
  payment: {
    gatewayPaymentId: "pay_test_123",
    currency: "INR",
  },
};

const tx = {
  $queryRaw: mocks.queryRaw,

  paymentRefund: {
    findUnique: mocks.refundFindUnique,
    create: mocks.refundCreate,
    aggregate: mocks.refundAggregate,
    updateMany: mocks.refundUpdateMany,
    update: mocks.refundUpdate,
  },

  payment: {
    findUnique: mocks.paymentFindUnique,
  },
};

const reserveInput = {
  paymentId,
  adminId,
  amountPaise: 5000,
  reason: "Customer order issue",
  requestKey: "refund-request-123",
};

const gatewayRefund = {
  id: "rfnd_test_123",
  entity: "refund",
  payment_id: "pay_test_123",
  amount: 5000,
  currency: "INR",
  status: "pending" as const,
  created_at: 1796200000,
  speed_processed: "normal" as const,
  speed_requested: "normal" as const,
};

describe("Refund Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.transaction.mockImplementation(async (callback) => {
      return callback(tx);
    });

    mocks.refundFindUnique.mockResolvedValue(null);

    mocks.paymentFindUnique.mockResolvedValue(payment);

    mocks.refundAggregate.mockResolvedValue({
      _sum: {
        amountPaise: 0,
      },
    });

    mocks.refundCreate.mockResolvedValue(existingRefund);

    mocks.refundUpdateMany.mockResolvedValue({
      count: 1,
    });

    mocks.refundUpdate.mockResolvedValue({
      ...existingRefund,
      gatewayRefundId: gatewayRefund.id,
      status: "PENDING",
    });

    mocks.razorpayRefund.mockResolvedValue(gatewayRefund);
  });

  // --------------------------------------------------
  // RESERVE REFUND
  // --------------------------------------------------

  describe("reserveRefund", () => {
    it("should reserve a refund for a captured payment", async () => {
      const result = await reserveRefund(reserveInput);

      expect(result.isNewRefund).toBe(true);
      expect(result.refund.status).toBe("REQUESTED");

      expect(mocks.queryRaw).toHaveBeenCalledTimes(2);

      expect(mocks.refundCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          paymentId,
          initiatedById: adminId,
          amountPaise: 5000,
          currency: "INR",
          reason: "Customer order issue",
          requestKey: "refund-request-123",
          status: "REQUESTED",
        }),
      });
    });

    it("should return an existing refund for an identical request", async () => {
      mocks.refundFindUnique.mockResolvedValue(existingRefund);

      const result = await reserveRefund(reserveInput);

      expect(result.isNewRefund).toBe(false);
      expect(result.refund).toEqual(existingRefund);

      expect(mocks.paymentFindUnique).not.toHaveBeenCalled();
      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should reject reuse of an idempotency key with different details", async () => {
      mocks.refundFindUnique.mockResolvedValue(existingRefund);

      await expect(
        reserveRefund({
          ...reserveInput,
          amountPaise: 6000,
        }),
      ).rejects.toMatchObject({
        message:
          "Idempotency key was already used with different refund details",
        statusCode: 409,
      });

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should reject reuse of an idempotency key by another admin", async () => {
      mocks.refundFindUnique.mockResolvedValue(existingRefund);

      await expect(
        reserveRefund({
          ...reserveInput,
          adminId: "55555555-5555-4555-8555-555555555555",
        }),
      ).rejects.toBeInstanceOf(RefundServiceError);

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should reject when payment does not exist", async () => {
      mocks.paymentFindUnique.mockResolvedValue(null);

      await expect(
        reserveRefund(reserveInput),
      ).rejects.toMatchObject({
        message: "Payment not found",
        statusCode: 404,
      });

      expect(mocks.queryRaw).not.toHaveBeenCalled();
      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should reject a payment that is not captured", async () => {
      mocks.paymentFindUnique.mockResolvedValue({
        ...payment,
        status: "FAILED",
      });

      await expect(
        reserveRefund(reserveInput),
      ).rejects.toMatchObject({
        message: "Only captured payments can be refunded",
        statusCode: 409,
      });

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should reject a captured payment without a gateway payment ID", async () => {
      mocks.paymentFindUnique.mockResolvedValue({
        ...payment,
        gatewayPaymentId: null,
      });

      await expect(
        reserveRefund(reserveInput),
      ).rejects.toMatchObject({
        message: "Only captured payments can be refunded",
        statusCode: 409,
      });

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should reject zero refund amount", async () => {
      await expect(
        reserveRefund({
          ...reserveInput,
          amountPaise: 0,
        }),
      ).rejects.toMatchObject({
        message: "Invalid refund amount",
        statusCode: 400,
      });

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should reject negative refund amount", async () => {
      await expect(
        reserveRefund({
          ...reserveInput,
          amountPaise: -100,
        }),
      ).rejects.toMatchObject({
        message: "Invalid refund amount",
        statusCode: 400,
      });

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should reject an unsafe integer refund amount", async () => {
      await expect(
        reserveRefund({
          ...reserveInput,
          amountPaise: Number.MAX_SAFE_INTEGER + 1,
        }),
      ).rejects.toMatchObject({
        message: "Invalid refund amount",
        statusCode: 400,
      });

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should include existing requested, submitting, pending and processed refunds in the balance", async () => {
      mocks.refundAggregate.mockResolvedValue({
        _sum: {
          amountPaise: 8000,
        },
      });

      await expect(
        reserveRefund({
          ...reserveInput,
          amountPaise: 5000,
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(mocks.refundAggregate).toHaveBeenCalledWith({
        where: {
          paymentId,
          status: {
            in: [
              "REQUESTED",
              "SUBMITTING",
              "PENDING",
              "PROCESSED",
            ],
          },
        },
        _sum: {
          amountPaise: true,
        },
      });

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should allow a refund equal to the remaining refundable balance", async () => {
      mocks.refundAggregate.mockResolvedValue({
        _sum: {
          amountPaise: 7550,
        },
      });

      const result = await reserveRefund({
        ...reserveInput,
        amountPaise: 5000,
      });

      expect(result.isNewRefund).toBe(true);
      expect(mocks.refundCreate).toHaveBeenCalled();
    });

    it("should reject an amount exceeding the remaining refundable balance", async () => {
      mocks.refundAggregate.mockResolvedValue({
        _sum: {
          amountPaise: 8000,
        },
      });

      await expect(
        reserveRefund({
          ...reserveInput,
          amountPaise: 5000,
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(mocks.refundCreate).not.toHaveBeenCalled();
    });

    it("should treat a null aggregate sum as zero", async () => {
      mocks.refundAggregate.mockResolvedValue({
        _sum: {
          amountPaise: null,
        },
      });

      const result = await reserveRefund(reserveInput);

      expect(result.isNewRefund).toBe(true);
    });

    it("should lock the order and payment before creating the refund", async () => {
      await reserveRefund(reserveInput);

      expect(mocks.queryRaw).toHaveBeenCalledTimes(2);

      expect(mocks.queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.queryRaw.mock.invocationCallOrder[1],
      );

      expect(mocks.refundCreate.mock.invocationCallOrder[0]).toBeGreaterThan(
        mocks.queryRaw.mock.invocationCallOrder[1],
      );
    });
  });

  // --------------------------------------------------
  // EXECUTE REFUND
  // --------------------------------------------------

  describe("executeRefund", () => {
    it("should submit a refund to Razorpay and update its status", async () => {
      mocks.refundFindUnique.mockResolvedValue(refundWithPayment);

      const result = await executeRefund({
        refundId,
      });

      expect(mocks.refundUpdateMany).toHaveBeenCalledWith({
        where: {
          id: refundId,
          status: "REQUESTED",
          gatewayRefundId: null,
        },
        data: {
          status: "SUBMITTING",
        },
      });

      expect(mocks.razorpayRefund).toHaveBeenCalledWith(
        "pay_test_123",
        {
          amount: 5000,
          speed: "normal",
          receipt: "refund-receipt-123",
          notes: {
            internal_refund_id: refundId,
            order_reason: "Customer order issue",
          },
        },
      );

      expect(mocks.refundUpdate).toHaveBeenCalledWith({
        where: {
          id: refundId,
        },
        data: {
          gatewayRefundId: "rfnd_test_123",
          status: "PENDING",
          failureCode: null,
          failureDescription: null,
        },
      });

      expect(result.status).toBe("PENDING");
    });

    it("should return an existing refund that already has a gateway refund ID", async () => {
      const existingGatewayRefund = {
        ...refundWithPayment,
        gatewayRefundId: "rfnd_existing_123",
        status: "PENDING",
      };

      mocks.refundFindUnique.mockResolvedValue(
        existingGatewayRefund,
      );

      const result = await executeRefund({
        refundId,
      });

      expect(result).toEqual(existingGatewayRefund);

      expect(mocks.refundUpdateMany).not.toHaveBeenCalled();
      expect(mocks.razorpayRefund).not.toHaveBeenCalled();
    });

    it("should reject when the refund does not exist", async () => {
      mocks.refundFindUnique.mockResolvedValue(null);

      await expect(
        executeRefund({ refundId }),
      ).rejects.toMatchObject({
        message: "Refund not found",
        statusCode: 404,
      });

      expect(mocks.razorpayRefund).not.toHaveBeenCalled();
    });

    it("should reject when another request has already claimed the refund", async () => {
      mocks.refundFindUnique.mockResolvedValue(refundWithPayment);

      mocks.refundUpdateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        executeRefund({ refundId }),
      ).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(mocks.razorpayRefund).not.toHaveBeenCalled();
    });

    it("should not call Razorpay when the gateway payment ID is missing", async () => {
      mocks.refundFindUnique.mockResolvedValue({
        ...refundWithPayment,
        payment: {
          gatewayPaymentId: null,
          currency: "INR",
        },
      });

      await expect(
        executeRefund({ refundId }),
      ).rejects.toMatchObject({
        message: "Captured Razorpay payment ID is missing",
        statusCode: 409,
      });

      expect(mocks.refundUpdateMany).not.toHaveBeenCalled();
      expect(mocks.razorpayRefund).not.toHaveBeenCalled();
    });

    it("should preserve SUBMITTING status when the Razorpay request fails", async () => {
      mocks.refundFindUnique.mockResolvedValue(refundWithPayment);

      mocks.razorpayRefund.mockRejectedValue(
        new Error("Network timeout"),
      );

      await expect(
        executeRefund({ refundId }),
      ).rejects.toMatchObject({
        message:
          "Refund submission could not be confirmed. Reconciliation is required.",
        statusCode: 502,
      });

      expect(mocks.refundUpdateMany).toHaveBeenCalled();

      // Do not mark an uncertain refund as FAILED.
      expect(mocks.refundUpdate).not.toHaveBeenCalled();
    });

    it("should map a processed Razorpay refund to PROCESSED", async () => {
      mocks.refundFindUnique.mockResolvedValue(refundWithPayment);

      mocks.razorpayRefund.mockResolvedValue({
        ...gatewayRefund,
        status: "processed",
      });

      mocks.refundUpdate.mockResolvedValue({
        ...existingRefund,
        gatewayRefundId: gatewayRefund.id,
        status: "PROCESSED",
      });

      const result = await executeRefund({
        refundId,
      });

      expect(result.status).toBe("PROCESSED");

      expect(mocks.refundUpdate).toHaveBeenCalledWith({
        where: {
          id: refundId,
        },
        data: expect.objectContaining({
          status: "PROCESSED",
          gatewayRefundId: gatewayRefund.id,
        }),
      });
    });

    it("should map a failed Razorpay refund to FAILED", async () => {
      mocks.refundFindUnique.mockResolvedValue(refundWithPayment);

      mocks.razorpayRefund.mockResolvedValue({
        ...gatewayRefund,
        status: "failed",
      });

      mocks.refundUpdate.mockResolvedValue({
        ...existingRefund,
        gatewayRefundId: gatewayRefund.id,
        status: "FAILED",
      });

      const result = await executeRefund({
        refundId,
      });

      expect(result.status).toBe("FAILED");
    });

    it("should reject a Razorpay response with a different payment ID", async () => {
      mocks.refundFindUnique.mockResolvedValue(refundWithPayment);

      mocks.razorpayRefund.mockResolvedValue({
        ...gatewayRefund,
        payment_id: "pay_wrong_123",
      });

      await expect(
        executeRefund({ refundId }),
      ).rejects.toMatchObject({
        message:
          "Razorpay refund response does not match the requested refund",
        statusCode: 502,
      });

      expect(mocks.refundUpdate).not.toHaveBeenCalled();
    });

    it("should reject a Razorpay response with a different amount", async () => {
      mocks.refundFindUnique.mockResolvedValue(refundWithPayment);

      mocks.razorpayRefund.mockResolvedValue({
        ...gatewayRefund,
        amount: 6000,
      });

      await expect(
        executeRefund({ refundId }),
      ).rejects.toMatchObject({
        message:
          "Razorpay refund response does not match the requested refund",
        statusCode: 502,
      });

      expect(mocks.refundUpdate).not.toHaveBeenCalled();
    });

    it("should reject a Razorpay response with a different currency", async () => {
      mocks.refundFindUnique.mockResolvedValue(refundWithPayment);

      mocks.razorpayRefund.mockResolvedValue({
        ...gatewayRefund,
        currency: "USD",
      });

      await expect(
        executeRefund({ refundId }),
      ).rejects.toMatchObject({
        message:
          "Razorpay refund response does not match the requested refund",
        statusCode: 502,
      });

      expect(mocks.refundUpdate).not.toHaveBeenCalled();
    });
  });
});
