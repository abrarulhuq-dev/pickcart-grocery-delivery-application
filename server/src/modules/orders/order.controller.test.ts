
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

const mocks = vi.hoisted(() => ({
  createOrder: vi.fn(),
}));

vi.mock("./order.service.js", () => ({
  createOrder: mocks.createOrder,
}));

import { createOrderController } from "./order.controller.js";

describe("Order controller", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const addressId = "650e8400-e29b-41d4-a716-446655440000";

  const order = {
    id: "750e8400-e29b-41d4-a716-446655440000",
    orderNumber: "PC-TEST-ORDER",
    userId,
    status: "PLACED",
    paymentMethod: "COD",
    paymentStatus: "PENDING",
    subtotal: "200.00",
    discountAmount: "0.00",
    deliveryFee: "0.00",
    taxAmount: "0.00",
    total: "200.00",
    currency: "INR",
  };

  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();

    req = {
      body: {
        addressId,
        paymentMethod: "COD",
      },
    };

    res = {
      locals: {
        auth: {
          userId,
          role: "CUSTOMER",
        },
      },
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();

    mocks.createOrder.mockResolvedValue(order);
  });

  describe("createOrderController", () => {
    it("should create an order and return status 201", async () => {
      await createOrderController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.createOrder).toHaveBeenCalledWith(userId, {
        addressId,
        paymentMethod: "COD",
      });

      expect(res.status).toHaveBeenCalledWith(201);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Order created successfully",
        data: order,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("Your cart is empty");

      mocks.createOrder.mockRejectedValue(error);

      await createOrderController(
        req as Request,
        res as Response,
        next,
      );

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });

    it("should use the authenticated customer's user ID", async () => {
      const anotherUserId = "850e8400-e29b-41d4-a716-446655440000";

      res!.locals!.auth = {
        userId: anotherUserId,
        role: "CUSTOMER",
      };

      await createOrderController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.createOrder).toHaveBeenCalledWith(
        anotherUserId,
        {
          addressId,
          paymentMethod: "COD",
        },
      );
    });

    it("should forward ONLINE order errors to the error handler", async () => {
      req.body = {
        addressId,
        paymentMethod: "ONLINE",
      };

      const error = new Error("Payment initiation failed");

      mocks.createOrder.mockRejectedValue(error);

      await createOrderController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.createOrder).toHaveBeenCalledWith(userId, {
        addressId,
        paymentMethod: "ONLINE",
      });

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
