import { describe, expect, it } from "vitest";

import {
  inventoryProductIdParamsSchema,
  restockInventorySchema,
  adjustInventorySchema,
  updateLowStockThresholdSchema,
} from "./inventory.validation.js";

describe("Inventory Validation", () => {
  describe("inventoryProductIdParamsSchema", () => {
    it("should accept a valid UUID", () => {
      const result = inventoryProductIdParamsSchema.safeParse({
        productId: "550e8400-e29b-41d4-a716-446655440000",
      });

      expect(result.success).toBe(true);
    });

    it("should reject an invalid UUID", () => {
      const result = inventoryProductIdParamsSchema.safeParse({
        productId: "invalid-id",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("restockInventorySchema", () => {
    it("should accept valid restock data", () => {
      const result = restockInventorySchema.safeParse({
        quantity: 10,
        note: "New stock received",
      });

      expect(result.success).toBe(true);
    });

    it.each([0, -5, 1.5])(
      "should reject invalid restock quantity: %s",
      (quantity) => {
        const result = restockInventorySchema.safeParse({
          quantity,
        });

        expect(result.success).toBe(false);
      },
    );

    it("should reject string quantities", () => {
      const result = restockInventorySchema.safeParse({
        quantity: "10",
      });

      expect(result.success).toBe(false);
    });

    it("should reject notes longer than 500 characters", () => {
      const result = restockInventorySchema.safeParse({
        quantity: 10,
        note: "a".repeat(501),
      });

      expect(result.success).toBe(false);
    });
  });

  describe("adjustInventorySchema", () => {
    it("should accept valid adjustment data", () => {
      const result = adjustInventorySchema.safeParse({
        quantity: 15,
        note: "Physical stock count",
      });

      expect(result.success).toBe(true);
    });

    it("should accept zero quantity", () => {
      const result = adjustInventorySchema.safeParse({
        quantity: 0,
      });

      expect(result.success).toBe(true);
    });

    it.each([-1, 1.5])(
      "should reject invalid adjustment quantity: %s",
      (quantity) => {
        const result = adjustInventorySchema.safeParse({
          quantity,
        });

        expect(result.success).toBe(false);
      },
    );
  });

  describe("updateLowStockThresholdSchema", () => {
    it("should accept a valid threshold", () => {
      const result = updateLowStockThresholdSchema.safeParse({
        threshold: 10,
      });

      expect(result.success).toBe(true);
    });

    it("should accept zero threshold", () => {
      const result = updateLowStockThresholdSchema.safeParse({
        threshold: 0,
      });

      expect(result.success).toBe(true);
    });

    it.each([-1, 1.5])(
      "should reject invalid threshold: %s",
      (threshold) => {
        const result = updateLowStockThresholdSchema.safeParse({
          threshold,
        });

        expect(result.success).toBe(false);
      },
    );
  });
});