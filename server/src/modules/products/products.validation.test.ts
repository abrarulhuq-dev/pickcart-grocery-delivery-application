import { describe, expect, it } from "vitest";

import {
  createProductSchema,
  updateProductSchema,
  productListQuerySchema,
} from "./products.validation.js";

const validCategoryId = "550e8400-e29b-41d4-a716-446655440000";

const validProductData = {
  name: "Organic Apples",
  slug: "organic-apples",
  sku: "ORG-APPLE-001",
  description: "Fresh organic apples",
  brand: "Fresh Farm",
  categoryId: validCategoryId,
  price: 150,
  unitValue: 1,
  unit: "KILOGRAM",
};

describe("createProductSchema", () => {
  it("should accept a valid product with a category ID", () => {
    const result = createProductSchema.safeParse(validProductData);

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.categoryId).toBe(validCategoryId);
    }
  });

  it("should reject a product without categoryId", () => {
    const { categoryId, ...productWithoutCategory } = validProductData;

    const result = createProductSchema.safeParse(productWithoutCategory);

    expect(result.success).toBe(false);
  });

  it("should reject an invalid category UUID", () => {
    const result = createProductSchema.safeParse({
      ...validProductData,
      categoryId: "invalid-category-id",
    });

    expect(result.success).toBe(false);
  });
});

describe("updateProductSchema", () => {
  it("should allow updating a product without providing categoryId", () => {
    const result = updateProductSchema.safeParse({
      name: "Updated Organic Apples",
    });

    expect(result.success).toBe(true);
  });

  it("should accept a valid category UUID when updating", () => {
    const result = updateProductSchema.safeParse({
      categoryId: validCategoryId,
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.categoryId).toBe(validCategoryId);
    }
  });

  it("should reject an invalid category UUID when updating", () => {
    const result = updateProductSchema.safeParse({
      categoryId: "invalid-category-id",
    });

    expect(result.success).toBe(false);
  });
});
