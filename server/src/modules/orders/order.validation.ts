import z from "zod";

export const orderIdParamSchema = z.object({
  orderId: z.string().uuid("Invalid order ID"),
});

export const createOrderSchema = z.object({
  addressId: z.string().uuid("Invalid address ID"),
  paymentMethod: z.enum(["COD", "ONLINE"]),
});

export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Cancellation reason must be at least 5 characters")
    .max(500, "Cancellation reason cannot exceed 500 characters"),
});

export const listOrdersSchema = z.object({
  page: z.coerce.number().int().min(1, "Page must be at least 1").default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1, "Limit must be at least 1")
    .max(50, "Limit cannot exceed 50")
    .default(10),

  status: z
    .enum([
      "PLACED",
      "CONFIRMED",
      "PACKED",
      "ASSIGNED",
      "DELIVERED",
      "CANCELLED",
      "FAILED",
    ])
    .optional(),
});

export const updateOrderStatusSchema = z
  .object({
    status: z.enum(["CONFIRMED", "PACKED", "ASSIGNED", "DELIVERED", "FAILED"]),

    reason: z
      .string()
      .trim()
      .min(5, "Reason must be at least 5 characters")
      .max(500, "Reason cannot exceed 500 characters")
      .optional(),
  })
  .refine((data) => data.status !== "FAILED" || !!data.reason, {
    message: "A reason is required when marking an order as FAILED",
    path: ["reason"],
  });

export type OrderIdParamInput = z.infer<typeof orderIdParamSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
export type ListOrdersInput = z.infer<typeof listOrdersSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
