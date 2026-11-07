import { describe, expect, it } from "vitest";
import { productListQuerySchema } from "./products.validation.js";

describe("productListQuerySchema", () => {
  it("should apply default pagination values", () => {
    const result = productListQuerySchema.parse({});

    expect(result).toEqual({
      page: 1,
      limit: 12,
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
});