import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import {
  createCategoryController,
  getCategoriesController,
  updateCategoryController,
  archiveCategoryController,
} from "./categories.controller.js";

const {
  mockCreateCategory,
  mockGetCategories,
  mockUpdateCategory,
  mockArchiveCategory,
} = vi.hoisted(() => ({
  mockCreateCategory: vi.fn(),
  mockGetCategories: vi.fn(),
  mockUpdateCategory: vi.fn(),
  mockArchiveCategory: vi.fn(),
}));

vi.mock("./categories.service.js", () => ({
  createCategory: mockCreateCategory,
  getCategories: mockGetCategories,
  updateCategory: mockUpdateCategory,
  archiveCategory: mockArchiveCategory,
}));

const createMocks = (body = {}, params = {}) => {
  const req = {
    body,
    params,
  } as unknown as Request;

  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  } as unknown as Response;

  const next = vi.fn() as NextFunction;

  return { req, res, next };
};

const mockCategory = {
  id: "category-123",
  name: "Fresh Vegetables",
  slug: "fresh-vegetables",
  description: "Fresh vegetables",
  image: "https://example.com/vegetables.jpg",
  isActive: true,
};

describe("Categories controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createCategoryController", () => {
    it("should create a category and return 201", async () => {
      mockCreateCategory.mockResolvedValue(mockCategory);

      const { req, res, next } = createMocks({
        name: "Fresh Vegetables",
        slug: "fresh-vegetables",
        description: "Fresh vegetables",
        image: "https://example.com/vegetables.jpg",
      });

      await createCategoryController(req, res, next);

      expect(mockCreateCategory).toHaveBeenCalledWith({
        name: "Fresh Vegetables",
        slug: "fresh-vegetables",
        description: "Fresh vegetables",
        image: "https://example.com/vegetables.jpg",
      });

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Category created successfully",
        data: { category: mockCategory },
      });
      expect(next).not.toHaveBeenCalled();
    });

    it("should return 400 when category data is invalid", async () => {
      const { req, res, next } = createMocks({
        name: "",
        slug: "INVALID SLUG",
      });

      await createCategoryController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mockCreateCategory).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to next", async () => {
      const error = new Error("Database error");
      mockCreateCategory.mockRejectedValue(error);

      const { req, res, next } = createMocks({
        name: "Fresh Vegetables",
        slug: "fresh-vegetables",
        image: "https://example.com/vegetables.jpg",
      });

      await createCategoryController(req, res, next);

      expect(mockCreateCategory).toHaveBeenCalled();
      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getCategoriesController", () => {
    it("should return categories with status 200", async () => {
      mockGetCategories.mockResolvedValue([mockCategory]);

      const { req, res, next } = createMocks();

      await getCategoriesController(req, res, next);

      expect(mockGetCategories).toHaveBeenCalledWith();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Categories retrieved successfully",
        data: { categories: [mockCategory] },
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("updateCategoryController", () => {
    it("should update a category and return 200", async () => {
      mockUpdateCategory.mockResolvedValue({
        ...mockCategory,
        name: "Fresh Fruits",
      });

      const { req, res, next } = createMocks(
        { name: "Fresh Fruits" },
        { id: "category-123" },
      );

      await updateCategoryController(req, res, next);

      expect(mockUpdateCategory).toHaveBeenCalledWith("category-123", {
        name: "Fresh Fruits",
      });

      expect(res.status).toHaveBeenCalledWith(200);
      expect(next).not.toHaveBeenCalled();
    });

    it("should reject an empty update", async () => {
      const { req, res, next } = createMocks({}, { id: "category-123" });

      await updateCategoryController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mockUpdateCategory).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("archiveCategoryController", () => {
    it("should archive a category and return 200", async () => {
      mockArchiveCategory.mockResolvedValue({
        ...mockCategory,
        isActive: false,
      });

      const { req, res, next } = createMocks({}, { id: "category-123" });

      await archiveCategoryController(req, res, next);

      expect(mockArchiveCategory).toHaveBeenCalledWith("category-123");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Category archived successfully",
        data: {
          category: { ...mockCategory, isActive: false },
        },
      });
      expect(next).not.toHaveBeenCalled();
    });
  });
});
