import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPaymentOrderController,
  razorpayWebhookController,
  verifyPaymentController,
} from "./payment.controller.js";
import { PaymentServiceError } from "./payment.service.js";

const mocks = vi.hoisted(() => ({
  createRazorpayOrder: vi.fn(),
  verifyPayment: vi.fn(),
  verifyRazorpayWebhookSignature: vi.fn(),
  webhookSecret: undefined as string | undefined,
  processRazorpayWebhookEvent: vi.fn(),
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
  processRazorpayWebhookEvent: mocks.processRazorpayWebhookEvent,
}));

describe("Payment Controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.webhookSecret = undefined;
    mocks.processRazorpayWebhookEvent.mockResolvedValue({
      duplicate: false,
      status: "PROCESSED",
    });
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

      razorpayWebhookController(req, res, next);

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

      razorpayWebhookController(req, res, next);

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

      razorpayWebhookController(req, res, next);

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

      razorpayWebhookController(req, res, next);

      expect(mocks.verifyRazorpayWebhookSignature).toHaveBeenCalledWith(
        rawBody,
        validSignature,
        "test_webhook_secret",
      );

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("should process a webhook when signature is valid", async () => {
      mocks.webhookSecret = "test_webhook_secret";
      mocks.verifyRazorpayWebhookSignature.mockReturnValue(true);

      const webhookPayload = {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_test_123",
              order_id: "order_razorpay_123",
              amount: 12550,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const testRawBody = Buffer.from(JSON.stringify(webhookPayload));

      const req = {
        body: testRawBody,
        headers: {
          "x-razorpay-signature": validSignature,
          "x-razorpay-event-id": "evt_test_123",
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      await razorpayWebhookController(req, res, next);

      expect(mocks.verifyRazorpayWebhookSignature).toHaveBeenCalledWith(
        testRawBody,
        validSignature,
        "test_webhook_secret",
      );

      expect(mocks.processRazorpayWebhookEvent).toHaveBeenCalledWith({
        eventId: "evt_test_123",
        event: "payment.captured",
        payload: webhookPayload.payload,
      });

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Webhook received",
        data: {
          duplicate: false,
          status: "PROCESSED",
        },
      });
    });

    it("should reject requests without a webhook event ID", async () => {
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

      await razorpayWebhookController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(mocks.processRazorpayWebhookEvent).not.toHaveBeenCalled();
    });

    it("should reject invalid JSON payloads", async () => {
      mocks.webhookSecret = "test_webhook_secret";
      mocks.verifyRazorpayWebhookSignature.mockReturnValue(true);

      const invalidRawBody = Buffer.from("{invalid-json");

      const req = {
        body: invalidRawBody,
        headers: {
          "x-razorpay-signature": validSignature,
          "x-razorpay-event-id": "evt_invalid_json_123",
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      await razorpayWebhookController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid webhook JSON payload",
      });

      expect(mocks.processRazorpayWebhookEvent).not.toHaveBeenCalled();
    });

    it("should reject webhook payloads with an invalid envelope", async () => {
      mocks.webhookSecret = "test_webhook_secret";
      mocks.verifyRazorpayWebhookSignature.mockReturnValue(true);

      const invalidPayload = {
        event: "payment.captured",
        // Missing payload property.
      };

      const invalidEnvelopeBody = Buffer.from(JSON.stringify(invalidPayload));

      const req = {
        body: invalidEnvelopeBody,
        headers: {
          "x-razorpay-signature": validSignature,
          "x-razorpay-event-id": "evt_invalid_envelope_123",
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      await razorpayWebhookController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid Razorpay webhook payload",
      });

      expect(mocks.processRazorpayWebhookEvent).not.toHaveBeenCalled();
    });

    it("should acknowledge duplicate webhook events with HTTP 200", async () => {
      mocks.webhookSecret = "test_webhook_secret";
      mocks.verifyRazorpayWebhookSignature.mockReturnValue(true);

      mocks.processRazorpayWebhookEvent.mockResolvedValue({
        duplicate: true,
        status: "DUPLICATE",
      });

      const webhookPayload = {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_test_123",
              order_id: "order_razorpay_123",
              amount: 12550,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const duplicateRawBody = Buffer.from(JSON.stringify(webhookPayload));

      const req = {
        body: duplicateRawBody,
        headers: {
          "x-razorpay-signature": validSignature,
          "x-razorpay-event-id": "evt_duplicate_123",
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      await razorpayWebhookController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Webhook received",
        data: {
          duplicate: true,
          status: "DUPLICATE",
        },
      });
    });

    it("should forward webhook processing errors to Express", async () => {
      mocks.webhookSecret = "test_webhook_secret";
      mocks.verifyRazorpayWebhookSignature.mockReturnValue(true);

      const serviceError = new Error("Webhook processing failed");

      mocks.processRazorpayWebhookEvent.mockRejectedValue(serviceError);

      const webhookPayload = {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_test_123",
              order_id: "order_razorpay_123",
              amount: 12550,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const testRawBody = Buffer.from(JSON.stringify(webhookPayload));

      const req = {
        body: testRawBody,
        headers: {
          "x-razorpay-signature": validSignature,
          "x-razorpay-event-id": "evt_error_123",
        },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      await razorpayWebhookController(req, res, next);

      expect(next).toHaveBeenCalledWith(serviceError);
      expect(res.status).not.toHaveBeenCalledWith(200);
    });
  });
});
