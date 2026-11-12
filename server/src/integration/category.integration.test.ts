
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("Categories integration", () => {
  const adminEmail = `admin-${randomUUID()}@test.com`;
  const customerEmail = `customer-${randomUUID()}@test.com`;
  const password = "TestPassword123!";

  const activeSlug = `active-category-${randomUUID()}`;
  const inactiveSlug = `inactive-category-${randomUUID()}`;
  const createSlug = `created-category-${randomUUID()}`;
  const duplicateSlug = `duplicate-category-${randomUUID()}`;
  const updateSlug = `update-category-${randomUUID()}`;
  const archiveSlug = `archive-category-${randomUUID()}`;

  const categorySlugs = [
    activeSlug,
    inactiveSlug,
    createSlug,
    duplicateSlug,
    updateSlug,
    archiveSlug,
  ];

  let adminToken: string;
  let customerToken: string;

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

    // Log in again to receive an ADMIN token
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
  });

  afterAll(async () => {
    // No products are created in this test suite,
    // so these categories have no dependent product records.
    await prisma.category.deleteMany({
      where: {
        slug: {
          in: categorySlugs,
        },
      },
    });

    await prisma.user.deleteMany({
      where: {
        email: {
          in: [adminEmail, customerEmail],
        },
      },
    });

    await prisma.$disconnect();
  });

  it("should create the admin and customer test users", async () => {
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

  it("should allow public users to retrieve active categories only", async () => {
    await prisma.category.createMany({
      data: [
        {
          name: "Active Test Category",
          slug: activeSlug,
          description: "An active category",
          image: "https://example.com/active.jpg",
          isActive: true,
        },
        {
          name: "Inactive Test Category",
          slug: inactiveSlug,
          description: "An inactive category",
          image: "https://example.com/inactive.jpg",
          isActive: false,
        },
      ],
    });

    const response = await request(app)
      .get("/api/categories")
      .expect(200);

    expect(response.body.success).toBe(true);


    const returnedSlugs = response.body.data.categories.map(
      (category: { slug: string }) => category.slug,
    );


    expect(returnedSlugs).toContain(activeSlug);
    expect(returnedSlugs).not.toContain(inactiveSlug);
  });

  it("should reject category creation without an access token", async () => {
    const response = await request(app)
      .post("/api/categories")
      .send({});

    expect(response.status).toBe(401);
  });

  it("should reject category creation by a CUSTOMER", async () => {
    const response = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({});

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(
      "You do not have permission to perform this action",
    );
  });

  it("should allow an ADMIN to create a category", async () => {
    const categoryData = {
      name: "Created Test Category",
      slug: createSlug,
      description: "A category created during integration testing",
      image: "https://example.com/created.jpg",
    };

    const response = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(categoryData);


    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.category.name).toBe(categoryData.name);
    expect(response.body.data.category.slug).toBe(createSlug);

    // Verify actual database persistence
    const savedCategory = await prisma.category.findUnique({
      where: { slug: createSlug },
    });

    expect(savedCategory).not.toBeNull();
    expect(savedCategory?.name).toBe(categoryData.name);
    expect(savedCategory?.isActive).toBe(true);
  });

  it("should reject a category with a duplicate slug", async () => {
    await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "First Duplicate Category",
        slug: duplicateSlug,
        description: "First category",
        image: "https://example.com/first.jpg",
      })
      .expect(201);

    const response = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Second Duplicate Category",
        slug: duplicateSlug,
        description: "Second category",
        image: "https://example.com/second.jpg",
      });

    expect(response.status).toBe(409);
  });

  it("should allow an ADMIN to update a category", async () => {
    const category = await prisma.category.create({
      data: {
        name: "Original Test Category",
        slug: updateSlug,
        description: "Original description",
        image: "https://example.com/original.jpg",
      },
    });

    const response = await request(app)
      .patch(`/api/categories/${category.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        description: "Updated integration test description",
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    const updatedCategory = await prisma.category.findUnique({
      where: { id: category.id },
    });

    expect(updatedCategory?.description).toBe(
      "Updated integration test description",
    );
  });

  it("should reject category updates by a CUSTOMER", async () => {
    const response = await request(app)
      .patch(`/api/categories/${randomUUID()}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        description: "Unauthorized update",
      });

    expect(response.status).toBe(403);
  });

  it("should return 404 when updating a nonexistent category", async () => {
    const response = await request(app)
      .patch(`/api/categories/${randomUUID()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        description: "Updated description",
      });

    expect(response.status).toBe(404);
  });

  it("should archive a category and exclude it from the public listing", async () => {
    const category = await prisma.category.create({
      data: {
        name: "Archive Test Category",
        slug: archiveSlug,
        description: "Category to archive",
        image: "https://example.com/archive.jpg",
      },
    });

    const archiveResponse = await request(app)
      .patch(`/api/categories/${category.id}/archive`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(archiveResponse.body.success).toBe(true);

    const savedCategory = await prisma.category.findUnique({
      where: { id: category.id },
    });

    expect(savedCategory?.isActive).toBe(false);

    const listResponse = await request(app)
      .get("/api/categories")
      .expect(200);


    const returnedSlugs = listResponse.body.data.categories.map(
      (item: { slug: string }) => item.slug,
    );

    expect(returnedSlugs).not.toContain(archiveSlug);
  });

  it("should return 404 when archiving a nonexistent category", async () => {
    const response = await request(app)
      .patch(`/api/categories/${randomUUID()}/archive`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
  });
});
