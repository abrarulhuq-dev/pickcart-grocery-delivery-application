import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("Cart integration", () => {
  const customerEmail = `cart-customer-${randomUUID()}@test.com`;
  const anotherCustomerEmail = `cart-customer-${randomUUID()}@test.com`;
  const password = "TestPassword123!";

  const productSku = `CART-${randomUUID()}`;
  const productSlug = `cart-test-${randomUUID()}`;

  let customerToken: string;
  let anotherCustomerToken: string;

  let customerId: string;
  let anotherCustomerId: string;

  let productId: string;

  beforeAll(async () => {
    await prisma.$connect();

    // Register first customer.
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Cart Test Customer",
        email: customerEmail,
        password,
      })
      .expect(201);

    // Register second customer.
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Another Cart Customer",
        email: anotherCustomerEmail,
        password,
      })
      .expect(201);

    // Login first customer.
    const customerLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: customerEmail,
        password,
      })
      .expect(200);

    customerToken = customerLogin.body.data.accessToken;

    // Login second customer.
    const anotherCustomerLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: anotherCustomerEmail,
        password,
      })
      .expect(200);

    anotherCustomerToken = anotherCustomerLogin.body.data.accessToken;

    // Retrieve customer IDs.
    const customer = await prisma.user.findUniqueOrThrow({
      where: { email: customerEmail },
      select: { id: true },
    });

    const anotherCustomer = await prisma.user.findUniqueOrThrow({
      where: { email: anotherCustomerEmail },
      select: { id: true },
    });

    customerId = customer.id;
    anotherCustomerId = anotherCustomer.id;

    // Create a test product.
    const product = await prisma.product.create({
      data: {
        name: "Cart Integration Product",
        slug: productSlug,
        sku: productSku,
        description: "Product for cart integration testing",
        brand: "PickCart Test",
        price: "120.00",
        unitValue: "1.000",
        unit: "PIECE",
        status: "ACTIVE",
      },
    });

    productId = product.id;

    // Create inventory for the product.
    await prisma.inventory.create({
      data: {
        productId,
        quantity: 20,
        reservedQuantity: 4,
        lowStockThreshold: 5,
      },
    });
  });

  beforeEach(async () => {
    // Keep each test independent.
    await prisma.cartItem.deleteMany({
      where: {
        cart: {
          userId: {
            in: [customerId, anotherCustomerId],
          },
        },
      },
    });

    await prisma.cart.deleteMany({
      where: {
        userId: {
          in: [customerId, anotherCustomerId],
        },
      },
    });
  });

  afterAll(async () => {
    // Delete dependent records first.
    await prisma.cartItem.deleteMany({
      where: {
        cart: {
          userId: {
            in: [customerId, anotherCustomerId],
          },
        },
      },
    });

    await prisma.cart.deleteMany({
      where: {
        userId: {
          in: [customerId, anotherCustomerId],
        },
      },
    });

    if (productId) {
      await prisma.inventory.deleteMany({
        where: { productId },
      });

      await prisma.product.deleteMany({
        where: { id: productId },
      });
    }

    await prisma.user.deleteMany({
      where: {
        email: {
          in: [customerEmail, anotherCustomerEmail],
        },
      },
    });

    await prisma.$disconnect();
  });

  it("should reject cart access without an access token", async () => {
    const response = await request(app).get("/api/cart").expect(401);

    expect(response.body.success).toBe(false);
  });

  it("should return an empty cart for a customer", async () => {
    const response = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.cart.items).toEqual([]);
  });

  it("should reject invalid product IDs when adding to cart", async () => {
    const response = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId: "invalid-product-id",
        quantity: 2,
      })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should add a product to the cart and persist it in the database", async () => {
    const response = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 2,
      })
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data.cart.items).toHaveLength(1);
    expect(response.body.data.cart.items[0]).toMatchObject({
      productId,
      quantity: 2,
    });

    // Verify actual database persistence.
    const savedCart = await prisma.cart.findUnique({
      where: { userId: customerId },
      include: { items: true },
    });

    expect(savedCart).not.toBeNull();
    expect(savedCart?.items).toHaveLength(1);
    expect(savedCart?.items[0]).toMatchObject({
      productId,
      quantity: 2,
    });
  });

  it("should increment quantity when adding the same product again", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 2,
      })
      .expect(200);

    const response = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 3,
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.cart.items).toHaveLength(1);
    expect(response.body.data.cart.items[0].quantity).toBe(5);

    // Verify that the existing row was updated, not duplicated.
    const savedCart = await prisma.cart.findUnique({
      where: { userId: customerId },
      include: { items: true },
    });

    expect(savedCart?.items).toHaveLength(1);
    expect(savedCart?.items[0].quantity).toBe(5);
  });

  it("should reject adding a quantity greater than available inventory", async () => {
    // Available stock = 20 - 4 reserved = 16.
    const response = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 17,
      })
      .expect(409);

    expect(response.body.success).toBe(false);

    // The rejected request must not create a cart.
    const savedCart = await prisma.cart.findUnique({
      where: { userId: customerId },
    });

    expect(savedCart).toBeNull();
  });

  it("should update the quantity of an existing cart item", async () => {
    // First add the product.
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 2,
      })
      .expect(200);

    // Update its quantity.
    const response = await request(app)
      .patch(`/api/cart/items/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        quantity: 5,
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.cart.items).toHaveLength(1);
    expect(response.body.data.cart.items[0].quantity).toBe(5);

    // Verify database persistence.
    const savedItem = await prisma.cartItem.findFirst({
      where: {
        productId,
        cart: { userId: customerId },
      },
    });

    expect(savedItem?.quantity).toBe(5);
  });

  it("should reject invalid quantities when updating a cart item", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 2,
      })
      .expect(200);

    const response = await request(app)
      .patch(`/api/cart/items/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        quantity: -3,
      })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should reject updating quantity beyond available inventory", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 2,
      })
      .expect(200);

    // Available inventory is 16.
    const response = await request(app)
      .patch(`/api/cart/items/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        quantity: 17,
      })
      .expect(409);

    expect(response.body.success).toBe(false);

    // Original quantity must remain unchanged.
    const savedItem = await prisma.cartItem.findFirst({
      where: {
        productId,
        cart: { userId: customerId },
      },
    });

    expect(savedItem?.quantity).toBe(2);
  });

  it("should reject updating a product that is not in the customer's cart", async () => {
    const response = await request(app)
      .patch(`/api/cart/items/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        quantity: 3,
      })
      .expect(404);

    expect(response.body.success).toBe(false);
  });

  it("should remove an item from the cart", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 2,
      })
      .expect(200);

    const response = await request(app)
      .delete(`/api/cart/items/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.cart.items).toHaveLength(0);

    // Verify database persistence.
    const savedItem = await prisma.cartItem.findFirst({
      where: {
        productId,
        cart: { userId: customerId },
      },
    });

    expect(savedItem).toBeNull();
  });

  it("should return 404 when removing an item not in the cart", async () => {
    const response = await request(app)
      .delete(`/api/cart/items/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(404);

    expect(response.body.success).toBe(false);
  });

  it("should clear all items from the cart", async () => {
    // Add two different products.
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 2,
      })
      .expect(200);

    // Create a second active product with inventory.
    const secondProduct = await prisma.product.create({
      data: {
        name: "Cart Integration Second Product",
        slug: `cart-second-${randomUUID()}`,
        sku: `CART-${randomUUID()}`,
        description: "Second product for cart integration testing",
        brand: "PickCart Test",
        price: "80.00",
        unitValue: "1.000",
        unit: "PIECE",
        status: "ACTIVE",
        inventory: {
          create: {
            quantity: 10,
            reservedQuantity: 0,
            lowStockThreshold: 2,
          },
        },
      },
    });

    try {
      await request(app)
        .post("/api/cart/items")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({
          productId: secondProduct.id,
          quantity: 3,
        })
        .expect(200);

      const response = await request(app)
        .delete("/api/cart/items")
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.cart.items).toHaveLength(0);

      // Verify no cart items remain.
      const remainingItems = await prisma.cartItem.findMany({
        where: {
          cart: { userId: customerId },
        },
      });

      expect(remainingItems).toHaveLength(0);
    } finally {
      // Clean up the additional product.
      await prisma.inventory.deleteMany({
        where: { productId: secondProduct.id },
      });

      await prisma.product.delete({
        where: { id: secondProduct.id },
      });
    }
  });

  it("should allow clearing an already-empty cart", async () => {
    const response = await request(app)
      .delete("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.cart).toBeNull();

    const savedCart = await prisma.cart.findUnique({
      where: { userId: customerId },
    });

    expect(savedCart).toBeNull();
  });

  it("should not expose another customer's cart", async () => {
    // First customer adds a product.
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 3,
      })
      .expect(200);

    // Second customer retrieves their own cart.
    const response = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.cart.items).toEqual([]);
  });

  it("should prevent another customer from updating or removing a cart item", async () => {
    // First customer adds a product.
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        productId,
        quantity: 3,
      })
      .expect(200);

    // Second customer cannot update it.
    await request(app)
      .patch(`/api/cart/items/${productId}`)
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .send({
        quantity: 5,
      })
      .expect(404);

    // Second customer cannot remove it.
    await request(app)
      .delete(`/api/cart/items/${productId}`)
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .expect(404);

    // Original cart item remains unchanged.
    const savedItem = await prisma.cartItem.findFirst({
      where: {
        productId,
        cart: { userId: customerId },
      },
    });

    expect(savedItem?.quantity).toBe(3);
  });
});
