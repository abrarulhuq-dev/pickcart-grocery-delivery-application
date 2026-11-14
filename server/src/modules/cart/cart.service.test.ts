import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cartFindUnique: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    cart: {
      findUnique: mocks.cartFindUnique,
    },
  },
}));

import { getCart } from "./cart.service.js";

describe("Cart service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getCart", () => {
    const userId = "550e8400-e29b-41d4-a716-446655440000";

    it("should return the customer's cart with items and product details", async () => {
      const mockCart = {
        id: "cart-123",
        userId,
        items: [
          {
            id: "item-123",
            cartId: "cart-123",
            productId: "product-123",
            quantity: 2,
            product: {
              id: "product-123",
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
        where: {
          userId,
        },
        include: {
          items: {
            orderBy: {
              createdAt: "asc",
            },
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

      expect(mocks.cartFindUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId },
        }),
      );
    });

    it("should propagate database errors", async () => {
      const error = new Error("Database connection failed");

      mocks.cartFindUnique.mockRejectedValue(error);

      await expect(getCart(userId)).rejects.toThrow(
        "Database connection failed",
      );
    });
  });
});