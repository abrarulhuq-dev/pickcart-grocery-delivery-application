import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const mocks = vi.hoisted(() => ({
  createProduct: vi.fn(),
  mockGetProductBySlug: vi.fn(),
  getProducts: vi.fn(),
  updateProduct: vi.fn(),
}));

vi.mock("./products.service.js", () => ({
  createProduct: mocks.createProduct,
  getProductbySlug: mocks.mockGetProductBySlug,
  getProducts: mocks.getProducts,
  updateProduct: mocks.updateProduct,
}));

import {
  createProductController,
  getProductBySlugController,
  getProductsController,
  updateProductController,
} from "./products.controller.js";

describe("Product controller", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const createResponse = () => ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  });

  describe("createProductController", () => {
    it("creates a product and returns 201", async () => {
      const productInput = {
        name: "Organic Rice",
        slug: "organic-rice",
        sku: "RICE-001",
        description: "Premium organic rice",
        brand: "Farm Fresh",
        categoryId: "550e8400-e29b-41d4-a716-446655440000",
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
        data: createdProduct,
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
          categoryId: "550e8400-e29b-41d4-a716-446655440000",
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

  describe("updateProductController", () => {
    const productId = "550e8400-e29b-41d4-a716-446655440000";

    it("updates a product and returns 200", async () => {
      const productInput = {
        name: "Updated Organic Rice",
        price: 135,
      };

      const updatedProduct = {
        id: productId,
        name: "Updated Organic Rice",
        price: 135,
      };

      mocks.updateProduct.mockResolvedValue(updatedProduct);

      const req = {
        params: { id: productId },
        body: productInput,
      };

      const res = createResponse();
      const next = vi.fn();

      await updateProductController(
        req as unknown as Request,
        res as unknown as Response,
        next,
      );

      expect(mocks.updateProduct).toHaveBeenCalledWith(productId, productInput);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Product updated successfully",
        data: updatedProduct,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("rejects an invalid product ID with 400", async () => {
      const req = {
        params: { id: "invalid-id" },
        body: { name: "Updated Rice" },
      };

      const res = createResponse();
      const next = vi.fn();

      await updateProductController(
        req as unknown as Request,
        res as unknown as Response,
        next,
      );

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid product ID",
      });

      expect(mocks.updateProduct).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });

    it("rejects invalid product data with 400", async () => {
      const req = {
        params: { id: productId },
        body: {
          name: "",
        },
      };

      const res = createResponse();
      const next = vi.fn();

      await updateProductController(
        req as unknown as Request,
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

      expect(mocks.updateProduct).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });

    it("forwards service errors to the error handler", async () => {
      const serviceError = new Error("Database connection failed");

      mocks.updateProduct.mockRejectedValue(serviceError);

      const req = {
        params: { id: productId },
        body: { name: "Updated Rice" },
      };

      const res = createResponse();
      const next = vi.fn();

      await updateProductController(
        req as unknown as Request,
        res as unknown as Response,
        next,
      );

      expect(mocks.updateProduct).toHaveBeenCalledWith(productId, {
        name: "Updated Rice",
      });

      expect(next).toHaveBeenCalledWith(serviceError);
      expect(res.status).not.toHaveBeenCalled();
    });
  });
  describe("getProductBySlugController", () => {
    it("should return a product successfully", async () => {
      const mockProduct = {
        id: "product-123",
        name: "Organic Apple",
        slug: "organic-apple",
        status: "ACTIVE",
        images: [],
      };

      mocks.mockGetProductBySlug.mockResolvedValue(mockProduct);

      const req = {
        params: { slug: "organic-apple" },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      await getProductBySlugController(req, res, next);

      expect(mocks.mockGetProductBySlug).toHaveBeenCalledWith("organic-apple");

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Product retrieved successfully",
        data: mockProduct,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("Database connection failed");

      mocks.mockGetProductBySlug.mockRejectedValue(error);

      const req = {
        params: { slug: "organic-apple" },
      } as any;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      } as any;

      const next = vi.fn();

      await getProductBySlugController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getProductsController", () => {
    it("should return paginated products successfully", async () => {
      const mockResult = {
        products: [
          {
            id: "product-1",
            name: "Apple",
            status: "ACTIVE",
            images: [],
          },
        ],
        pagination: {
          total: 25,
          page: 2,
          limit: 10,
          totalPages: 3,
        },
      };

      mocks.getProducts.mockResolvedValue(mockResult);

      const req = {
        query: {
          page: "2",
          limit: "10",
          sortBy: "newest"
        },
      } as unknown as Request;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;

      const next = vi.fn();

      await getProductsController(req, res, next);

      expect(mocks.getProducts).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        sortBy: "newest"
      });

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Products retrieved successfully",
        data: mockResult,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should return 400 when query parameters are invalid", async () => {
      const req = {
        query: {
          page: "0",
          limit: "100",
        },
      } as unknown as Request;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;

      const next = vi.fn();

      await getProductsController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: "Invalid query parameters",
          errors: expect.any(Object),
        }),
      );

      expect(mocks.getProducts).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const mockError = new Error("Database connection failed");

      mocks.getProducts.mockRejectedValue(mockError);

      const req = {
        query: {
          page: "1",
          limit: "12",
          sortBy: "newest"
        },
      } as unknown as Request;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;

      const next = vi.fn();

      await getProductsController(req, res, next);

      expect(mocks.getProducts).toHaveBeenCalledWith({
        page: 1,
        limit: 12,
        sortBy: "newest"
      });

      expect(next).toHaveBeenCalledWith(mockError);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });
  });
});
