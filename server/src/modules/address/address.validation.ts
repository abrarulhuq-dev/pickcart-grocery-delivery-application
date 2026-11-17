
import z from "zod";

export const addressIdSchema = z.object({
  id: z.string().uuid("Invalid address ID"),
});

// Shared field validators without defaults.
const addressFields = {
  label: z.string().trim().min(2).max(50),
  recipientName: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{7,20}$/, "Please provide a valid phone number"),
  addressLine1: z.string().trim().min(5).max(255),
  addressLine2: z.string().trim().max(255).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(100),
  isDefault: z.boolean(),
};

export const createAddressSchema = z.object({
  ...addressFields,
  label: addressFields.label.default("Home"),
  country: addressFields.country.default("India"),
  isDefault: addressFields.isDefault.default(false),
});


export const updateAddressSchema = z
  .object(addressFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
