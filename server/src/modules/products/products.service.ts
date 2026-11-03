import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { CreateProductInput } from "./products.validation.js";

export class ProductServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "ProductServiceError";
  }
}

export async function createProduct(input: CreateProductInput) {
  try {
    const product = await prisma.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        sku: input.sku,
        description: input.description,
        brand: input.brand,
        price: input.price,
        compareAtPrice: input.compareAtPrice,
        unitValue: input.unitValue,
        unit: input.unit,
        isOrganic: input.isOrganic,

        // Nested write: create images together with the product.
        images: input.images?.length
          ? {
              create: input.images.map((image, index) => ({
                url: image.url,
                altText: image.altText,
                position: image.position ?? index,
              })),
            }
          : undefined,
      },
      include: {
        images: {
          orderBy: {
            position: "asc",
          },
        },
      },
    });

    return product;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ProductServiceError(
        "A product with this SKU or slug already exists.",
        500,
      );
    }

    throw error;
  }
}
