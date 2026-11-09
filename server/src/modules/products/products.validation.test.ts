import { describe, expect, it } from "vitest";
import { productListQuerySchema } from "./products.validation.js";

describe("productListQuerySchema", () => {
  it("should apply default pagination values", () => {
    const result = productListQuerySchema.parse({});

    expect(result).toEqual({
      page: 1,
      limit: 12,
      sortBy: "newest",
    });
  });

  it("should convert query strings into numbers", () => {
    const result = productListQuerySchema.parse({
      page: "2",
      limit: "20",
    });

    expect(result).toEqual({
      page: 2,
      limit: 20,
      sortBy: "newest",
    });
  });

  it("should reject page numbers below 1", () => {
    const result = productListQuerySchema.safeParse({
      page: "0",
    });

    expect(result.success).toBe(false);
  });

  it("should reject limits above 50", () => {
    const result = productListQuerySchema.safeParse({
      limit: "100",
    });

    expect(result.success).toBe(false);
  });

  it("should reject non-integer pagination values", () => {
    const result = productListQuerySchema.safeParse({
      page: "1.5",
    });

    expect(result.success).toBe(false);
  });

  it("should accept a search query", () => {
    const result = productListQuerySchema.safeParse({
      search: "Apple",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.search).toBe("Apple");
    }
  });

  it("should trim whitespace from search query", () => {
    const result = productListQuerySchema.safeParse({
      search: "  Apple  ",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.search).toBe("Apple");
    }
  });

  it("should convert an empty search query to undefined", () => {
    const result = productListQuerySchema.safeParse({
      search: "",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.search).toBeUndefined();
    }
  });

  it("should reject search queries longer than 100 characters", () => {
    const result = productListQuerySchema.safeParse({
      search: "a".repeat(101),
    });

    expect(result.success).toBe(false);
  });

  it("should validate brand filter", () => {
    const result = productListQuerySchema.safeParse({
      brand: "Fresh Farm",
    });

    expect(result.success).toBe(true);
  });

  it("should convert isOrganic query string to boolean", () => {
    const result = productListQuerySchema.safeParse({
      isOrganic: "true",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.isOrganic).toBe(true);
    }
  });

  it("should accept false for isOrganic", () => {
    const result = productListQuerySchema.safeParse({
      isOrganic: "false",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.isOrganic).toBe(false);
    }
  });

  it("should reject invalid product unit", () => {
    const result = productListQuerySchema.safeParse({
      unit: "INVALID",
    });

    expect(result.success).toBe(false);
  });
  it("should accept valid price range", () => {
    const result = productListQuerySchema.safeParse({
      minPrice: "50",
      maxPrice: "500",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.minPrice).toBe(50);
      expect(result.data.maxPrice).toBe(500);
    }
  });

  it("should accept minimum price without maximum price", () => {
    const result = productListQuerySchema.safeParse({
      minPrice: "50",
    });

    expect(result.success).toBe(true);
  });

  it("should reject negative prices", () => {
    const result = productListQuerySchema.safeParse({
      minPrice: "-10",
    });

    expect(result.success).toBe(false);
  });

  it("should reject minimum price greater than maximum price", () => {
    const result = productListQuerySchema.safeParse({
      minPrice: "500",
      maxPrice: "100",
    });

    expect(result.success).toBe(false);
  });

  it("defaults sorting to newest", () => {
    const result = productListQuerySchema.safeParse({});

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.sortBy).toBe("newest");
    }
  });

  it.each(["newest", "price_asc", "price_desc", "rating"] as const)(
    "accepts sortBy=%s",
    (sortBy) => {
      const result = productListQuerySchema.safeParse({ sortBy });

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.sortBy).toBe(sortBy);
      }
    },
  );

  it("rejects an unsupported sorting option", () => {
    const result = productListQuerySchema.safeParse({
      sortBy: "random",
    });

    expect(result.success).toBe(false);
  });
});
