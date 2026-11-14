import z from "zod";

// Validate product ID from route parameters.
export const cartProductParamsSchema = z.object({
  productId: z.string().uuid("Invalid product ID"),
});

// Validate adding a product to the cart.
export const addToCartSchema = z.object({
  productId: z.string().uuid("Invalid product ID"),
  quantity: z
    .number()
    .int("Quantity must be an integer")
    .positive("Quantity must be greater than zero"),
});

// Validate updating an existing cart item's quantity.
export const updateCartItemQuantitySchema = z.object({
  quantity: z
    .number()
    .int("Quantity must be an integer")
    .positive("Quantity must be greater than zero"),
});

