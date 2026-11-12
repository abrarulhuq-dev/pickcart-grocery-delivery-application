import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import {
  CreateProductInput,
  ProductListQuery,
  UpdateProductInput,
} from "./products.validation.js";

export class ProductServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "ProductServiceError";
  }
}

const orderByMap: Record<
  ProductListQuery["sortBy"],
  Prisma.ProductOrderByWithRelationInput
> = {
  newest: {
    createdAt: "desc",
  },
  price_asc: {
    price: "asc",
  },
  price_desc: {
    price: "desc",
  },
  rating: {
    averageRating: "desc",
  },
};

export async function createProduct(input: CreateProductInput) {
  // 1. Check whether the category exists.
  const category = await prisma.category.findUnique({
    where: {
      id: input.categoryId,
    },
    select: {
      id: true,
      isActive: true,
    },
  });

  // 2. Reject nonexistent categories.
  if (!category) {
    throw new ProductServiceError("Category not found", 404);
  }

  // 3. Reject archived categories.
  if (!category.isActive) {
    throw new ProductServiceError(
      "Cannot create a product in an inactive category.",
      400,
    );
  }
  try {
    const product = await prisma.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        sku: input.sku,
        description: input.description,
        brand: input.brand,
        categoryId: input.categoryId,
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
        409,
      );
    }

    throw error;
  }
}

export async function getProductbySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: "ACTIVE",
    },
    include: {
      images: {
        orderBy: {
          position: "asc",
        },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  });

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  return product;
}

export async function getProducts(query: ProductListQuery) {
  const {
    page,
    limit,
    search,
    brand,
    categoryId,
    isOrganic,
    unit,
    minPrice,
    maxPrice,
    sortBy,
  } = query;

  const skip = (page - 1) * limit;

  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",

    ...(search
      ? {
          OR: [
            {
              name: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              brand: {
                contains: search,
                mode: "insensitive",
              },
            },
          ],
        }
      : {}),

    ...(brand
      ? {
          brand: {
            contains: brand,
            mode: "insensitive",
          },
        }
      : {}),

    ...(categoryId
      ? {
          categoryId,
        }
      : {}),

    ...(isOrganic !== undefined ? { isOrganic } : {}),

    ...(unit ? { unit } : {}),

    ...(minPrice !== undefined || maxPrice !== undefined
      ? {
          price: {
            ...(minPrice !== undefined ? { gte: minPrice } : {}),
            ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
          },
        }
      : {}),
  };

  const [products, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: [orderByMap[sortBy], { id: "asc" }],
      include: {
        images: {
          orderBy: {
            position: "asc",
          },
          take: 1,
        },
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    }),

    prisma.product.count({
      where,
    }),
  ]);

  return {
    products,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  // 1. Validate the category only when categoryId is provided.
  if (input.categoryId !== undefined) {
    const category = await prisma.category.findUnique({
      where: {
        id: input.categoryId,
      },
      select: {
        id: true,
        isActive: true,
      },
    });

    if (!category) {
      throw new ProductServiceError("Category not found", 404);
    }

    if (!category.isActive) {
      throw new ProductServiceError(
        "Cannot assign a product to an inactive category.",
        400,
      );
    }
  }

  // 2. Separate images from the other product fields.
  const { images, ...productData } = input;

  try {
    const product = await prisma.product.update({
      where: {
        id,
      },
      data: {
        ...productData,

        // 3. Replace images only when the images field is provided.
        ...(images !== undefined
          ? {
              images: {
                deleteMany: {},
                ...(images.length > 0
                  ? {
                      create: images.map((image, index) => ({
                        url: image.url,
                        altText: image.altText,
                        position: image.position ?? index,
                      })),
                    }
                  : {}),
              },
            }
          : {}),
      },
      include: {
        images: {
          orderBy: {
            position: "asc",
          },
        },
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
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
        409,
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new ProductServiceError("Product not found", 404);
    }

    throw error;
  }
}
