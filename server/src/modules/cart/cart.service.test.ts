import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cartFindUnique: vi.fn(),

  transaction: vi.fn(),

  productFindFirst: vi.fn(),
  cartUpsert: vi.fn(),
  cartItemUpsert: vi.fn(),
  transactionCartFindUnique: vi.fn(),
  cartItemFindFirst: vi.fn(),
  cartItemUpdate: vi.fn(),
  cartItemDeleteMany: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    cart: {
      findUnique: mocks.cartFindUnique,
    },
    $transaction: mocks.transaction,
  },
}));

import {
  addToCart,
  CartServiceError,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItemQuantity,
} from "./cart.service.js";

describe("Cart service", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const productId = "650e8400-e29b-41d4-a716-446655440000";

  const cart = {
    id: "cart-123",
    userId,
  };

  const product = {
    id: productId,
    inventory: {
      quantity: 20,
      reservedQuantity: 4,
    },
  };

  const transactionClient = {
    product: {
      findFirst: mocks.productFindFirst,
    },
    cart: {
      upsert: mocks.cartUpsert,
      findUnique: mocks.transactionCartFindUnique,
    },
    cartItem: {
      upsert: mocks.cartItemUpsert,
      findFirst: mocks.cartItemFindFirst,
      update: mocks.cartItemUpdate,
      deleteMany: mocks.cartItemDeleteMany,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getCart", () => {
    it("should return the customer's cart with items and product details", async () => {
      const mockCart = {
        id: "cart-123",
        userId,
        items: [
          {
            id: "item-123",
            cartId: "cart-123",
            productId,
            quantity: 2,
            product: {
              id: productId,
              name: "Organic Milk",
              slug: "organic-milk",
              sku: "MILK-001",
              price: "65.00",
              status: "ACTIVE",
            },
          },
        ],
      };

      mocks.cartFindUnique.mockResolvedValue(mockCart);

      const result = await getCart(userId);

      expect(result).toEqual(mockCart);

      expect(mocks.cartFindUnique).toHaveBeenCalledWith({
        where: { userId },
        include: {
          items: {
            orderBy: { createdAt: "asc" },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  sku: true,
                  price: true,
                  status: true,
                },
              },
            },
          },
        },
      });
    });

    it("should return null when the customer does not have a cart", async () => {
      mocks.cartFindUnique.mockResolvedValue(null);

      const result = await getCart(userId);

      expect(result).toBeNull();
    });

    it("should propagate database errors", async () => {
      mocks.cartFindUnique.mockRejectedValue(
        new Error("Database connection failed"),
      );

      await expect(getCart(userId)).rejects.toThrow(
        "Database connection failed",
      );
    });
  });

  describe("addToCart", () => {
    const mockUpdatedCart = {
      id: cart.id,
      userId,
      items: [
        {
          id: "item-123",
          productId,
          quantity: 2,
          product: {
            id: productId,
            name: "Organic Milk",
            price: "65.00",
            status: "ACTIVE",
          },
        },
      ],
    };

    beforeEach(() => {
      mocks.transaction.mockImplementation(async (callback) =>
        callback(transactionClient),
      );

      mocks.productFindFirst.mockResolvedValue(product);
      mocks.cartUpsert.mockResolvedValue(cart);
      mocks.cartItemUpsert.mockResolvedValue({
        id: "item-123",
        cartId: cart.id,
        productId,
        quantity: 2,
      });
      mocks.transactionCartFindUnique.mockResolvedValue(mockUpdatedCart);
    });

    it("should add a product to a new cart", async () => {
      const result = await addToCart(userId, productId, 2);

      expect(result).toEqual(mockUpdatedCart);

      expect(mocks.productFindFirst).toHaveBeenCalledWith({
        where: {
          id: productId,
          status: "ACTIVE",
        },
        select: {
          id: true,
          inventory: {
            select: {
              quantity: true,
              reservedQuantity: true,
            },
          },
        },
      });

      expect(mocks.cartUpsert).toHaveBeenCalledWith({
        where: { userId },
        update: {},
        create: { userId },
      });

      expect(mocks.cartItemUpsert).toHaveBeenCalledWith({
        where: {
          cartId_productId: {
            cartId: cart.id,
            productId,
          },
        },
        update: {
          quantity: { increment: 2 },
        },
        create: {
          cartId: cart.id,
          productId,
          quantity: 2,
        },
      });

      expect(mocks.transaction).toHaveBeenCalledOnce();
    });

    it("should increase the quantity when the product already exists in the cart", async () => {
      mocks.cartItemUpsert.mockResolvedValue({
        id: "item-123",
        cartId: cart.id,
        productId,
        quantity: 5,
      });

      await addToCart(userId, productId, 3);

      expect(mocks.cartItemUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: {
            quantity: { increment: 3 },
          },
        }),
      );
    });

    it("should reject a non-positive or non-integer quantity", async () => {
      await expect(addToCart(userId, productId, 0)).rejects.toThrow(
        "Quantity must be a positive integer",
      );

      await expect(addToCart(userId, productId, -2)).rejects.toThrow(
        "Quantity must be a positive integer",
      );

      await expect(addToCart(userId, productId, 1.5)).rejects.toThrow(
        "Quantity must be a positive integer",
      );

      expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("should reject a product that does not exist or is inactive", async () => {
      mocks.productFindFirst.mockResolvedValue(null);

      await expect(addToCart(userId, productId, 2)).rejects.toMatchObject({
        message: "Product is not available",
        statusCode: 404,
      });

      expect(mocks.cartUpsert).not.toHaveBeenCalled();
    });

    it("should reject a product with no available inventory", async () => {
      mocks.productFindFirst.mockResolvedValue({
        ...product,
        inventory: {
          quantity: 10,
          reservedQuantity: 10,
        },
      });

      await expect(addToCart(userId, productId, 1)).rejects.toMatchObject({
        message: "Product is out of stock",
        statusCode: 409,
      });

      expect(mocks.cartUpsert).not.toHaveBeenCalled();
    });

    it("should reject a quantity greater than available inventory", async () => {
      mocks.cartItemUpsert.mockResolvedValue({
        id: "item-123",
        cartId: cart.id,
        productId,
        quantity: 17,
      });

      await expect(addToCart(userId, productId, 17)).rejects.toMatchObject({
        message: "Only 16 units are currently available",
        statusCode: 409,
      });
    });
    it("should translate Prisma transaction conflicts into a 409 error", async () => {
      mocks.transaction.mockRejectedValue({
        code: "P2034",
      });

      await expect(addToCart(userId, productId, 2)).rejects.toMatchObject({
        message: "Cart was modified concurrently. Please try again",
        statusCode: 409,
      });
    });

    it("should propagate unexpected database errors", async () => {
      mocks.transaction.mockRejectedValue(
        new Error("Database connection failed"),
      );

      await expect(addToCart(userId, productId, 2)).rejects.toThrow(
        "Database connection failed",
      );
    });

    it("should preserve CartServiceError instances", async () => {
      mocks.productFindFirst.mockResolvedValue(null);

      await expect(addToCart(userId, productId, 2)).rejects.toBeInstanceOf(
        CartServiceError,
      );
    });
  });

  describe("updateCartItemQuantity", () => {
    const existingCartItem = {
      id: "item-123",
      cartId: cart.id,
      productId,
      quantity: 2,
      product: {
        id: productId,
        status: "ACTIVE",
        inventory: {
          quantity: 20,
          reservedQuantity: 4,
        },
      },
    };

    const mockUpdatedCart = {
      id: cart.id,
      userId,
      items: [
        {
          id: "item-123",
          productId,
          quantity: 5,
        },
      ],
    };

    beforeEach(() => {
      mocks.transaction.mockImplementation(async (callback) =>
        callback(transactionClient),
      );

      mocks.cartItemFindFirst.mockResolvedValue(existingCartItem);
      mocks.cartItemUpdate.mockResolvedValue({
        ...existingCartItem,
        quantity: 5,
      });

      mocks.transactionCartFindUnique.mockResolvedValue(mockUpdatedCart);
    });

    it("should update the quantity of an existing cart item", async () => {
      const result = await updateCartItemQuantity(userId, productId, 5);

      expect(result).toEqual(mockUpdatedCart);

      expect(mocks.cartItemFindFirst).toHaveBeenCalledWith({
        where: {
          productId,
          cart: {
            userId,
          },
        },
        include: {
          product: {
            select: {
              id: true,
              status: true,
              inventory: {
                select: {
                  quantity: true,
                  reservedQuantity: true,
                },
              },
            },
          },
        },
      });

      expect(mocks.cartItemUpdate).toHaveBeenCalledWith({
        where: {
          id: "item-123",
        },
        data: {
          quantity: 5,
        },
      });
    });

    it("should reject invalid quantities", async () => {
      await expect(
        updateCartItemQuantity(userId, productId, 0),
      ).rejects.toMatchObject({
        message: "Quantity must be a positive integer",
        statusCode: 400,
      });

      await expect(
        updateCartItemQuantity(userId, productId, -2),
      ).rejects.toMatchObject({
        message: "Quantity must be a positive integer",
        statusCode: 400,
      });

      await expect(
        updateCartItemQuantity(userId, productId, 1.5),
      ).rejects.toMatchObject({
        message: "Quantity must be a positive integer",
        statusCode: 400,
      });

      expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("should reject a product that does not belong to the customer's cart", async () => {
      mocks.cartItemFindFirst.mockResolvedValue(null);

      await expect(
        updateCartItemQuantity(userId, productId, 5),
      ).rejects.toMatchObject({
        message: "Product not found in cart",
        statusCode: 404,
      });

      expect(mocks.cartItemUpdate).not.toHaveBeenCalled();
    });

    it("should reject an inactive product", async () => {
      mocks.cartItemFindFirst.mockResolvedValue({
        ...existingCartItem,
        product: {
          ...existingCartItem.product,
          status: "ARCHIVED",
        },
      });

      await expect(
        updateCartItemQuantity(userId, productId, 5),
      ).rejects.toMatchObject({
        message: "Product is not available",
        statusCode: 404,
      });

      expect(mocks.cartItemUpdate).not.toHaveBeenCalled();
    });

    it("should reject a quantity greater than available inventory", async () => {
      await expect(
        updateCartItemQuantity(userId, productId, 17),
      ).rejects.toMatchObject({
        message: "Only 16 units are currently available",
        statusCode: 409,
      });

      expect(mocks.cartItemUpdate).not.toHaveBeenCalled();
    });

    it("should reject a product with no available inventory", async () => {
      mocks.cartItemFindFirst.mockResolvedValue({
        ...existingCartItem,
        product: {
          ...existingCartItem.product,
          inventory: {
            quantity: 10,
            reservedQuantity: 10,
          },
        },
      });

      await expect(
        updateCartItemQuantity(userId, productId, 1),
      ).rejects.toMatchObject({
        message: "Only 0 units are currently available",
        statusCode: 409,
      });
    });

    it("should translate transaction conflicts into a 409 error", async () => {
      mocks.transaction.mockRejectedValue({
        code: "P2034",
      });

      await expect(
        updateCartItemQuantity(userId, productId, 5),
      ).rejects.toMatchObject({
        message: "Cart was modified concurrently. Please try again",
        statusCode: 409,
      });
    });

    it("should propagate unexpected database errors", async () => {
      mocks.transaction.mockRejectedValue(
        new Error("Database connection failed"),
      );

      await expect(
        updateCartItemQuantity(userId, productId, 5),
      ).rejects.toThrow("Database connection failed");
    });

    it("should preserve CartServiceError instances", async () => {
      mocks.cartItemFindFirst.mockResolvedValue(null);

      await expect(
        updateCartItemQuantity(userId, productId, 5),
      ).rejects.toBeInstanceOf(CartServiceError);
    });
  });

  describe("removeCartItem", () => {
    const existingCartItem = {
      id: "item-123",
      cartId: cart.id,
      productId,
      quantity: 2,
      product: {
        id: productId,
        status: "ACTIVE",
        inventory: {
          quantity: 20,
          reservedQuantity: 4,
        },
      },
    };

    const mockUpdatedCart = {
      id: cart.id,
      userId,
      items: [
        {
          id: "item-123",
          productId,
          quantity: 5,
        },
      ],
    };
    it("should remove a cart item and return the updated cart", async () => {
      mocks.cartItemDeleteMany.mockResolvedValue({ count: 1 });
      mocks.transactionCartFindUnique.mockResolvedValue(mockUpdatedCart);

      const result = await removeCartItem(userId, productId);

      expect(mocks.cartItemDeleteMany).toHaveBeenCalledWith({
        where: {
          productId,
          cart: { userId },
        },
      });

      expect(mocks.transactionCartFindUnique).toHaveBeenCalledWith({
        where: { userId },
        include: expect.any(Object),
      });

      expect(result).toEqual(mockUpdatedCart);
    });

    it("should reject when the cart item does not belong to the customer", async () => {
      mocks.cartItemDeleteMany.mockResolvedValue({ count: 0 });

      await expect(removeCartItem(userId, productId)).rejects.toMatchObject({
        message: "Cart item not found",
        statusCode: 404,
      });

      expect(mocks.transactionCartFindUnique).not.toHaveBeenCalled();
    });

    it("should translate transaction conflicts into a 409 error", async () => {
      mocks.cartItemDeleteMany.mockRejectedValue({
        code: "P2034",
      });

      await expect(removeCartItem(userId, productId)).rejects.toMatchObject({
        statusCode: 409,
      });
    });

    it("should propagate unexpected database errors", async () => {
      const error = new Error("Database connection failed");

      mocks.cartItemDeleteMany.mockRejectedValue(error);

      await expect(removeCartItem(userId, productId)).rejects.toThrow(
        "Database connection failed",
      );
    });

    it("should preserve CartServiceError instances", async () => {
      const error = new CartServiceError("Custom error", 422);

      mocks.cartItemDeleteMany.mockRejectedValue(error);

      await expect(removeCartItem(userId, productId)).rejects.toBe(error);
    });
  });

  describe("clearCart", () => {
    const mockUpdatedCart = {
      id: cart.id,
      userId,
      items: [
        {
          id: "item-123",
          productId,
          quantity: 5,
        },
      ],
    };

    it("should remove all cart items and return the empty cart", async () => {
      const emptyCart = {
        ...mockUpdatedCart,
        items: [],
      };

      mocks.cartItemDeleteMany.mockResolvedValue({ count: 3 });
      mocks.transactionCartFindUnique.mockResolvedValue(emptyCart);

      const result = await clearCart(userId);

      expect(mocks.cartItemDeleteMany).toHaveBeenCalledWith({
        where: {
          cart: {
            userId,
          },
        },
      });

      expect(mocks.transactionCartFindUnique).toHaveBeenCalledWith({
        where: { userId },
        include: expect.any(Object),
      });

      expect(result).toEqual(emptyCart);
    });

    it("should succeed when the cart is already empty", async () => {
      const emptyCart = {
        ...mockUpdatedCart,
        items: [],
      };

      mocks.cartItemDeleteMany.mockResolvedValue({ count: 0 });
      mocks.transactionCartFindUnique.mockResolvedValue(emptyCart);

      const result = await clearCart(userId);

      expect(result).toEqual(emptyCart);
    });

    it("should translate transaction conflicts into a 409 error", async () => {
      mocks.cartItemDeleteMany.mockRejectedValue({
        code: "P2034",
      });

      await expect(clearCart(userId)).rejects.toMatchObject({
        statusCode: 409,
      });
    });

    it("should propagate unexpected database errors", async () => {
      const error = new Error("Database connection failed");

      mocks.cartItemDeleteMany.mockRejectedValue(error);

      await expect(clearCart(userId)).rejects.toThrow(
        "Database connection failed",
      );
    });
  });
});
