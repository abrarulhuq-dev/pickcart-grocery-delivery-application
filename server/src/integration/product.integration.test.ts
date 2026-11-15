import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("Products integration", () => {
  const adminEmail = `admin-${randomUUID()}@test.com`;
  const customerEmail = `customer-${randomUUID()}@test.com`;
  const password = "TestPassword123!";

  const productSku = `TEST-${randomUUID()}`;
  const productSlug = `test-product-${randomUUID()}`;
  const duplicateSku = `TEST-${randomUUID()}`;
  const duplicateSkuSlug1 = `test-sku-one-${randomUUID()}`;
  const duplicateSkuSlug2 = `test-sku-two-${randomUUID()}`;

  const duplicateSlug = `test-slug-${randomUUID()}`;
  const duplicateSlugSku1 = `TEST-${randomUUID()}`;
  const duplicateSlugSku2 = `TEST-${randomUUID()}`;

  const invalidProductSku = `TEST-${randomUUID()}`;

  const activeProductSku = `TEST-${randomUUID()}`;
  const activeProductSlug = `active-product-${randomUUID()}`;
  const draftSlug = `draft-${randomUUID()}`;
  const archivedSlug = `archived-${randomUUID()}`;
  const draftProductSku = `TEST-${randomUUID()}`;
  const archivedProductSku = `TEST-${randomUUID()}`;

  const testCategorySlug = `integration-category-${randomUUID()}`;

  let adminToken: string;
  let customerToken: string;
  let categoryId: string;

  beforeAll(async () => {
    await prisma.$connect();

    // Register admin user
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Admin",
        email: adminEmail,
        password,
      })
      .expect(201);

    // Register customer user
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Customer",
        email: customerEmail,
        password,
      })
      .expect(201);

    // Promote admin in the database
    await prisma.user.update({
      where: { email: adminEmail },
      data: { role: "ADMIN" },
    });

    // Log in again to receive a token containing ADMIN role
    const adminLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: adminEmail,
        password,
      })
      .expect(200);

    adminToken = adminLogin.body.data.accessToken;

    // Customer login
    const customerLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: customerEmail,
        password,
      })
      .expect(200);

    customerToken = customerLogin.body.data.accessToken;

    const category = await prisma.category.create({
      data: {
        name: "Integration Test Category",
        slug: testCategorySlug,
        image: "https://example.com/test.jpg",
        description: "Category used for product integration tests",
      },
    });

    categoryId = category.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [adminEmail, customerEmail],
        },
      },
    });

    for (const testsku of [
      productSku.toUpperCase(),
      duplicateSku.toUpperCase(),
      duplicateSlugSku1.toUpperCase(),
      duplicateSlugSku2,
      invalidProductSku,
      activeProductSku,
      draftProductSku,
      archivedProductSku,
    ]) {
      await prisma.product.deleteMany({
        where: {
          sku: testsku,
        },
      });
    }

    await prisma.category.deleteMany({
      where: {
        slug: testCategorySlug,
      },
    });

    await prisma.$disconnect();
  });

  it("creates the admin and customer test users", async () => {
    const admin = await prisma.user.findUnique({
      where: { email: adminEmail },
    });

    const customer = await prisma.user.findUnique({
      where: { email: customerEmail },
    });

    expect(admin).not.toBeNull();
    expect(admin?.role).toBe("ADMIN");

    expect(customer).not.toBeNull();
    expect(customer?.role).toBe("CUSTOMER");

    expect(adminToken).toBeTruthy();
    expect(customerToken).toBeTruthy();
  });

  it("should reject product creation without an access token", async () => {
    const response = await request(app).post("/api/products").send({});

    expect(response.status).toBe(401);
  });

  it("should reject product creation by a CUSTOMER", async () => {
    const response = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({});

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(
      "You do not have permission to perform this action",
    );
  });

  it("should allow an ADMIN to create a product with images", async () => {
    const productData = {
      name: "Organic Test Apple",
      slug: productSlug,
      sku: productSku,
      description: "Fresh organic apples for integration testing",
      brand: "PickCart",
      categoryId,
      price: 120,
      compareAtPrice: 150,
      unitValue: 1,
      unit: "KILOGRAM",
      isOrganic: true,
      images: [
        {
          url: "https://example.com/apple-1.jpg",
          altText: "Fresh organic apple",
        },
        {
          url: "https://example.com/apple-2.jpg",
          altText: "Organic apple close-up",
        },
      ],
    };

    const response = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(productData);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.name).toBe("Organic Test Apple");

    // Verify actual database persistence
    const savedProduct = await prisma.product.findUnique({
      where: { sku: productSku.toUpperCase() },
      include: {
        images: {
          orderBy: { position: "asc" },
        },
      },
    });

    expect(savedProduct).not.toBeNull();
    expect(savedProduct?.slug).toBe(productSlug);
    expect(savedProduct?.status).toBe("DRAFT");

    expect(savedProduct?.images).toHaveLength(2);
    expect(savedProduct?.images[0]?.position).toBe(0);
    expect(savedProduct?.images[1]?.position).toBe(1);
  });

  it("should reject a product with a duplicate SKU", async () => {
    const productData = {
      name: "Test Product",
      description: "Testing duplicate SKU",
      brand: "PickCart",
      categoryId,
      price: 100,
      unitValue: 1,
      unit: "PIECE",
      sku: duplicateSku,
      slug: duplicateSkuSlug1,
    };

    // Create the first product
    await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(productData)
      .expect(201);

    // Attempt to create another product with the same SKU
    const response = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...productData,
        name: "Another Test Product",
        slug: duplicateSkuSlug2,
      });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "A product with this SKU or slug already exists.",
    );
  });

  it("should reject a product with a duplicate slug", async () => {
    const productData = {
      name: "Test Product",
      description: "Testing duplicate slug",
      brand: "PickCart",
      categoryId,
      price: 100,
      unitValue: 1,
      unit: "PIECE",
      sku: duplicateSlugSku1,
      slug: duplicateSlug,
    };

    // Create the first product
    await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(productData)
      .expect(201);

    // Attempt to create another product with the same slug
    const response = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...productData,
        name: "Another Test Product",
        sku: duplicateSlugSku2,
      });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "A product with this SKU or slug already exists.",
    );
  });

  it("should reject invalid product data", async () => {
    const response = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "", // Invalid: empty name
        slug: `invalid-product-${randomUUID()}`,
        sku: invalidProductSku,
        description: "Invalid product test",
        brand: "PickCart",
        price: -100, // Invalid: price must be positive
        unitValue: 1,
        unit: "PIECE",
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid product data");

    // Confirm no product was created
    const savedProduct = await prisma.product.findUnique({
      where: { sku: invalidProductSku },
    });

    expect(savedProduct).toBeNull();
  });

  it("should reject product creation with an invalid access token", async () => {
    const response = await request(app)
      .post("/api/products")
      .set("Authorization", "Bearer invalid-token")
      .send({});

    expect(response.status).toBe(401);
  });

  it("should retrieve an active product by slug with its images", async () => {
    // Arrange: create an active product in the test database
    await prisma.product.create({
      data: {
        name: "Active Test Apple",
        slug: activeProductSlug,
        sku: activeProductSku,
        description: "An active product for integration testing",
        brand: "PickCart",
        categoryId,
        price: 120,
        unitValue: 1,
        unit: "KILOGRAM",
        isOrganic: true,
        status: "ACTIVE",
        images: {
          create: [
            {
              url: "https://example.com/apple-1.jpg",
              altText: "Apple image one",
              position: 0,
            },
            {
              url: "https://example.com/apple-2.jpg",
              altText: "Apple image two",
              position: 1,
            },
          ],
        },
      },
    });
    // Act: retrieve through the real HTTP endpoint
    const response = await request(app).get(
      `/api/products/${activeProductSlug}`,
    );

    // Assert: HTTP response
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.slug).toBe(activeProductSlug);
    expect(response.body.data.category).toEqual({
      id: categoryId,
      name: "Integration Test Category",
      slug: testCategorySlug,
    });
    expect(response.body.data.status).toBe("ACTIVE");

    // Assert: images are included and ordered
    expect(response.body.data.images).toHaveLength(2);
    expect(response.body.data.images[0].position).toBe(0);
    expect(response.body.data.images[1].position).toBe(1);
  });

  it("should not expose DRAFT or ARCHIVED products publicly", async () => {
    await prisma.product.createMany({
      data: [
        {
          name: "Draft Test Product",
          slug: draftSlug,
          sku: draftProductSku,
          description: "Draft product",
          brand: "PickCart",
          categoryId,
          price: 100,
          unitValue: 1,
          unit: "PIECE",
          status: "DRAFT",
        },
        {
          name: "Archived Test Product",
          slug: archivedSlug,
          sku: archivedProductSku,
          description: "Archived product",
          brand: "PickCart",
          categoryId,
          price: 100,
          unitValue: 1,
          unit: "PIECE",
          status: "ARCHIVED",
        },
      ],
    });

    const draftResponse = await request(app).get(`/api/products/${draftSlug}`);

    const archivedResponse = await request(app).get(
      `/api/products/${archivedSlug}`,
    );

    const missingResponse = await request(app).get(
      `/api/products/nonexistent-${randomUUID()}`,
    );

    expect(draftResponse.status).toBe(404);
    expect(archivedResponse.status).toBe(404);
    expect(missingResponse.status).toBe(404);

    expect(draftResponse.body.message).toBe("Product not found");
    expect(archivedResponse.body.message).toBe("Product not found");
    expect(missingResponse.body.message).toBe("Product not found");
  });

  it("should return paginated active products", async () => {
    const suffix = randomUUID();
    const skus = [1, 2, 3].map(
      (number) => `pagination-product-${number}-${suffix}`,
    );

    try {
      const products = await Promise.all(
        [1, 2, 3].map((number) =>
          prisma.product.create({
            data: {
              name: `Pagination Product ${number} ${suffix}`,
              slug: `pagination-product-${number}-${suffix}`,
              sku: skus[number - 1],
              description: "Integration test product",
              brand: "PickCart Test",
              categoryId,
              price: "100.00",
              unitValue: "1.000",
              unit: "PIECE",
              status: "ACTIVE",
            },
          }),
        ),
      );

      const response = await request(app)
        .get("/api/products?page=1&limit=2")
        .expect(200);

      expect(response.body.success).toBe(true);

      expect(response.body.data.products).toHaveLength(2);

      expect(response.body.data.pagination).toEqual(
        expect.objectContaining({
          page: 1,
          limit: 2,
          total: expect.any(Number),
          totalPages: expect.any(Number),
        }),
      );

      expect(response.body.data.pagination.total).toBeGreaterThanOrEqual(3);

      expect(
        response.body.data.products.every(
          (product: { status: string }) => product.status === "ACTIVE",
        ),
      ).toBe(true);

      // Verify that the second page also returns products.
      const secondPage = await request(app)
        .get("/api/products?page=2&limit=2")
        .expect(200);

      expect(secondPage.body.data.pagination.page).toBe(2);

      const firstPageIds = response.body.data.products.map(
        (product: { id: string }) => product.id,
      );

      const secondPageIds = secondPage.body.data.products.map(
        (product: { id: string }) => product.id,
      );

      expect(firstPageIds).not.toEqual(expect.arrayContaining(secondPageIds));
    } finally {
      await prisma.product.deleteMany({
        where: {
          sku: {
            in: skus,
          },
        },
      });
    }
  });

  it("should reject invalid pagination query parameters", async () => {
    const response = await request(app)
      .get("/api/products?page=0&limit=100")
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid query parameters");
  });

  it("should search active products by name or brand", async () => {
    const suffix = randomUUID().slice(0, 8);
    const searchTerm = `PickCartSearch-${suffix}`;

    const productNameSku = `SEARCH-NAME-${suffix}`;
    const productBrandSku = `SEARCH-BRAND-${suffix}`;

    try {
      const [nameProduct, brandProduct] = await Promise.all([
        prisma.product.create({
          data: {
            name: `${searchTerm} Mango`,
            slug: `search-mango-${suffix}`,
            sku: productNameSku,
            description: "Search integration test",
            brand: "Test Brand",
            categoryId,
            price: "100.00",
            unitValue: "1.000",
            unit: "PIECE",
            status: "ACTIVE",
          },
        }),

        prisma.product.create({
          data: {
            name: "Fresh Pear",
            slug: `search-pear-${suffix}`,
            sku: productBrandSku,
            description: "Search integration test",
            brand: `${searchTerm} Farms`,
            categoryId,
            price: "120.00",
            unitValue: "1.000",
            unit: "PIECE",
            status: "ACTIVE",
          },
        }),
      ]);

      const response = await request(app)
        .get(`/api/products?search=${searchTerm.toLowerCase()}`)
        .expect(200);

      expect(response.body.success).toBe(true);

      expect(response.body.data.products).toHaveLength(2);

      expect(response.body.data.pagination.total).toBe(2);

      const returnedIds = response.body.data.products.map(
        (product: { id: string }) => product.id,
      );

      expect(returnedIds).toContain(nameProduct.id);
      expect(returnedIds).toContain(brandProduct.id);
    } finally {
      await prisma.product.deleteMany({
        where: {
          sku: {
            in: [productNameSku, productBrandSku],
          },
        },
      });
    }
  });

  it("should apply multiple product filters together", async () => {
    const suffix = randomUUID().slice(0, 8);
    const brand = `FilterBrand-${suffix}`;

    const skus = [
      `FILTER-ORGANIC-${suffix}`,
      `FILTER-NONORGANIC-${suffix}`,
      `FILTER-OTHER-BRAND-${suffix}`,
    ];

    try {
      const [matchingProduct, nonOrganicProduct, otherBrandProduct] =
        await Promise.all([
          prisma.product.create({
            data: {
              name: `Organic Rice ${suffix}`,
              slug: `organic-rice-${suffix}`,
              sku: skus[0],
              description: "Filter integration test",
              brand,
              categoryId,
              price: "100.00",
              unitValue: "1.000",
              unit: "KILOGRAM",
              isOrganic: true,
              status: "ACTIVE",
            },
          }),

          prisma.product.create({
            data: {
              name: `Regular Rice ${suffix}`,
              slug: `regular-rice-${suffix}`,
              sku: skus[1],
              description: "Filter integration test",
              brand,
              categoryId,
              price: "90.00",
              unitValue: "1.000",
              unit: "KILOGRAM",
              isOrganic: false,
              status: "ACTIVE",
            },
          }),

          prisma.product.create({
            data: {
              name: `Organic Wheat ${suffix}`,
              slug: `organic-wheat-${suffix}`,
              sku: skus[2],
              description: "Filter integration test",
              brand: `OtherBrand-${suffix}`,
              categoryId,
              price: "110.00",
              unitValue: "1.000",
              unit: "KILOGRAM",
              isOrganic: true,
              status: "ACTIVE",
            },
          }),
        ]);

      const response = await request(app).get(
        `/api/products?brand=${encodeURIComponent(brand)}&isOrganic=true&unit=KILOGRAM`,
      ).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.products).toHaveLength(1);
      expect(response.body.data.pagination.total).toBe(1);

      expect(response.body.data.products[0].id).toBe(matchingProduct.id);

      const returnedIds = response.body.data.products.map(
        (product: { id: string }) => product.id,
      );

      expect(returnedIds).not.toContain(nonOrganicProduct.id);
      expect(returnedIds).not.toContain(otherBrandProduct.id);
    } finally {
      await prisma.product.deleteMany({
        where: {
          sku: {
            in: skus,
          },
        },
      });
    }
  });

  it("filters active products by price range", async () => {
    const testId = randomUUID();

    const products = [
      {
        name: "Budget Price Test",
        slug: `budget-price-${testId}`,
        sku: `BUDGET-${testId}`,
        price: "40.00",
      },
      {
        name: "Mid Range Price Test",
        slug: `mid-price-${testId}`,
        sku: `MID-${testId}`,
        price: "100.00",
      },
      {
        name: "Premium Price Test",
        slug: `premium-price-${testId}`,
        sku: `PREMIUM-${testId}`,
        price: "600.00",
      },
    ];

    try {
      await prisma.product.createMany({
        data: products.map((product) => ({
          ...product,
          description: "Price filtering integration test",
          brand: "Price Test Brand",
          unitValue: "1.000",
          unit: "PIECE",
          status: "ACTIVE",
        })),
      });

      const response = await request(app)
        .get("/api/products?minPrice=50&maxPrice=500")
        .expect(200);

      // expect(response.body.data.products).toHaveLength(1);

      expect(response.body.data.products[0]).toMatchObject({
        name: "Mid Range Price Test",
        sku: `MID-${testId}`,
      });
    } finally {
      await prisma.product.deleteMany({
        where: {
          sku: {
            in: products.map((product) => product.sku),
          },
        },
      });
    }
  });

  it("sorts active products by price and rating", async () => {
    const testId = randomUUID();
    const brand = `Sort Test ${testId}`;

    const products = [
      {
        name: "Sort Product A",
        slug: `sort-product-a-${testId}`,
        sku: `SORT-A-${testId}`,
        price: "100.00",
        averageRating: "3.0",
      },
      {
        name: "Sort Product B",
        slug: `sort-product-b-${testId}`,
        sku: `SORT-B-${testId}`,
        price: "50.00",
        averageRating: "4.5",
      },
      {
        name: "Sort Product C",
        slug: `sort-product-c-${testId}`,
        sku: `SORT-C-${testId}`,
        price: "200.00",
        averageRating: "4.0",
      },
    ];

    try {
      await prisma.product.createMany({
        data: products.map((product) => ({
          ...product,
          description: "Sorting integration test",
          brand,
          unitValue: "1.000",
          unit: "PIECE",
          status: "ACTIVE",
        })),
      });

      const brandQuery = encodeURIComponent(brand);

      // Lowest price first
      const ascendingResponse = await request(app)
        .get(`/api/products?brand=${brandQuery}&sortBy=price_asc`)
        .expect(200);

      expect(
        ascendingResponse.body.data.products.map(
          (product: { sku: string }) => product.sku,
        ),
      ).toEqual([`SORT-B-${testId}`, `SORT-A-${testId}`, `SORT-C-${testId}`]);

      // Highest price first
      const descendingResponse = await request(app)
        .get(`/api/products?brand=${brandQuery}&sortBy=price_desc`)
        .expect(200);

      expect(
        descendingResponse.body.data.products.map(
          (product: { sku: string }) => product.sku,
        ),
      ).toEqual([`SORT-C-${testId}`, `SORT-A-${testId}`, `SORT-B-${testId}`]);

      // Highest rating first
      const ratingResponse = await request(app)
        .get(`/api/products?brand=${brandQuery}&sortBy=rating`)
        .expect(200);

      expect(
        ratingResponse.body.data.products.map(
          (product: { sku: string }) => product.sku,
        ),
      ).toEqual([`SORT-B-${testId}`, `SORT-C-${testId}`, `SORT-A-${testId}`]);
    } finally {
      await prisma.product.deleteMany({
        where: {
          sku: {
            in: products.map((product) => product.sku),
          },
        },
      });
    }
  });

  it("applies sorting before pagination", async () => {
    const testId = randomUUID();
    const brand = `Sort Pagination ${testId}`;

    const products = [
      {
        name: "Pagination Product A",
        slug: `pagination-a-${testId}`,
        sku: `PAGE-A-${testId}`,
        price: "100.00",
      },
      {
        name: "Pagination Product B",
        slug: `pagination-b-${testId}`,
        sku: `PAGE-B-${testId}`,
        price: "50.00",
      },
      {
        name: "Pagination Product C",
        slug: `pagination-c-${testId}`,
        sku: `PAGE-C-${testId}`,
        price: "200.00",
      },
    ];

    try {
      await prisma.product.createMany({
        data: products.map((product) => ({
          ...product,
          description: "Sorting and pagination integration test",
          brand,
          categoryId,
          unitValue: "1.000",
          unit: "PIECE",
          status: "ACTIVE",
        })),
      });

      const response = await request(app)
        .get(
          `/api/products?brand=${encodeURIComponent(brand)}&sortBy=price_asc&page=2&limit=1`,
        )
        .expect(200);

      expect(response.body.data.products).toHaveLength(1);

      expect(response.body.data.products[0]).toMatchObject({
        sku: `PAGE-A-${testId}`,
        name: "Pagination Product A",
      });

      expect(response.body.data.pagination).toMatchObject({
        page: 2,
        limit: 1,
        total: 3,
        totalPages: 3,
      });
    } finally {
      await prisma.product.deleteMany({
        where: {
          sku: {
            in: products.map((product) => product.sku),
          },
        },
      });
    }
  });

  it("should filter active products by category", async () => {
    const suffix = randomUUID();

    const firstCategory = await prisma.category.create({
      data: {
        name: `Category One ${suffix}`,
        slug: `category-one-${suffix}`,
        image: "https://example.com/vegetables.jpg",
      },
    });

    const secondCategory = await prisma.category.create({
      data: {
        name: `Category Two ${suffix}`,
        slug: `category-two-${suffix}`,
        image: "https://example.com/vegetables.jpg",
      },
    });

    const productOneSku = `CATEGORY-ONE-${suffix}`;
    const productTwoSku = `CATEGORY-TWO-${suffix}`;

    try {
      const [productOne, productTwo] = await Promise.all([
        prisma.product.create({
          data: {
            name: `Product One ${suffix}`,
            slug: `product-one-${suffix}`,
            sku: productOneSku,
            description: "Product belonging to category one",
            brand: "PickCart Test",
            categoryId: firstCategory.id,
            price: "100.00",
            unitValue: "1.000",
            unit: "PIECE",
            status: "ACTIVE",
          },
        }),

        prisma.product.create({
          data: {
            name: `Product Two ${suffix}`,
            slug: `product-two-${suffix}`,
            sku: productTwoSku,
            description: "Product belonging to category two",
            brand: "PickCart Test",
            categoryId: secondCategory.id,
            price: "120.00",
            unitValue: "1.000",
            unit: "PIECE",
            status: "ACTIVE",
          },
        }),
      ]);

      const response = await request(app)
        .get(`/api/products?categoryId=${firstCategory.id}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.products).toHaveLength(1);
      expect(response.body.data.pagination.total).toBe(1);

      expect(response.body.data.products[0].id).toBe(productOne.id);
      expect(response.body.data.products[0].category).toEqual({
        id: firstCategory.id,
        name: firstCategory.name,
        slug: firstCategory.slug,
      });
      expect(response.body.data.products[0].id).not.toBe(productTwo.id);
    } finally {
      // Delete products before their categories
      await prisma.product.deleteMany({
        where: {
          sku: {
            in: [productOneSku, productTwoSku],
          },
        },
      });

      await prisma.category.deleteMany({
        where: {
          id: {
            in: [firstCategory.id, secondCategory.id],
          },
        },
      });
    }
  });

  it("should allow an ADMIN to update a product", async () => {
    const suffix = randomUUID();
    const sku = `UPDATE-${suffix}`;
    const slug = `update-product-${suffix}`;

    try {
      // Arrange: create a product with two images
      const product = await prisma.product.create({
        data: {
          name: "Original Test Product",
          slug,
          sku,
          description: "Original product description",
          brand: "PickCart",
          categoryId,
          price: 100,
          unitValue: 1,
          unit: "PIECE",
          images: {
            create: [
              {
                url: "https://example.com/original-1.jpg",
                altText: "Original image one",
                position: 0,
              },
              {
                url: "https://example.com/original-2.jpg",
                altText: "Original image two",
                position: 1,
              },
            ],
          },
        },
      });

      // Act: update only the product name
      const response = await request(app)
        .patch(`/api/products/${product.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Updated Test Product",
        })
        .expect(200);

      // Assert: HTTP response
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe("Product updated successfully");
      expect(response.body.data.name).toBe("Updated Test Product");

      // Verify actual database persistence
      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
        include: {
          images: {
            orderBy: { position: "asc" },
          },
        },
      });

      expect(updatedProduct).not.toBeNull();
      expect(updatedProduct?.name).toBe("Updated Test Product");

      // Unchanged fields must remain unchanged
      expect(updatedProduct?.sku).toBe(sku);
      expect(updatedProduct?.price.toString()).toBe("100");
      expect(updatedProduct?.images).toHaveLength(2);
      expect(updatedProduct?.images[0]?.url).toBe(
        "https://example.com/original-1.jpg",
      );
      expect(updatedProduct?.images[1]?.url).toBe(
        "https://example.com/original-2.jpg",
      );
    } finally {
      // Cleanup
      await prisma.product.deleteMany({
        where: { sku },
      });
    }
  });

  it("should reject product updates without an access token", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .send({ name: "Updated Product" });

    expect(response.status).toBe(401);
  });

  it("should reject product updates by a CUSTOMER", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ name: "Updated Product" });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(
      "You do not have permission to perform this action",
    );
  });

  it("should reject an invalid product ID", async () => {
    const response = await request(app)
      .patch("/api/products/invalid-id")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated Product" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid product ID");
  });

  it("should reject invalid product update data", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ price: -100 });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid product data");
  });

  it("should reject an update when no fields are provided", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid product data");
  });

  it("should return 404 when updating a nonexistent product", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated Product" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });

  it("should reject product updates without an access token", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .send({ name: "Updated Product" });

    expect(response.status).toBe(401);
  });

  it("should reject product updates by a CUSTOMER", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ name: "Updated Product" });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(
      "You do not have permission to perform this action",
    );
  });

  it("should reject an invalid product ID", async () => {
    const response = await request(app)
      .patch("/api/products/invalid-id")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated Product" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid product ID");
  });

  it("should reject invalid product update data", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ price: -100 });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid product data");
  });

  it("should reject an update when no fields are provided", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid product data");
  });

  it("should return 404 when updating a nonexistent product", async () => {
    const response = await request(app)
      .patch(`/api/products/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated Product" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });
});
