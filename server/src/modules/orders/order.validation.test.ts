import { describe, expect, it } from "vitest";
import {
  cancelOrderSchema,
  createOrderSchema,
  listOrdersSchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
} from "./order.validation.js";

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

  describe("cancelOrderSchema", () => {
    it("should accept a valid cancellation reason", () => {
      const result = cancelOrderSchema.safeParse({
        reason: "Ordered by mistake",
      });

      expect(result.success).toBe(true);
    });

    it("should trim whitespace from the reason", () => {
      const result = cancelOrderSchema.safeParse({
        reason: "  Ordered by mistake  ",
      });

      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.reason).toBe("Ordered by mistake");
      }
    });

    it("should reject a reason shorter than 3 characters", () => {
      const result = cancelOrderSchema.safeParse({
        reason: "No",
      });

      expect(result.success).toBe(false);
    });

    it("should reject an empty reason", () => {
      const result = cancelOrderSchema.safeParse({
        reason: "",
      });

      expect(result.success).toBe(false);
    });

    it("should reject a reason longer than 500 characters", () => {
      const result = cancelOrderSchema.safeParse({
        reason: "a".repeat(501),
      });

      expect(result.success).toBe(false);
    });

    it("should reject a missing reason", () => {
      const result = cancelOrderSchema.safeParse({});

      expect(result.success).toBe(false);
    });
  });

  describe("updateOrderStatusSchema", () => {
    it.each(["CONFIRMED", "PACKED", "ASSIGNED", "DELIVERED"] as const)(
      "should accept %s without a reason",
      (status) => {
        const result = updateOrderStatusSchema.safeParse({
          status,
        });

        expect(result.success).toBe(true);
      },
    );

    it("should accept FAILED with a valid reason", () => {
      const result = updateOrderStatusSchema.safeParse({
        status: "FAILED",
        reason: "Unable to fulfil the order",
      });

      expect(result.success).toBe(true);
    });

    it("should reject FAILED without a reason", () => {
      const result = updateOrderStatusSchema.safeParse({
        status: "FAILED",
      });

      expect(result.success).toBe(false);
    });

    it("should reject FAILED with an empty reason", () => {
      const result = updateOrderStatusSchema.safeParse({
        status: "FAILED",
        reason: "   ",
      });

      expect(result.success).toBe(false);
    });

    it("should reject a reason shorter than 5 characters", () => {
      const result = updateOrderStatusSchema.safeParse({
        status: "CONFIRMED",
        reason: "No",
      });

      expect(result.success).toBe(false);
    });

    it("should reject a reason longer than 500 characters", () => {
      const result = updateOrderStatusSchema.safeParse({
        status: "FAILED",
        reason: "a".repeat(501),
      });

      expect(result.success).toBe(false);
    });

    it.each(["PLACED", "CANCELLED", "UNKNOWN"])(
      "should reject invalid status %s",
      (status) => {
        const result = updateOrderStatusSchema.safeParse({
          status,
        });

        expect(result.success).toBe(false);
      },
    );

    it("should reject a non-string reason", () => {
      const result = updateOrderStatusSchema.safeParse({
        status: "CONFIRMED",
        reason: 123,
      });

      expect(result.success).toBe(false);
    });
  });
});
