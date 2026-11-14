import z from "zod";

// Validate product ID from route parameters.
export const inventoryProductIdParamsSchema = z.object({
  productId: z.string().uuid("Invalid product ID"),
});

// Validate inventory restock request.
export const restockInventorySchema = z.object({
  quantity: z
    .number()
    .int("Restock quantity must be an integer")
    .positive("Restock quantity must be greater than zero"),

  note: z.string().trim().max(500).optional(),
});

// Validate inventory adjustment request.
export const adjustInventorySchema = z.object({
  quantity: z
    .number()
    .int("Stock quantity must be an integer")
    .nonnegative("Stock quantity cannot be negative"),

  note: z.string().trim().max(500).optional(),
});

// Validate low-stock threshold update request.
export const updateLowStockThresholdSchema = z.object({
  threshold: z
    .number()
    .int("Threshold must be an integer")
    .nonnegative("Threshold cannot be negative"),
});


export type RestockInventoryRequest = z.infer<typeof restockInventorySchema>;
export type AdjustInventoryRequest = z.infer<typeof adjustInventorySchema>;