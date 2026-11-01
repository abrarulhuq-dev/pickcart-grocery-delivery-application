import z from "zod";


const productUnitSchema = z.enum([
  "GRAM",
  "KILOGRAM",
  "MILLILITER",
  "LITER",
  "PIECE",
  "PACK",
  "DOZEN",
]);

const productStatusSchema = z.enum([
  "DRAFT",
  "ACTIVE",
  "ARCHIVED",
]);

const productImageSchema = z.object({
  url: z.string().url("Please provide a valid image URL"),
  altText: z.string().trim().max(255).optional(),
  position: z.number().int().min(0).optional(),
});

// Admin creates a product.
export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(150),

  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid product slug"),

  sku: z
    .string()
    .trim()
    .toUpperCase()
    .min(3)
    .max(50)
    .regex(/^[A-Z0-9_-]+$/, "Invalid SKU"),

  description: z.string().trim().max(5000).optional(),
  brand: z.string().trim().max(100).optional(),

  price: z.number().positive(),
  compareAtPrice: z.number().positive().optional(),

  unitValue: z.number().positive(),
  unit: productUnitSchema,

  isOrganic: z.boolean().default(false),

  images: z.array(productImageSchema).max(10).optional(),
});

// Admin updates an existing product.
export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(180)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid product slug"),

    sku: z
      .string()
      .trim()
      .toUpperCase()
      .min(3)
      .max(50)
      .regex(/^[A-Z0-9_-]+$/, "Invalid SKU"),

    description: z.string().trim().max(5000).nullable(),
    brand: z.string().trim().max(100).nullable(),

    price: z.number().positive(),
    compareAtPrice: z.number().positive().nullable(),

    unitValue: z.number().positive(),
    unit: productUnitSchema,

    isOrganic: z.boolean(),
    status: productStatusSchema,

    images: z.array(productImageSchema).max(10),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;