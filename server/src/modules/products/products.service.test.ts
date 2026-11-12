import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  productCreate: vi.fn(),
  mockProductFindFirst: vi.fn(),
  mockProductFindMany: vi.fn(),
  count: vi.fn(),
  mocktransaction: vi.fn(),
  categoryFindUnique: vi.fn(),
  productUpdate: vi.fn(),
}));

// mock prisma client to avoid making actual database calls during tests
vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    $transaction: mocks.mocktransaction,

    category: {
      findUnique: mocks.categoryFindUnique,
    },

    product: {
      create: mocks.productCreate,
      findFirst: mocks.mockProductFindFirst,
      findMany: mocks.mockProductFindMany,
      count: mocks.count,
      update: mocks.productUpdate,
    },
  },
}));

import type {
  CreateProductInput,
  ProductListQuery,
  UpdateProductInput,
} from "./products.validation.js";
import {
  createProduct,
  getProductbySlug,
  getProducts,
  updateProduct,
} from "./products.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";

describe("Product Service", () => {
  const categoryId = "550e8400-e29b-41d4-a716-446655440000";

  beforeEach(() => {
    vi.clearAllMocks();

    mocks.mocktransaction.mockImplementation(async (operations) =>
      Promise.all(operations),
    );

    mocks.categoryFindUnique.mockResolvedValue({
      id: "550e8400-e29b-41d4-a716-446655440000",
      isActive: true,
    });

    mocks.productUpdate.mockReset();
  });

  describe("createProduct", () => {
    it("should create a product with its images  successfully", async () => {
      const input = {
        name: "Organic Rice",
        slug: "organic-rice",
        sku: "RICE-001",
        description: "Premium organic rice",
        brand: "Farm Fresh",
        categoryId,
        price: 120,
        compareAtPrice: 150,
        unitValue: 1,
        unit: "KILOGRAM",
        isOrganic: true,
        images: [
          {
            url: "https://example.com/rice-1.jpg",
            altText: "Rice packet",
          },
          {
            url: "https://example.com/rice-2.jpg",
            altText: "Rice grains",
            position: 5,
          },
        ],
      } satisfies CreateProductInput;

      const createdProduct = {
        id: "product-123",
        ...input,

        status: "DRAFT",
        images: input.images,
      };

      mocks.productCreate.mockResolvedValue(createdProduct);

      const result = await createProduct(input);

      expect(result).toEqual(createdProduct);

      expect(mocks.productCreate).toHaveBeenCalledWith({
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
          images: {
            create: [
              {
                url: "https://example.com/rice-1.jpg",
                altText: "Rice packet",
                position: 0,
              },
              {
                url: "https://example.com/rice-2.jpg",
                altText: "Rice grains",
                position: 5,
              },
            ],
          },
        },
        include: {
          images: {
            orderBy: {
              position: "asc",
            },
          },
        },
      });

      expect(mocks.productCreate).toHaveBeenCalledTimes(1);
    });

    it("creates a product without images", async () => {
      const input = {
        name: "Fresh Milk",
        slug: "fresh-milk",
        sku: "MILK-001",
        description: "Fresh cow milk",
        brand: "Farm Fresh",
        categoryId,
        price: 60,
        unitValue: 1,
        unit: "LITER",
        isOrganic: false,
      } satisfies CreateProductInput;

      const createdProduct = {
        id: "product-456",
        ...input,
        status: "DRAFT",
        images: [],
      };

      mocks.productCreate.mockResolvedValue(createdProduct);

      const result = await createProduct(input);

      expect(result).toEqual(createdProduct);

      expect(mocks.productCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: "Fresh Milk",
            images: undefined,
          }),
        }),
      );
    });

    it("throws a 409 AppError when SKU or slug already exists", async () => {
      const prismaError = new Prisma.PrismaClientKnownRequestError(
        "Unique constraint failed",
        {
          code: "P2002",
          clientVersion: "test",
          meta: {
            target: ["sku"],
          },
        },
      );

      mocks.productCreate.mockRejectedValue(prismaError);

      const input = {
        name: "Organic Rice",
        slug: "organic-rice",
        sku: "RICE-001",
        description: "Premium organic rice",
        brand: "Farm Fresh",
        categoryId,
        price: 120,
        unitValue: 1,
        unit: "KILOGRAM",
        isOrganic: true,
      } satisfies CreateProductInput;

      await expect(createProduct(input)).rejects.toMatchObject({
        message: "A product with this SKU or slug already exists.",
        statusCode: 409,
      });

      expect(mocks.productCreate).toHaveBeenCalledTimes(1);
    });

    it("rethrows unexpected database errors", async () => {
      const databaseError = new Error("Database connection failed");

      mocks.productCreate.mockRejectedValue(databaseError);

      const input = {
        name: "Organic Rice",
        slug: "organic-rice",
        sku: "RICE-001",
        description: "Premium organic rice",
        brand: "Farm Fresh",
        categoryId,
        price: 120,
        unitValue: 1,
        unit: "KILOGRAM",
        isOrganic: true,
      } satisfies CreateProductInput;

      await expect(createProduct(input)).rejects.toBe(databaseError);
    });

    it("should throw 404 when category does not exist", async () => {
      mocks.categoryFindUnique.mockResolvedValue(null);

      const input = {
        name: "Organic Rice",
        slug: "organic-rice",
        sku: "RICE-001",
        description: "Premium organic rice",
        brand: "Farm Fresh",
        categoryId,
        price: 120,
        unitValue: 1,
        unit: "KILOGRAM",
        isOrganic: true,
      } satisfies CreateProductInput;

      await expect(createProduct(input)).rejects.toMatchObject({
        message: "Category not found",
        statusCode: 404,
      });

      expect(mocks.productCreate).not.toHaveBeenCalled();
    });

    it("should throw 400 when category is inactive", async () => {
      mocks.categoryFindUnique.mockResolvedValue({
        id: categoryId,
        isActive: false,
      });

      const input = {
        name: "Organic Rice",
        slug: "organic-rice",
        sku: "RICE-001",
        description: "Premium organic rice",
        brand: "Farm Fresh",
        categoryId,
        price: 120,
        unitValue: 1,
        unit: "KILOGRAM",
        isOrganic: true,
      } satisfies CreateProductInput;

      await expect(createProduct(input)).rejects.toMatchObject({
        message: "Cannot create a product in an inactive category.",
        statusCode: 400,
      });

      expect(mocks.productCreate).not.toHaveBeenCalled();
    });

    it("should check the category before creating a product", async () => {
      mocks.productCreate.mockResolvedValue({
        id: "product-789",
        name: "Organic Rice",
        categoryId,
      });

      const input = {
        name: "Organic Rice",
        slug: "organic-rice",
        sku: "RICE-001",
        description: "Premium organic rice",
        brand: "Farm Fresh",
        categoryId,
        price: 120,
        unitValue: 1,
        unit: "KILOGRAM",
        isOrganic: true,
      } satisfies CreateProductInput;

      await createProduct(input);

      expect(mocks.categoryFindUnique).toHaveBeenCalledWith({
        where: { id: categoryId },
        select: {
          id: true,
          isActive: true,
        },
      });

      expect(mocks.productCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            categoryId,
          }),
        }),
      );
    });
  });

  describe("updateProduct", () => {
    it("should update a product successfully without changing its images or category", async () => {
      const productId = "product-123";

      const input = {
        name: "Updated Organic Rice",
      } satisfies UpdateProductInput;

      const updatedProduct = {
        id: productId,
        name: input.name,
        categoryId,
        images: [],
        category: {
          id: categoryId,
          name: "Grains",
          slug: "grains",
        },
      };

      mocks.productUpdate.mockResolvedValue(updatedProduct);

      const result = await updateProduct(productId, input);

      // Check the returned product.
      expect(result).toEqual(updatedProduct);

      // Check that Prisma receives only the supplied field.
      expect(mocks.productUpdate).toHaveBeenCalledWith({
        where: {
          id: productId,
        },
        data: {
          name: input.name,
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

      // No category change was requested.
      expect(mocks.categoryFindUnique).not.toHaveBeenCalled();

      expect(mocks.productUpdate).toHaveBeenCalledTimes(1);
    });

    it("should throw 404 when the new category does not exist", async () => {
      mocks.categoryFindUnique.mockResolvedValue(null);

      const input = {
        categoryId,
      } satisfies UpdateProductInput;

      await expect(updateProduct("product-123", input)).rejects.toMatchObject({
        message: "Category not found",
        statusCode: 404,
      });

      expect(mocks.productUpdate).not.toHaveBeenCalled();
    });

    it("should throw 400 when the new category is inactive", async () => {
      mocks.categoryFindUnique.mockResolvedValue({
        id: categoryId,
        isActive: false,
      });

      const input = {
        categoryId,
      } satisfies UpdateProductInput;

      await expect(updateProduct("product-123", input)).rejects.toMatchObject({
        message: "Cannot assign a product to an inactive category.",
        statusCode: 400,
      });

      expect(mocks.productUpdate).not.toHaveBeenCalled();
    });

    it("should update the product when the new category is active", async () => {
      mocks.categoryFindUnique.mockResolvedValue({
        id: categoryId,
        isActive: true,
      });

      const input = {
        categoryId,
      } satisfies UpdateProductInput;

      const updatedProduct = {
        id: "product-123",
        categoryId,
        images: [],
      };

      mocks.productUpdate.mockResolvedValue(updatedProduct);

      const result = await updateProduct("product-123", input);

      expect(result).toEqual(updatedProduct);

      expect(mocks.categoryFindUnique).toHaveBeenCalledWith({
        where: { id: categoryId },
        select: {
          id: true,
          isActive: true,
        },
      });

      expect(mocks.productUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "product-123" },
          data: { categoryId },
        }),
      );
    });

    it("should replace existing images when new images are provided", async () => {
      const productId = "product-123";

      const input = {
        images: [
          {
            url: "https://example.com/new-rice.jpg",
            altText: "New rice packet",
          },
          {
            url: "https://example.com/new-rice-grains.jpg",
            altText: "New rice grains",
            position: 5,
          },
        ],
      } satisfies UpdateProductInput;

      const updatedProduct = {
        id: productId,
        images: input.images,
      };

      mocks.productUpdate.mockResolvedValue(updatedProduct);

      const result = await updateProduct(productId, input);

      expect(result).toEqual(updatedProduct);

      expect(mocks.productUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: productId },
          data: {
            images: {
              deleteMany: {},
              create: [
                {
                  url: "https://example.com/new-rice.jpg",
                  altText: "New rice packet",
                  position: 0,
                },
                {
                  url: "https://example.com/new-rice-grains.jpg",
                  altText: "New rice grains",
                  position: 5,
                },
              ],
            },
          },
        }),
      );
    });
    it("should remove all existing images when an empty array is provided", async () => {
      const productId = "product-123";

      const input = {
        images: [],
      } satisfies UpdateProductInput;

      const updatedProduct = {
        id: productId,
        images: [],
      };

      mocks.productUpdate.mockResolvedValue(updatedProduct);

      const result = await updateProduct(productId, input);

      expect(result).toEqual(updatedProduct);

      expect(mocks.productUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: productId },
          data: {
            images: {
              deleteMany: {},
            },
          },
        }),
      );
    });

    it("should throw 409 when SKU or slug already exists", async () => {
  const prismaError = new Prisma.PrismaClientKnownRequestError(
    "Unique constraint failed",
    {
      code: "P2002",
      clientVersion: "test",
      meta: {
        target: ["sku"],
      },
    },
  );

  mocks.productUpdate.mockRejectedValue(prismaError);

  const input = {
    sku: "RICE-002",
  } satisfies UpdateProductInput;

  await expect(
    updateProduct("product-123", input),
  ).rejects.toMatchObject({
    message: "A product with this SKU or slug already exists.",
    statusCode: 409,
  });

  expect(mocks.productUpdate).toHaveBeenCalledTimes(1);
});

it("should throw 404 when the product does not exist", async () => {
  const prismaError = new Prisma.PrismaClientKnownRequestError(
    "Record not found",
    {
      code: "P2025",
      clientVersion: "test",
    },
  );

  mocks.productUpdate.mockRejectedValue(prismaError);

  const input = {
    name: "Updated Rice",
  } satisfies UpdateProductInput;

  await expect(
    updateProduct("nonexistent-product", input),
  ).rejects.toMatchObject({
    message: "Product not found",
    statusCode: 404,
  });
});

it("should rethrow unexpected database errors", async () => {
  const databaseError = new Error("Database connection failed");

  mocks.productUpdate.mockRejectedValue(databaseError);

  const input = {
    name: "Updated Rice",
  } satisfies UpdateProductInput;

  await expect(
    updateProduct("product-123", input),
  ).rejects.toBe(databaseError);
});
  });

  describe("getProductBySlug", () => {
    it("should return an active product with ordered images", async () => {
      const mockProduct = {
        id: "product-123",
        name: "Organic Apple",
        slug: "organic-apple",
        status: "ACTIVE",
        images: [
          { url: "image-1.jpg", position: 0 },
          { url: "image-2.jpg", position: 1 },
        ],
      };

      mocks.mockProductFindFirst.mockResolvedValue(mockProduct);

      const result = await getProductbySlug("organic-apple");

      expect(mocks.mockProductFindFirst).toHaveBeenCalledWith({
        where: {
          slug: "organic-apple",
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

      expect(result).toEqual(mockProduct);
    });

    it("should throw 404 when product is not found", async () => {
      mocks.mockProductFindFirst.mockResolvedValue(null);

      await expect(getProductbySlug("unknown-product")).rejects.toMatchObject({
        message: "Product not found",
        statusCode: 404,
      });
    });
  });

  describe("getProducts", () => {
    it("should return paginated active products", async () => {
      const mockProducts = [
        {
          id: "product-1",
          name: "Apple",
          status: "ACTIVE",
          images: [],
        },
      ];

      mocks.mockProductFindMany.mockResolvedValue(mockProducts);
      mocks.count.mockResolvedValue(25);

      const query = {
        page: 2,
        limit: 10,
        sortBy: "newest",
      } satisfies ProductListQuery;

      const result = await getProducts(query);

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith({
        where: { status: "ACTIVE" },
        skip: 10,
        take: 10,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],

        include: {
          images: {
            orderBy: { position: "asc" },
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
      });

      expect(mocks.count).toHaveBeenCalledWith({
        where: { status: "ACTIVE" },
      });

      expect(result).toEqual({
        products: mockProducts,
        pagination: {
          total: 25,
          page: 2,
          limit: 10,
          totalPages: 3,
        },
      });
    });

    it("should return zero total pages when no products exist", async () => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      const result = await getProducts({
        page: 1,
        limit: 12,
        sortBy: "newest",
      });

      expect(result.pagination.totalPages).toBe(0);
      expect(result.products).toEqual([]);
    });
    it("should search products by name or brand", async () => {
      const mockProducts = [
        {
          id: "product-1",
          name: "Apple",
          status: "ACTIVE",
          images: [],
        },
      ];

      mocks.mockProductFindMany.mockResolvedValue(mockProducts);
      mocks.count.mockResolvedValue(1);

      const result = await getProducts({
        page: 1,
        limit: 12,
        search: "apple",
        sortBy: "newest",
      });

      const expectedWhere = {
        status: "ACTIVE",
        OR: [
          {
            name: {
              contains: "apple",
              mode: "insensitive",
            },
          },
          {
            brand: {
              contains: "apple",
              mode: "insensitive",
            },
          },
        ],
      };

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expectedWhere,
        }),
      );

      expect(mocks.count).toHaveBeenCalledWith({
        where: expectedWhere,
      });

      expect(result.products).toEqual(mockProducts);
      expect(result.pagination.total).toBe(1);
    });

    it("should filter products by brand", async () => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts({
        page: 1,
        limit: 12,
        brand: "Fresh Farm",
        sortBy: "newest",
      });

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: "ACTIVE",
            brand: {
              contains: "Fresh Farm",
              mode: "insensitive",
            },
          },
        }),
      );
    });

    it("should filter organic products", async () => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts({
        page: 1,
        limit: 12,
        isOrganic: true,
        sortBy: "newest",
      });

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: "ACTIVE",
            isOrganic: true,
          },
        }),
      );
    });

    it("should filter non-organic products", async () => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts({
        page: 1,
        limit: 12,
        isOrganic: false,
        sortBy: "newest",
      });

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: "ACTIVE",
            isOrganic: false,
          },
        }),
      );
    });

    it("should filter products by unit", async () => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts({
        page: 1,
        limit: 12,
        unit: "KILOGRAM",
        sortBy: "newest",
      });

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: "ACTIVE",
            unit: "KILOGRAM",
          },
        }),
      );
    });

    it("filters products by minimum price", async () => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts({
        page: 1,
        limit: 12,
        minPrice: 50,
        sortBy: "newest",
      });

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: "ACTIVE",
            price: { gte: 50 },
          },
        }),
      );
    });

    it("filters products by maximum price", async () => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts({
        page: 1,
        limit: 12,
        maxPrice: 500,
        sortBy: "newest",
      });

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: "ACTIVE",
            price: { lte: 500 },
          },
        }),
      );
    });

    it("filters products by minimum and maximum price", async () => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts({
        page: 1,
        limit: 12,
        minPrice: 50,
        maxPrice: 500,
        sortBy: "newest",
      });

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: "ACTIVE",
            price: {
              gte: 50,
              lte: 500,
            },
          },
        }),
      );
    });

    it.each([
      ["newest", { createdAt: "desc" }],
      ["price_asc", { price: "asc" }],
      ["price_desc", { price: "desc" }],
      ["rating", { averageRating: "desc" }],
    ] as const)("sorts products using %s", async (sortBy, expectedOrderBy) => {
      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts({
        page: 1,
        limit: 12,
        sortBy,
      });

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [expectedOrderBy, { id: "asc" }],
        }),
      );
    });

    it("should filter products by categoryId", async () => {
      const categoryId = "550e8400-e29b-41d4-a716-446655440000";

      const query = {
        page: 1,
        limit: 20,
        categoryId,
        sortBy: "newest",
      } satisfies ProductListQuery;

      mocks.mockProductFindMany.mockResolvedValue([]);
      mocks.count.mockResolvedValue(0);

      await getProducts(query);

      expect(mocks.mockProductFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: "ACTIVE",
            categoryId,
          }),
        }),
      );

      expect(mocks.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          status: "ACTIVE",
          categoryId,
        }),
      });
    });
  });
});
