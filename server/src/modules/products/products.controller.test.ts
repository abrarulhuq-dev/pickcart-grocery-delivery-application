
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const mocks = vi.hoisted(() => ({
  createProduct: vi.fn(),
}));

vi.mock("./products.service.js", () => ({
  createProduct: mocks.createProduct,
}));



import { createProductController } from "./products.controller.js";

describe("Product controller", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const createResponse = () => ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  });

  describe("Production controller", () => {
    it("creates a product and returns 201", async () => {
      const productInput = {
        name: "Organic Rice",
        slug: "organic-rice",
        sku: "RICE-001",
        description: "Premium organic rice",
        brand: "Farm Fresh",
        price: 120,
        unitValue: 1,
        unit: "KILOGRAM",
        isOrganic: true,
      };

      const createdProduct = {
        id: "product-123",
        ...productInput,
        status: "DRAFT",
        images: [],
      };

      mocks.createProduct.mockResolvedValue(createdProduct);

      const req = {
        body: productInput,
      };

      const res = createResponse();
      const next = vi.fn();

      await createProductController(
        req as Request,
        res as unknown as Response,
        next,
      );

      expect(mocks.createProduct).toHaveBeenCalledWith(productInput);

      expect(res.status).toHaveBeenCalledWith(201);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Product created successfully",
        data: {
          product: createdProduct,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("rejects invalid product data with 400", async () => {
      const req = {
        body: {
          name: "",
          price: -100,
        },
      };

      const res = createResponse();
      const next = vi.fn();

      await createProductController(
        req as Request,
        res as unknown as Response,
        next,
      );

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: "Invalid product data",
          errors: expect.any(Array),
        }),
      );

      expect(mocks.createProduct).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });

    it("forwards service errors to the error handler", async () => {
      const serviceError = new Error("Database connection failed");

      mocks.createProduct.mockRejectedValue(serviceError);

      const req = {
        body: {
          name: "Organic Rice",
          slug: "organic-rice",
          sku: "RICE-001",
          description: "Premium organic rice",
          brand: "Farm Fresh",
          price: 120,
          unitValue: 1,
          unit: "KILOGRAM",
          isOrganic: true,
        },
      };

      const res = createResponse();
      const next = vi.fn();

      await createProductController(
        req as Request,
        res as unknown as Response,
        next,
      );

      expect(next).toHaveBeenCalledWith(serviceError);
      expect(res.status).not.toHaveBeenCalled();
    });
  });
});
