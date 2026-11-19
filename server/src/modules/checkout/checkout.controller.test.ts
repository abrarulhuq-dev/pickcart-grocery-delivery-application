
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

const mocks = vi.hoisted(() => ({
  getCheckoutQuote: vi.fn(),
}));

vi.mock("./checkout.service.js", () => ({
  getCheckoutQuote: mocks.getCheckoutQuote,
}));

import { getCheckoutQuoteController } from "./checkout.controller.js";

describe("Checkout controller", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const addressId = "650e8400-e29b-41d4-a716-446655440000";

  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  const result = {
    address: {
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
    },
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
  };

  beforeEach(() => {
    vi.clearAllMocks();

    req = {
      body: { addressId },
    };

    res = {
      locals: {
        auth: { userId, role: "CUSTOMER" },
      },
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();

    mocks.getCheckoutQuote.mockResolvedValue(result);
  });

  describe("getCheckoutQuoteController", () => {
    it("should return the checkout quote with status 200", async () => {
      await getCheckoutQuoteController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.getCheckoutQuote).toHaveBeenCalledWith(userId, {
        addressId,
      });

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Checkout quote retrieved successfully",
        data: result,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("Delivery address not found");

      mocks.getCheckoutQuote.mockRejectedValue(error);

      await getCheckoutQuoteController(
        req as Request,
        res as Response,
        next,
      );

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });

    it("should use the authenticated customer's user ID", async () => {
      const anotherUserId = "750e8400-e29b-41d4-a716-446655440000";

      res!.locals!.auth = {
        userId: anotherUserId,
        role: "CUSTOMER",
      };

      await getCheckoutQuoteController(
        req as Request,
        res as Response,
        next,
      );

      expect(mocks.getCheckoutQuote).toHaveBeenCalledWith(
        anotherUserId,
        { addressId },
      );
    });
  });
});
