
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  addressFindFirst: vi.fn(),
  cartFindUnique: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    address: {
      findFirst: mocks.addressFindFirst,
    },
    cart: {
      findUnique: mocks.cartFindUnique,
    },
    $transaction: mocks.transaction,
  },
}));

import {
  CheckoutServiceError,
  getCheckoutQuote,
} from "./checkout.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

describe("Checkout service", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const addressId = "650e8400-e29b-41d4-a716-446655440000";

  const address = {
    id: addressId,
    label: "Home",
    recipientName: "Test Customer",
    phone: "9876543210",
    addressLine1: "Street 1",
    addressLine2: null,
    city: "Kochi",
    state: "Kerala",
    postalCode: "682001",
    country: "India",
  };

  const createCartItem = (overrides = {}) => ({
    id: "750e8400-e29b-41d4-a716-446655440000",
    quantity: 2,
    product: {
      id: "850e8400-e29b-41d4-a716-446655440000",
      name: "Organic Apples",
      slug: "organic-apples",
      sku: "APPLE-001",
      price: new Prisma.Decimal("100.00"),
      unitValue: new Prisma.Decimal("1.000"),
      unit: "KG",
      status: "ACTIVE",
      images: [{ url: "https://example.com/apple.jpg" }],
      inventory: {
        quantity: 20,
        reservedQuantity: 5,
      },
    },
    ...overrides,
  });

  const transactionClient = {
    address: {
      findFirst: mocks.addressFindFirst,
    },
    cart: {
      findUnique: mocks.cartFindUnique,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mocks.transaction.mockImplementation(async (callback) =>
      callback(transactionClient),
    );

    mocks.addressFindFirst.mockResolvedValue(address);

    mocks.cartFindUnique.mockResolvedValue({
      id: "950e8400-e29b-41d4-a716-446655440000",
      items: [createCartItem()],
    });
  });

  describe("getCheckoutQuote", () => {
    it("should return a checkout quote with correct pricing", async () => {
      const result = await getCheckoutQuote(userId, { addressId });

      expect(result).toMatchObject({
        address,
        items: [
          {
            productId: "850e8400-e29b-41d4-a716-446655440000",
            name: "Organic Apples",
            slug: "organic-apples",
            sku: "APPLE-001",
            image: "https://example.com/apple.jpg",
            unitValue: "1",
            unit: "KG",
            unitPrice: "100.00",
            quantity: 2,
            availableQuantity: 15,
            lineTotal: "200.00",
          },
        ],
        pricing: {
          subtotal: "200.00",
          discount: "0.00",
          deliveryFee: "0.00",
          tax: "0.00",
          total: "200.00",
          currency: "INR",
        },
      });

      expect(mocks.addressFindFirst).toHaveBeenCalledWith({
        where: {
          id: addressId,
          userId,
        },
        select: expect.any(Object),
      });

      expect(mocks.cartFindUnique).toHaveBeenCalledWith({
        where: { userId },
        select: expect.any(Object),
      });
    });

    it("should calculate the subtotal correctly for multiple products", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: "950e8400-e29b-41d4-a716-446655440000",
        items: [
          createCartItem(),
          createCartItem({
            id: "750e8400-e29b-41d4-a716-446655440001",
            quantity: 3,
            product: {
              id: "850e8400-e29b-41d4-a716-446655440001",
              name: "Fresh Milk",
              slug: "fresh-milk",
              sku: "MILK-001",
              price: new Prisma.Decimal("50.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "L",
              status: "ACTIVE",
              images: [],
              inventory: {
                quantity: 30,
                reservedQuantity: 10,
              },
            },
          }),
        ],
      });

      const result = await getCheckoutQuote(userId, { addressId });

      expect(result.pricing).toMatchObject({
        subtotal: "350.00",
        discount: "0.00",
        deliveryFee: "0.00",
        tax: "0.00",
        total: "350.00",
        currency: "INR",
      });

      expect(result.items).toHaveLength(2);
      expect(result.items[1]).toMatchObject({
        name: "Fresh Milk",
        quantity: 3,
        lineTotal: "150.00",
        availableQuantity: 20,
      });
    });

    it("should return null image when a product has no images", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: "950e8400-e29b-41d4-a716-446655440000",
        items: [
          createCartItem({
            product: {
              id: "850e8400-e29b-41d4-a716-446655440000",
              name: "Organic Apples",
              slug: "organic-apples",
              sku: "APPLE-001",
              price: new Prisma.Decimal("100.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "KG",
              status: "ACTIVE",
              images: [],
              inventory: {
                quantity: 20,
                reservedQuantity: 5,
              },
            },
          }),
        ],
      });

      const result = await getCheckoutQuote(userId, { addressId });

      expect(result.items[0].image).toBeNull();
    });

    it("should reject when the delivery address does not exist", async () => {
      mocks.addressFindFirst.mockResolvedValue(null);

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toMatchObject({
        message: "Delivery address not found",
        statusCode: 404,
      });

      expect(mocks.cartFindUnique).not.toHaveBeenCalled();
    });

    it("should reject an address that does not belong to the customer", async () => {
      mocks.addressFindFirst.mockResolvedValue(null);

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toBeInstanceOf(CheckoutServiceError);

      expect(mocks.addressFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: addressId,
            userId,
          },
        }),
      );
    });

    it("should reject when the customer does not have a cart", async () => {
      mocks.cartFindUnique.mockResolvedValue(null);

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toMatchObject({
        message: "Your cart is empty",
        statusCode: 400,
      });
    });

    it("should reject when the cart has no items", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: "950e8400-e29b-41d4-a716-446655440000",
        items: [],
      });

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toMatchObject({
        message: "Your cart is empty",
        statusCode: 400,
      });
    });

    it("should reject when a product is no longer active", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: "950e8400-e29b-41d4-a716-446655440000",
        items: [
          createCartItem({
            product: {
              id: "850e8400-e29b-41d4-a716-446655440000",
              name: "Organic Apples",
              slug: "organic-apples",
              sku: "APPLE-001",
              price: new Prisma.Decimal("100.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "KG",
              status: "ARCHIVED",
              images: [],
              inventory: {
                quantity: 20,
                reservedQuantity: 5,
              },
            },
          }),
        ],
      });

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toMatchObject({
        message: "Organic Apples is no longer available",
        statusCode: 409,
      });
    });

    it("should reject when available stock is insufficient", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: "950e8400-e29b-41d4-a716-446655440000",
        items: [
          createCartItem({
            quantity: 10,
            product: {
              id: "850e8400-e29b-41d4-a716-446655440000",
              name: "Organic Apples",
              slug: "organic-apples",
              sku: "APPLE-001",
              price: new Prisma.Decimal("100.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "KG",
              status: "ACTIVE",
              images: [],
              inventory: {
                quantity: 12,
                reservedQuantity: 5,
              },
            },
          }),
        ],
      });

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toMatchObject({
        message: "Organic Apples has only 7 units available",
        statusCode: 409,
      });
    });

    it("should reject when a product has no inventory record", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: "950e8400-e29b-41d4-a716-446655440000",
        items: [
          createCartItem({
            product: {
              id: "850e8400-e29b-41d4-a716-446655440000",
              name: "Organic Apples",
              slug: "organic-apples",
              sku: "APPLE-001",
              price: new Prisma.Decimal("100.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "KG",
              status: "ACTIVE",
              images: [],
              inventory: null,
            },
          }),
        ],
      });

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toMatchObject({
        message: "Organic Apples has only 0 units available",
        statusCode: 409,
      });
    });

    it("should translate Prisma transaction conflicts into a 409 error", async () => {
      const prismaError = Object.assign(
        new Error("Transaction conflict"),
        { code: "P2034" },
      );

      mocks.transaction.mockRejectedValue(prismaError);

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toMatchObject({
        message: "Checkout information changed. Please try again",
        statusCode: 409,
      });
    });

    it("should rethrow unexpected database errors", async () => {
      const databaseError = new Error("Database connection failed");

      mocks.transaction.mockRejectedValue(databaseError);

      await expect(
        getCheckoutQuote(userId, { addressId }),
      ).rejects.toThrow("Database connection failed");
    });

    it("should execute the quote inside a RepeatableRead transaction", async () => {
      await getCheckoutQuote(userId, { addressId });

      expect(mocks.transaction).toHaveBeenCalledWith(
        expect.any(Function),
        {
          isolationLevel: "RepeatableRead",
        },
      );
    });
  });
});
