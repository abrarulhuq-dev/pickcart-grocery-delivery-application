import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCart: vi.fn(),
  addToCart: vi.fn(),
  updateCartItemQuantity: vi.fn(),
  removeCartItem: vi.fn(),
  clearCart: vi.fn(),
}));

vi.mock("./cart.service.js", () => ({
  getCart: mocks.getCart,
  addToCart: mocks.addToCart,
  updateCartItemQuantity: mocks.updateCartItemQuantity,
  removeCartItem: mocks.removeCartItem,
  clearCart: mocks.clearCart,
}));

import {
  addToCartController,
  clearCartController,
  getCartController,
  removeCartItemController,
  updateCartItemQuantityController,
} from "./cart.controller.js";

const userId = "550e8400-e29b-41d4-a716-446655440000";

const mockCart = {
  id: "cart-123",
  userId,
  items: [
    {
      id: "item-123",
      productId: "550e8400-e29b-41d4-a716-446655440001",
      quantity: 2,
    },
  ],
};

function createMocks() {
  const req = {} as any;

  const res = {
    locals: {
      auth: { userId },
    },
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as any;

  const next = vi.fn();

  return { req, res, next };
}

describe("Cart controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getCartController", () => {
    it("should return the customer's cart with status 200", async () => {
      const { req, res, next } = createMocks();

      mocks.getCart.mockResolvedValue(mockCart);

      await getCartController(req, res, next);

      expect(mocks.getCart).toHaveBeenCalledWith(userId);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Cart retrieved successfully",
        data: {
          cart: mockCart,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should return an empty cart when no cart exists", async () => {
      const { req, res, next } = createMocks();

      mocks.getCart.mockResolvedValue(null);

      await getCartController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Cart retrieved successfully",
        data: {
          cart: { items: [] },
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const { req, res, next } = createMocks();

      const error = new Error("Database connection failed");

      mocks.getCart.mockRejectedValue(error);

      await getCartController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe("addToCartController", () => {
    it("should add a product to the cart and return 200", async () => {
      const { req, res, next } = createMocks();

      req.body = {
        productId: "550e8400-e29b-41d4-a716-446655440001",
        quantity: 2,
      };

      mocks.addToCart.mockResolvedValue(mockCart);

      await addToCartController(req, res, next);

      expect(mocks.addToCart).toHaveBeenCalledWith(
        userId,
        req.body.productId,
        req.body.quantity,
      );

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Product added to cart successfully",
        data: {
          cart: mockCart,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const { req, res, next } = createMocks();

      req.body = {
        productId: "550e8400-e29b-41d4-a716-446655440001",
        quantity: 2,
      };

      const error = new Error("Product not found");

      mocks.addToCart.mockRejectedValue(error);

      await addToCartController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should use the authenticated user ID instead of a request-supplied user ID", async () => {
      const { req, res, next } = createMocks();

      req.body = {
        userId: "another-user-id",
        productId: "550e8400-e29b-41d4-a716-446655440001",
        quantity: 1,
      };

      mocks.addToCart.mockResolvedValue(mockCart);

      await addToCartController(req, res, next);

      expect(mocks.addToCart).toHaveBeenCalledWith(
        userId,
        req.body.productId,
        req.body.quantity,
      );

      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("updateCartItemQuantityController", () => {
    it("should update the cart item quantity and return 200", async () => {
      const { req, res, next } = createMocks();

      req.params = {
        productId: "550e8400-e29b-41d4-a716-446655440001",
      };

      req.body = {
        quantity: 5,
      };

      mocks.updateCartItemQuantity.mockResolvedValue(mockCart);

      await updateCartItemQuantityController(req, res, next);

      expect(mocks.updateCartItemQuantity).toHaveBeenCalledWith(
        userId,
        req.params.productId,
        req.body.quantity,
      );

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Cart item quantity updated successfully",
        data: {
          cart: mockCart,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const { req, res, next } = createMocks();

      req.params = {
        productId: "550e8400-e29b-41d4-a716-446655440001",
      };

      req.body = {
        quantity: 5,
      };

      const error = new Error("Cart item not found");

      mocks.updateCartItemQuantity.mockRejectedValue(error);

      await updateCartItemQuantityController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should use the authenticated user ID", async () => {
      const { req, res, next } = createMocks();

      req.params = {
        productId: "550e8400-e29b-41d4-a716-446655440001",
      };

      req.body = {
        userId: "another-user-id",
        quantity: 3,
      };

      mocks.updateCartItemQuantity.mockResolvedValue(mockCart);

      await updateCartItemQuantityController(req, res, next);

      expect(mocks.updateCartItemQuantity).toHaveBeenCalledWith(
        userId,
        req.params.productId,
        3,
      );

      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("removeCartItemController", () => {
    it("should remove a cart item and return 200", async () => {
      const { req, res, next } = createMocks();

      req.params = {
        productId: "550e8400-e29b-41d4-a716-446655440001",
      };

      mocks.removeCartItem.mockResolvedValue(mockCart);

      await removeCartItemController(req, res, next);

      expect(mocks.removeCartItem).toHaveBeenCalledWith(
        userId,
        req.params.productId,
      );

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Cart item removed successfully",
        data: {
          cart: mockCart,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const { req, res, next } = createMocks();

      req.params = {
        productId: "550e8400-e29b-41d4-a716-446655440001",
      };

      const error = new Error("Cart item not found");

      mocks.removeCartItem.mockRejectedValue(error);

      await removeCartItemController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should use the authenticated user ID", async () => {
      const { req, res, next } = createMocks();

      req.params = {
        productId: "550e8400-e29b-41d4-a716-446655440001",
      };

      req.body = {
        userId: "another-user-id",
      };

      mocks.removeCartItem.mockResolvedValue(mockCart);

      await removeCartItemController(req, res, next);

      expect(mocks.removeCartItem).toHaveBeenCalledWith(
        userId,
        req.params.productId,
      );

      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("clearCartController", () => {
    it("should clear the customer's cart and return 200", async () => {
      const { req, res, next } = createMocks();

      const emptyCart = {
        ...mockCart,
        items: [],
      };

      mocks.clearCart.mockResolvedValue(emptyCart);

      await clearCartController(req, res, next);

      expect(mocks.clearCart).toHaveBeenCalledWith(userId);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Cart cleared successfully",
        data: {
          cart: emptyCart,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const { req, res, next } = createMocks();

      const error = new Error("Database connection failed");

      mocks.clearCart.mockRejectedValue(error);

      await clearCartController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should use the authenticated user ID", async () => {
      const { req, res, next } = createMocks();

      req.body = {
        userId: "another-user-id",
      };

      mocks.clearCart.mockResolvedValue({
        ...mockCart,
        items: [],
      });

      await clearCartController(req, res, next);

      expect(mocks.clearCart).toHaveBeenCalledWith(userId);
      expect(next).not.toHaveBeenCalled();
    });
  });
});
