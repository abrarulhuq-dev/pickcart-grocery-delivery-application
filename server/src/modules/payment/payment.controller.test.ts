import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPaymentOrderController,
  razorpayWebhookController,
  verifyPaymentController,
} from "./payment.controller.js";

const mocks = vi.hoisted(() => ({
  createRazorpayOrder: vi.fn(),
  verifyPayment: vi.fn(),
  verifyRazorpayWebhookSignature: vi.fn(),
  webhookSecret: undefined as string | undefined,
}));

vi.mock("../../Config/env.js", () => ({
  env: {
    get RAZORPAY_WEBHOOK_SECRET() {
      return mocks.webhookSecret;
    },
  },
}));

vi.mock("./payment.service.js", () => ({
  createRazorpayOrder: mocks.createRazorpayOrder,
  verifyPayment: mocks.verifyPayment,
  verifyRazorpayWebhookSignature: mocks.verifyRazorpayWebhookSignature,
}));

describe("Payment Controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.webhookSecret = undefined;
  });

  describe("createPaymentOrderController", () => {
    it("should create a Razorpay order successfully", async () => {
      const req = {
        params: {
          orderId: "order-id",
        },
      } as any;

      const res = {
        locals: {
          auth: {
            userId: "customer-user-id",
          },
        },
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      const serviceResult = {
        paymentId: "payment-id",
        orderId: "order-id",
        razorpayOrderId: "razorpay-order-id",
        amount: 25000,
        currency: "INR",
        keyId: "rzp_test_mock_key",
      };

      mocks.createRazorpayOrder.mockResolvedValue(serviceResult);

      await createPaymentOrderController(req, res, next);

      expect(mocks.createRazorpayOrder).toHaveBeenCalledWith({
        orderId: "order-id",
        userId: "customer-user-id",
      });

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Payment order created successfully",
        data: serviceResult,
      });
    });
    it("should forward service errors to next", async () => {
      const error = new Error("Database connection failed");

      const req = {
        params: {
          orderId: "order-id",
        },
      } as any;

      const res = {
        locals: {
          auth: {
            userId: "customer-user-id",
          },
        },
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      mocks.createRazorpayOrder.mockRejectedValue(error);

      await createPaymentOrderController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("verifyPaymentController", () => {
    it("should verify a Razorpay payment successfully", async () => {
      const req = {
        body: {
          razorpay_order_id: "razorpay-order-id",
          razorpay_payment_id: "razorpay-payment-id",
          razorpay_signature: "valid-signature",
        },
      } as any;

      const res = {
        locals: {
          auth: {
            userId: "customer-user-id",
          },
        },
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      const serviceResult = {
        orderId: "order-id",
        paymentId: "payment-id",
        paymentStatus: "CAPTURED",
        orderPaymentStatus: "PAID",
        alreadyProcessed: false,
      };

      mocks.verifyPayment.mockResolvedValue(serviceResult);

      await verifyPaymentController(req, res, next);

      expect(mocks.verifyPayment).toHaveBeenCalledWith({
        userId: "customer-user-id",
        body: req.body,
      });

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Payment verified successfully",
        data: serviceResult,
      });
    });

    it("should forward service errors to next", async () => {
      const error = new Error("Database connection failed");

      const req = {
        body: {
          razorpay_order_id: "razorpay-order-id",
          razorpay_payment_id: "razorpay-payment-id",
          razorpay_signature: "valid-signature",
        },
      } as any;

      const res = {
        locals: {
          auth: {
            userId: "customer-user-id",
          },
        },
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      mocks.verifyPayment.mockRejectedValue(error);

      await verifyPaymentController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("razorpayWebhookController", () => {
    const rawBody = Buffer.from(
      JSON.stringify({
        event: "payment.captured",
      }),
    );

    const validSignature = "a".repeat(64);

    it("should reject requests when webhook secret is not configured", () => {
      const req = {
        body: rawBody,
        headers: {
          "x-razorpay-signature": validSignature,
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      razorpayWebhookController(req, res, next)

      expect(res.status).toHaveBeenCalledWith(503);
      expect(mocks.verifyRazorpayWebhookSignature).not.toHaveBeenCalled();
    });

    it("should reject requests without a raw body", () => {
      mocks.webhookSecret = "test_webhook_secret";

      const req = {
        body: { event: "payment.captured" },
        headers: {
          "x-razorpay-signature": validSignature,
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

       const next = vi.fn();

      razorpayWebhookController(req, res, next)

      expect(res.status).toHaveBeenCalledWith(415);
      expect(mocks.verifyRazorpayWebhookSignature).not.toHaveBeenCalled();
    });

    it("should reject requests without a signature", () => {
      mocks.webhookSecret = "test_webhook_secret";

      const req = {
        body: rawBody,
        headers: {},
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      razorpayWebhookController(req, res, next)

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mocks.verifyRazorpayWebhookSignature).not.toHaveBeenCalled();
    });

    it("should reject requests with an invalid signature", () => {
      mocks.webhookSecret = "test_webhook_secret";
      mocks.verifyRazorpayWebhookSignature.mockReturnValue(false);

      const req = {
        body: rawBody,
        headers: {
          "x-razorpay-signature": validSignature,
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      razorpayWebhookController(req, res, next)

      expect(mocks.verifyRazorpayWebhookSignature).toHaveBeenCalledWith(
        rawBody,
        validSignature,
        "test_webhook_secret",
      );

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("should accept a valid signature but return 501 until event processing is implemented", () => {
      mocks.webhookSecret = "test_webhook_secret";
      mocks.verifyRazorpayWebhookSignature.mockReturnValue(true);

      const req = {
        body: rawBody,
        headers: {
          "x-razorpay-signature": validSignature,
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      razorpayWebhookController(req, res, next);

      expect(mocks.verifyRazorpayWebhookSignature).toHaveBeenCalledWith(
        rawBody,
        validSignature,
        "test_webhook_secret",
      );

      expect(res.status).toHaveBeenCalledWith(501);
    });
  });
});
