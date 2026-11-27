import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPaymentOrderController,
  verifyPaymentController,
} from "./payment.controller.js";

const mocks = vi.hoisted(() => ({
  createRazorpayOrder: vi.fn(),
  verifyPayment: vi.fn(),
}));

vi.mock("./payment.service.js", () => ({
  createRazorpayOrder: mocks.createRazorpayOrder,
  verifyPayment: mocks.verifyPayment,
}));

describe("Payment Controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
});
