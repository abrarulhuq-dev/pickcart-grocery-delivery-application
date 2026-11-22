import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

const mocks = vi.hoisted(() => ({
  createOrder: vi.fn(),
  getCustomerOrders: vi.fn(),
  getCustomerOrderDetails: vi.fn(),
  getAdminOrders: vi.fn(),
  cancelCustomerOrder: vi.fn(),
  updateOrderStatus: vi.fn(),
}));

vi.mock("./order.service.js", () => ({
  createOrder: mocks.createOrder,
  getCustomerOrders: mocks.getCustomerOrders,
  getCustomerOrderDetails: mocks.getCustomerOrderDetails,
  getAdminOrders: mocks.getAdminOrders,
  cancelCustomerOrder: mocks.cancelCustomerOrder,
  updateOrderStatus: mocks.updateOrderStatus,
}));

import {
  cancelCustomerOrderController,
  createOrderController,
  getAdminOrdersController,
  getCustomerOrderDetailsController,
  getCustomerOrdersController,
  updateOrderStatusController,
} from "./order.controller.js";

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
      await createOrderController(req as Request, res as Response, next);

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

      await createOrderController(req as Request, res as Response, next);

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

      await createOrderController(req as Request, res as Response, next);

      expect(mocks.createOrder).toHaveBeenCalledWith(anotherUserId, {
        addressId,
        paymentMethod: "COD",
      });
    });

    it("should forward ONLINE order errors to the error handler", async () => {
      req.body = {
        addressId,
        paymentMethod: "ONLINE",
      };

      const error = new Error("Payment initiation failed");

      mocks.createOrder.mockRejectedValue(error);

      await createOrderController(req as Request, res as Response, next);

      expect(mocks.createOrder).toHaveBeenCalledWith(userId, {
        addressId,
        paymentMethod: "ONLINE",
      });

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getCustomerOrdersController", () => {
    const userId = "customer-uuid";

    beforeEach(() => {
      vi.clearAllMocks();

      res.locals = {
        auth: { userId, role: "CUSTOMER" },
      };
    });

    it("should return the customer's orders", async () => {
      const result = {
        orders: [{ id: "order-1", orderNumber: "PC-001" }],
        pagination: {
          page: 1,
          limit: 10,
          totalOrders: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };

      mocks.getCustomerOrders.mockResolvedValue(result);

      req.query = {};

      await getCustomerOrdersController(req as Request, res as Response, next);

      expect(mocks.getCustomerOrders).toHaveBeenCalledWith(userId, {});

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Orders fetched successfully",
        data: result,
      });
      expect(next).not.toHaveBeenCalled();
    });

    it("should pass pagination and status filters to the service", async () => {
      mocks.getCustomerOrders.mockResolvedValue({
        orders: [],
        pagination: {},
      });

      req.query = {
        page: "2",
        limit: "5",
        status: "PLACED",
      };

      await getCustomerOrdersController(req as Request, res as Response, next);

      expect(mocks.getCustomerOrders).toHaveBeenCalledWith(userId, {
        page: "2",
        limit: "5",
        status: "PLACED",
      });
    });

    it("should forward service errors to next", async () => {
      const error = new Error("Database connection failed");

      mocks.getCustomerOrders.mockRejectedValue(error);

      req.query = {};

      await getCustomerOrdersController(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getCustomerOrderDetailsController", () => {
    const userId = "customer-uuid";
    const orderId = "order-uuid";

    beforeEach(() => {
      vi.clearAllMocks();

      req.params = { orderId };

      res.locals = {
        auth: { userId, role: "CUSTOMER" },
      };
    });

    it("should return the customer's order details", async () => {
      const order = {
        id: orderId,
        orderNumber: "PC-001",
        status: "PLACED",
        items: [
          {
            productName: "Fresh Apples",
            quantity: 2,
            product: {
              images: [
                {
                  url: "https://example.com/apple.jpg",
                  altText: "Fresh apples",
                },
              ],
            },
          },
        ],
        statusHistory: [],
      };

      mocks.getCustomerOrderDetails.mockResolvedValue(order);

      await getCustomerOrderDetailsController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.getCustomerOrderDetails).toHaveBeenCalledWith(
        userId,
        orderId,
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Order fetched successfully",
        data: order,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to next", async () => {
      const error = new Error("Order not found");

      mocks.getCustomerOrderDetails.mockRejectedValue(error);

      await getCustomerOrderDetailsController(
        req as Request,
        res as Response,
        next,
      );

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getAdminOrdersController", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("should return all customer orders", async () => {
      const result = {
        orders: [
          {
            id: "order-1",
            orderNumber: "PC-001",
            status: "PLACED",
            user: {
              id: "customer-1",
              name: "Customer One",
              email: "customer1@example.com",
            },
            _count: {
              items: 2,
            },
          },
        ],
        pagination: {
          page: 1,
          limit: 10,
          totalOrders: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };

      mocks.getAdminOrders.mockResolvedValue(result);

      req.query = {
        page: "1",
        limit: "10",
      };

      await getAdminOrdersController(req as Request, res as Response, next);

      expect(mocks.getAdminOrders).toHaveBeenCalledWith({
        page: "1",
        limit: "10",
      });

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Orders fetched successfully",
        data: result,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should pass the status filter to the service", async () => {
      mocks.getAdminOrders.mockResolvedValue({
        orders: [],
        pagination: {},
      });

      req.query = {
        status: "CONFIRMED",
      };

      await getAdminOrdersController(req as Request, res as Response, next);

      expect(mocks.getAdminOrders).toHaveBeenCalledWith({
        status: "CONFIRMED",
      });
    });

    it("should forward service errors to next", async () => {
      const error = new Error("Database connection failed");

      mocks.getAdminOrders.mockRejectedValue(error);

      req.query = {};

      await getAdminOrdersController(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("cancelCustomerOrderController", () => {
    const orderId = "750e8400-e29b-41d4-a716-446655440000";
    const reason = "Ordered by mistake";

    const cancelledOrder = {
      id: orderId,
      orderNumber: "PC-TEST-ORDER",
      status: "CANCELLED",
      cancellationReason: reason,
      cancelledAt: new Date(),
    };

    beforeEach(() => {
      vi.clearAllMocks();

      req.params = { orderId };
      req.body = { reason };

      res.locals = {
        auth: {
          userId,
          role: "CUSTOMER",
        },
      };

      mocks.cancelCustomerOrder.mockResolvedValue(cancelledOrder);
    });

    it("should cancel the customer's order and return status 200", async () => {
      await cancelCustomerOrderController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.cancelCustomerOrder).toHaveBeenCalledWith(
        userId,
        orderId,
        reason,
      );

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Order cancelled successfully",
        data: cancelledOrder,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should use the authenticated customer's user ID", async () => {
      const anotherUserId = "850e8400-e29b-41d4-a716-446655440000";

      res!.locals!.auth = {
        userId: anotherUserId,
        role: "CUSTOMER",
      };

      await cancelCustomerOrderController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.cancelCustomerOrder).toHaveBeenCalledWith(
        anotherUserId,
        orderId,
        reason,
      );
    });

    it("should pass the cancellation reason from the request body", async () => {
      req.body = {
        reason: "Changed my mind",
      };

      await cancelCustomerOrderController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.cancelCustomerOrder).toHaveBeenCalledWith(
        userId,
        orderId,
        "Changed my mind",
      );
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("This order can no longer be cancelled");

      mocks.cancelCustomerOrder.mockRejectedValue(error);

      await cancelCustomerOrderController(
        req as Request,
        res as Response,
        next,
      );

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });
  });


describe("updateOrderStatusController", () => {
  const adminId = "admin-123";
  const orderId = "order-123";

  const req = {
    params: { orderId },
    body: {
      status: "CONFIRMED",
    },
  } as unknown as Request;

  const res = {
    locals: {
      auth: {
        userId: adminId,
        role: "ADMIN",
      },
    },
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;

  const next = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should update order status and return 200", async () => {
    const updatedOrder = {
      id: orderId,
      orderNumber: "PC-123",
      status: "CONFIRMED",
    };

    mocks.updateOrderStatus.mockResolvedValue(updatedOrder);

    await updateOrderStatusController(req, res, next);

    expect(mocks.updateOrderStatus).toHaveBeenCalledWith(
      adminId,
      orderId,
      "CONFIRMED",
      undefined,
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Order status updated successfully",
      data: updatedOrder,
    });

    expect(next).not.toHaveBeenCalled();
  });

  it("should pass the failure reason to the service", async () => {
    const failedRequest = {
      ...req,
      body: {
        status: "FAILED",
        reason: "Unable to fulfil the order",
      },
    } as unknown as Request;

    mocks.updateOrderStatus.mockResolvedValue({
      id: orderId,
      status: "FAILED",
    });

    await updateOrderStatusController(failedRequest, res, next);

    expect(mocks.updateOrderStatus).toHaveBeenCalledWith(
      adminId,
      orderId,
      "FAILED",
      "Unable to fulfil the order",
    );
  });

  it("should forward service errors to error middleware", async () => {
    const error = new Error("Order not found");

    mocks.updateOrderStatus.mockRejectedValue(error);

    await updateOrderStatusController(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });
});

});
