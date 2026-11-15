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

const productStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);

export const productParamsSchema = z.object({
  id: z.string().uuid("Invalid product ID"),
});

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

  description: z.string().trim().min(1).max(5000),
  brand: z.string().trim().min(1).max(100),

  categoryId: z.string().uuid("Please provide a valid category ID"),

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

    description: z.string().trim().min(1).max(5000),
    brand: z.string().trim().min(1).max(100),

    categoryId: z.string().uuid("Please provide a valid category ID"),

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

export const productListQuerySchema = z
  .object({
    page: z.coerce
      .number()
      .int("Page must be an integer")
      .min(1, "Page must be at least 1")
      .default(1),

    limit: z.coerce
      .number()
      .int("Limit must be an integer")
      .min(1, "Limit must be at least 1")
      .max(50, "Limit cannot exceed 50")
      .default(12),

    search: z
      .string()
      .trim()
      .max(100, "Search cannot exceed 100 characters")
      .transform((value) => value || undefined)
      .optional(),

    brand: z
      .string()
      .trim()
      .min(1, "Brand cannot be empty")
      .max(100, "Brand cannot exceed 100 characters")
      .optional(),

    categoryId: z
      .string()
      .uuid("Please provide a valid category ID")
      .optional(),

    isOrganic: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),

    unit: z
      .enum([
        "GRAM",
        "KILOGRAM",
        "MILLILITER",
        "LITER",
        "PIECE",
        "PACK",
        "DOZEN",
      ])
      .optional(),

    minPrice: z.coerce
      .number()
      .finite("Minimum price must be a valid number")
      .min(0, "Minimum price cannot be negative")
      .optional(),

    maxPrice: z.coerce
      .number()
      .finite("Maximum price must be a valid number")
      .min(0, "Maximum price cannot be negative")
      .optional(),
    sortBy: z
      .enum(["newest", "price_asc", "price_desc", "rating"])
      .default("newest"),
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Minimum price cannot exceed maximum price",
        path: ["maxPrice"],
      });
    }
  });

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
