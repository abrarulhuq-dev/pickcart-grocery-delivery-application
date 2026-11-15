import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("Inventory integration", () => {
  const adminEmail = `admin-${randomUUID()}@test.com`;
  const customerEmail = `customer-${randomUUID()}@test.com`;
  const password = "TestPassword123!";

  const productSku = `INV-${randomUUID()}`;
  const productSlug = `inventory-test-${randomUUID()}`;

  let adminToken: string;
  let customerToken: string;
  let productId: string;
  let inventoryId: string;

  beforeAll(async () => {
    await prisma.$connect();

    // Register admin.
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Inventory Test Admin",
        email: adminEmail,
        password,
      })
      .expect(201);

    // Register customer.
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Inventory Test Customer",
        email: customerEmail,
        password,
      })
      .expect(201);

    // Promote the admin in the database.
    await prisma.user.update({
      where: { email: adminEmail },
      data: { role: "ADMIN" },
    });

    // Login again to receive an ADMIN token.
    const adminLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: adminEmail,
        password,
      })
      .expect(200);

    adminToken = adminLogin.body.data.accessToken;

    // Login customer.
    const customerLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: customerEmail,
        password,
      })
      .expect(200);

    customerToken = customerLogin.body.data.accessToken;

    // Create a test product directly in the database.
    const product = await prisma.product.create({
      data: {
        name: "Inventory Integration Product",
        slug: productSlug,
        sku: productSku,
        description: "Product for inventory integration testing",
        brand: "PickCart Test",
        price: "120.00",
        unitValue: "1.000",
        unit: "PIECE",
        status: "ACTIVE",
      },
    });

    productId = product.id;

    // Create its inventory record.
    const inventory = await prisma.inventory.create({
      data: {
        productId,
        quantity: 20,
        reservedQuantity: 4,
        lowStockThreshold: 5,
      },
    });

    inventoryId = inventory.id;
  });

  afterAll(async () => {
    // Delete dependent records first.
    if (inventoryId) {
      await prisma.inventoryMovement.deleteMany({
        where: { inventoryId },
      });

      await prisma.inventory.deleteMany({
        where: { id: inventoryId },
      });
    }

    if (productId) {
      await prisma.product.deleteMany({
        where: { id: productId },
      });
    }

    await prisma.user.deleteMany({
      where: {
        email: {
          in: [adminEmail, customerEmail],
        },
      },
    });

    await prisma.$disconnect();
  });

  it("should reject inventory access without an access token", async () => {
    const response = await request(app)
      .get(`/api/inventory/${productId}`)
      .expect(401);

    expect(response.body.success).toBe(false);
  });

  it("should reject inventory access by a CUSTOMER", async () => {
    const response = await request(app)
      .get(`/api/inventory/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(403);

    expect(response.body.message).toBe(
      "You do not have permission to perform this action",
    );
  });

  it("should allow an ADMIN to retrieve inventory", async () => {
    const response = await request(app)
      .get(`/api/inventory/${productId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.body.success).toBe(true);

    expect(response.body.data.inventory).toMatchObject({
      productId,
      quantity: 20,
      reservedQuantity: 4,
      lowStockThreshold: 5,
      availableQuantity: 16,
      stockStatus: "IN_STOCK",
    });

    // Verify the actual database record.
    const savedInventory = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(savedInventory).not.toBeNull();
    expect(savedInventory?.quantity).toBe(20);
    expect(savedInventory?.reservedQuantity).toBe(4);
  });

  it("should restock inventory and persist the movement", async () => {
    const response = await request(app)
      .post(`/api/inventory/${productId}/restock`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quantity: 10,
        note: "Integration test restock",
      })
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data.inventory).toMatchObject({
      productId,
      quantity: 30,
      reservedQuantity: 4,
      availableQuantity: 26,
      stockStatus: "IN_STOCK",
    });

    // Verify the inventory was actually updated in PostgreSQL.
    const savedInventory = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(savedInventory?.quantity).toBe(30);

    // Verify the movement was actually persisted.
    const movement = await prisma.inventoryMovement.findFirst({
      where: {
        inventoryId,
        type: "RESTOCK",
      },
    });

    expect(movement).toMatchObject({
      inventoryId,
      type: "RESTOCK",
      quantityChange: 10,
      reservedChange: 0,
      note: "Integration test restock",
    });
  });

  it("should reject restocking without an access token", async () => {
    const response = await request(app)
      .post(`/api/inventory/${productId}/restock`)
      .send({
        quantity: 5,
        note: "Unauthorized restock",
      })
      .expect(401);

    expect(response.body.success).toBe(false);
  });

  it("should reject restocking by a CUSTOMER", async () => {
    const response = await request(app)
      .post(`/api/inventory/${productId}/restock`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        quantity: 5,
        note: "Customer restock",
      })
      .expect(403);

    expect(response.body.message).toBe(
      "You do not have permission to perform this action",
    );
  });

  it("should reject invalid restock quantity", async () => {
    const response = await request(app)
      .post(`/api/inventory/${productId}/restock`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quantity: -5,
        note: "Invalid restock",
      })
      .expect(400);

    expect(response.body.success).toBe(false);

    const inventory = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(inventory?.quantity).toBe(30);
  });

  it("should adjust inventory and persist the movement", async () => {
    const response = await request(app)
      .patch(`/api/inventory/${productId}/adjust`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quantity: 18,
        note: "Integration test adjustment",
      })
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data.inventory).toMatchObject({
      productId,
      quantity: 18,
      reservedQuantity: 4,
      availableQuantity: 14,
      stockStatus: "IN_STOCK",
    });

    const savedInventory = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(savedInventory?.quantity).toBe(18);

    const movement = await prisma.inventoryMovement.findFirst({
      where: {
        inventoryId,
        type: "ADJUSTMENT",
      },
    });

    expect(movement).toMatchObject({
      inventoryId,
      type: "ADJUSTMENT",
      quantityChange: -12,
      reservedChange: 0,
      note: "Integration test adjustment",
    });
  });
  it("should reject adjusting stock below reserved quantity", async () => {
    const response = await request(app)
      .patch(`/api/inventory/${productId}/adjust`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quantity: 3,
        note: "Invalid adjustment",
      })
      .expect(409);

    expect(response.body.success).toBe(false);

    const inventory = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(inventory?.quantity).toBe(18);
  });
  it("should reject negative adjustment quantity", async () => {
    const response = await request(app)
      .patch(`/api/inventory/${productId}/adjust`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quantity: -10,
      })
      .expect(400);

    expect(response.body.success).toBe(false);

    const inventory = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(inventory?.quantity).toBe(18);
  });
  it("should update the low-stock threshold", async () => {
    const response = await request(app)
      .patch(`/api/inventory/${productId}/threshold`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        threshold: 8,
      })
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data.inventory).toMatchObject({
      productId,
      quantity: 18,
      reservedQuantity: 4,
      lowStockThreshold: 8,
      availableQuantity: 14,
    });

    const inventory = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(inventory?.lowStockThreshold).toBe(8);
  });
  it("should reject a negative low-stock threshold", async () => {
    const response = await request(app)
      .patch(`/api/inventory/${productId}/threshold`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        threshold: -5,
      })
      .expect(400);

    expect(response.body.success).toBe(false);

    const inventory = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(inventory?.lowStockThreshold).toBe(8);
  });
  it("should return 404 when inventory does not exist", async () => {
    const nonexistentProductId = randomUUID();

    const response = await request(app)
      .get(`/api/inventory/${nonexistentProductId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(404);

    expect(response.body.success).toBe(false);
  });
});
