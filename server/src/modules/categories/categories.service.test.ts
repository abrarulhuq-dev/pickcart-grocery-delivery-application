import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";

import {
  archiveCategory,
  createCategory,
  getCategories,
  updateCategory,
} from "./categories.service.js";

import type { CreateCategoryInput } from "./categories.validation.js";

const { mockCreate, mockFindMany, mockUpdate } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockFindMany: vi.fn(),
  mockUpdate: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    category: {
      create: mockCreate,
      findMany: mockFindMany,
      update: mockUpdate,
    },
  },
}));

const categoryInput: CreateCategoryInput = {
  name: "Fresh Vegetables",
  slug: "fresh-vegetables",
  description: "Fresh vegetables for everyday cooking",
  image: "https://example.com/vegetables.jpg",
};

const mockCategory = {
  id: "category-123",
  ...categoryInput,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("Categories service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createCategory", () => {
    it("should create a category successfully", async () => {
      mockCreate.mockResolvedValue(mockCategory);

      const result = await createCategory(categoryInput);

      expect(mockCreate).toHaveBeenCalledWith({
        data: categoryInput,
      });

      expect(result).toEqual(mockCategory);
    });

    it("should throw 409 when the slug already exists", async () => {
      const error = new Prisma.PrismaClientKnownRequestError(
        "Unique constraint failed",
        {
          code: "P2002",
          clientVersion: "test",
        },
      );

      mockCreate.mockRejectedValue(error);

      await expect(createCategory(categoryInput)).rejects.toMatchObject({
        message: "Category already exists",
        statusCode: 409,
      });
    });

    it("should rethrow unexpected database errors", async () => {
      const error = new Error("Database connection failed");

      mockCreate.mockRejectedValue(error);

      await expect(createCategory(categoryInput)).rejects.toThrow(error);
    });
  });

  describe("getCategories", () => {
    it("should return only active categories by default", async () => {
      mockFindMany.mockResolvedValue([mockCategory]);

      const result = await getCategories();

      expect(mockFindMany).toHaveBeenCalledWith({
        where: { isActive: true },
        orderBy: { name: "asc" },
      });

      expect(result).toEqual([mockCategory]);
    });

    it("should return all categories when includeInactive is true", async () => {
      mockFindMany.mockResolvedValue([mockCategory]);

      await getCategories(true);

      expect(mockFindMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { name: "asc" },
      });
    });
  });

  describe("updateCategory", () => {
    it("should update a category successfully", async () => {
      const input = { name: "Fresh Fruits" };

      mockUpdate.mockResolvedValue({
        ...mockCategory,
        ...input,
      });

      const result = await updateCategory("category-123", input);

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: "category-123" },
        data: input,
      });

      expect(result.name).toBe("Fresh Fruits");
    });

    it("should throw 409 when the updated slug already exists", async () => {
      const error = new Prisma.PrismaClientKnownRequestError(
        "Unique constraint failed",
        {
          code: "P2002",
          clientVersion: "test",
        },
      );

      mockUpdate.mockRejectedValue(error);

      await expect(
        updateCategory("category-123", { slug: "existing-slug" }),
      ).rejects.toMatchObject({
        statusCode: 409,
      });
    });

    it("should throw 404 when the category does not exist", async () => {
      const error = new Prisma.PrismaClientKnownRequestError(
        "Record not found",
        {
          code: "P2025",
          clientVersion: "test",
        },
      );

      mockUpdate.mockRejectedValue(error);

      await expect(
        updateCategory("unknown-id", { name: "New Name" }),
      ).rejects.toMatchObject({
        message: "Category not found",
        statusCode: 404,
      });
    });
  });
  describe("archiveCategory", () => {
    it("should archive a category successfully", async () => {
      mockUpdate.mockResolvedValue({
        ...mockCategory,
        isActive: false,
      });

      const result = await archiveCategory("category-123");

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: "category-123" },
        data: { isActive: false },
      });

      expect(result.isActive).toBe(false);
    });

    it("should throw 404 when the category does not exist", async () => {
      const error = new Prisma.PrismaClientKnownRequestError(
        "Record not found",
        {
          code: "P2025",
          clientVersion: "test",
        },
      );

      mockUpdate.mockRejectedValue(error);

      await expect(archiveCategory("unknown-id")).rejects.toMatchObject({
        message: "Category not found",
        statusCode: 404,
      });
    });
  });
});
