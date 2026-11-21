import { describe, expect, it } from "vitest";
import { createOrderSchema, listOrdersSchema, orderIdParamSchema } from "./order.validation.js";

describe("Order Validation", () => {
  describe("createOrderSchema", () => {
    it("should validate order creation input", () => {
      const result = createOrderSchema.safeParse({
        addressId: "550e8400-e29b-41d4-a716-446655440000",
        paymentMethod: "COD",
      });

      expect(result.success).toBe(true);
    });
  });

  describe("orderListQuerySchema", () => {
    it("should apply default pagination values", () => {
      const result = listOrdersSchema.safeParse({});

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data).toEqual({
          page: 1,
          limit: 10,
        });
      }
    });

    it("should convert pagination strings into numbers", () => {
      const result = listOrdersSchema.safeParse({
        page: "2",
        limit: "20",
      });

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.page).toBe(2);
        expect(result.data.limit).toBe(20);
      }
    });

    it("should accept a valid order status", () => {
      const result = listOrdersSchema.safeParse({
        status: "PLACED",
      });

      expect(result.success).toBe(true);
    });

    it("should reject an invalid order status", () => {
      const result = listOrdersSchema.safeParse({
        status: "SHIPPED",
      });

      expect(result.success).toBe(false);
    });

    it("should reject page numbers below 1", () => {
      const result = listOrdersSchema.safeParse({
        page: "0",
      });

      expect(result.success).toBe(false);
    });

    it("should reject limits above 50", () => {
      const result = listOrdersSchema.safeParse({
        limit: "100",
      });

      expect(result.success).toBe(false);
    });

    it("should reject non-integer pagination values", () => {
      const result = listOrdersSchema.safeParse({
        page: "1.5",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("orderIdParamSchema", () => {
    it("should accept a valid UUID", () => {
      const result = orderIdParamSchema.safeParse({
        orderId: "550e8400-e29b-41d4-a716-446655440000",
      });

      expect(result.success).toBe(true);
    });

    it("should reject an invalid UUID", () => {
      const result = orderIdParamSchema.safeParse({
        orderId: "invalid-id",
      });

      expect(result.success).toBe(false);
    });
  });
});
