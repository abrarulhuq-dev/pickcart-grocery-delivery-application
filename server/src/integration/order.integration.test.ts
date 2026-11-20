
import { randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("Order integration", () => {
  const customerEmail = `order-customer-${randomUUID()}@test.com`;
  const password = "TestPassword123!";

  let customerToken: string;
  let customerId: string;

  let addressId: string;
  let productId: string;
  let inventoryId: string;
  let cartId: string;
  let cartItemId: string;

  const productIds: string[] = [];
  const inventoryIds: string[] = [];

  const addressInput = {
    label: "Home",
    recipientName: "Order Test Customer",
    phone: "+919876543210",
    addressLine1: "123 Main Street",
    addressLine2: "Near City Center",
    city: "Thiruvananthapuram",
    state: "Kerala",
    postalCode: "695001",
    country: "India",
    isDefault: true,
  };

  async function cleanupTestData() {
    if (!customerId) return;

    // Delete orders first. Related items and status history
    // are deleted through their cascade relations.
    await prisma.order.deleteMany({
      where: { userId: customerId },
    });

    // Order deletion sets InventoryMovement.orderId to null.
    await prisma.inventoryMovement.deleteMany({
      where: {
        inventoryId: {
          in: inventoryIds,
        },
      },
    });

    // Cart deletion cascades to cart items.
    await prisma.cart.deleteMany({
      where: { userId: customerId },
    });

    await prisma.inventory.deleteMany({
      where: {
        productId: {
          in: productIds,
        },
      },
    });

    await prisma.product.deleteMany({
      where: {
        id: {
          in: productIds,
        },
      },
    });

    await prisma.address.deleteMany({
      where: { userId: customerId },
    });

    productIds.length = 0;
    inventoryIds.length = 0;
  }

  beforeAll(async () => {
    await prisma.$connect();

    // Register customer.
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Order Test Customer",
        email: customerEmail,
        password,
      })
      .expect(201);

    // Login customer.
    const login = await request(app)
      .post("/api/auth/login")
      .send({
        email: customerEmail,
        password,
      })
      .expect(200);

    customerToken = login.body.data.accessToken;

    // Retrieve customer ID.
    const customer = await prisma.user.findUniqueOrThrow({
      where: { email: customerEmail },
      select: { id: true },
    });

    customerId = customer.id;
  });

  beforeEach(async () => {
    // Ensure previous test data does not affect this test.
    await cleanupTestData();

    // Create delivery address.
    const address = await prisma.address.create({
      data: {
        userId: customerId,
        ...addressInput,
      },
    });

    addressId = address.id;

    // Create active product.
    const product = await prisma.product.create({
      data: {
        name: "Integration Test Product",
        slug: `integration-product-${randomUUID()}`,
        sku: `TEST-${randomUUID()}`,
        description: "Product for order integration testing",
        brand: "Test Brand",
        price: "125.50",
        unitValue: "500.000",
        unit: "GRAM",
        status: "ACTIVE",
      },
    });

    productId = product.id;
    productIds.push(product.id);

    // Create inventory.
    const inventory = await prisma.inventory.create({
      data: {
        productId: product.id,
        quantity: 20,
        reservedQuantity: 0,
      },
    });

    inventoryId = inventory.id;
    inventoryIds.push(inventory.id);

    // Create cart.
    const cart = await prisma.cart.create({
      data: {
        userId: customerId,
      },
    });

    cartId = cart.id;

    // Add product to cart.
    const cartItem = await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: product.id,
        quantity: 2,
      },
    });

    cartItemId = cartItem.id;
  });

  afterEach(async () => {
    await cleanupTestData();
  });

  afterAll(async () => {
    await cleanupTestData();

    await prisma.user.deleteMany({
      where: { email: customerEmail },
    });

    await prisma.$disconnect();
  });

  it("should reject order creation without an access token", async () => {
    const response = await request(app)
      .post("/api/orders")
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(401);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Authentication required");
  });

  it("should reject invalid order input", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId: "invalid-id",
        paymentMethod: "INVALID",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should create a COD order and update all related records", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(201);

    expect(response.body.success).toBe(true);

    const orderId = response.body.data.id;

    // Verify order response.
    expect(response.body.data).toMatchObject({
      userId: customerId,
      status: "PLACED",
      paymentMethod: "COD",
      paymentStatus: "PENDING",
      subtotal: "251",
      discountAmount: "0",
      deliveryFee: "0",
      taxAmount: "0",
      total: "251",
      currency: "INR",
      addressId,
      recipientName: "Order Test Customer",
      phone: "+919876543210",
      city: "Thiruvananthapuram",
      country: "India",
    });

    expect(response.body.data.orderNumber).toMatch(/^PC-/);

    // Verify persisted order and snapshots.
    const savedOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        statusHistory: true,
      },
    });

    expect(savedOrder).not.toBeNull();

    expect(savedOrder?.items).toHaveLength(1);

    expect(savedOrder?.items[0]).toMatchObject({
      productId,
      productName: "Integration Test Product",
      quantity: 2,
      unit: "GRAM",
    });

    expect(savedOrder?.items[0].productSku).toBeTruthy();
    expect(savedOrder?.items[0].unitPrice.toString()).toBe("125.5");
    expect(savedOrder?.items[0].lineTotal.toString()).toBe("251");

    // Verify delivery address snapshot.
    expect(savedOrder).toMatchObject({
      recipientName: "Order Test Customer",
      addressLine1: "123 Main Street",
      city: "Thiruvananthapuram",
      postalCode: "695001",
    });

    // Verify initial status history.
    expect(savedOrder?.statusHistory).toHaveLength(1);

    expect(savedOrder?.statusHistory[0]).toMatchObject({
      fromStatus: null,
      toStatus: "PLACED",
      reason: "Order placed",
      changedByUserId: customerId,
    });

    // Verify inventory reservation.
    const savedInventory = await prisma.inventory.findUnique({
      where: { id: inventoryId },
    });

    expect(savedInventory?.quantity).toBe(20);
    expect(savedInventory?.reservedQuantity).toBe(2);

    // Verify inventory movement.
    const movements = await prisma.inventoryMovement.findMany({
      where: {
        inventoryId,
        orderId,
      },
    });

    expect(movements).toHaveLength(1);

    expect(movements[0]).toMatchObject({
      type: "RESERVATION",
      quantityChange: 0,
      reservedChange: 2,
      orderId,
    });

    // Verify purchased cart items were removed.
    const deletedCartItem = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
    });

    expect(deletedCartItem).toBeNull();

    // Verify the cart itself still exists.
    const savedCart = await prisma.cart.findUnique({
      where: { id: cartId },
    });

    expect(savedCart).not.toBeNull();
  });

  it("should create an ONLINE order with pending payment status", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      })
      .expect(201);

    expect(response.body.success).toBe(true);

    expect(response.body.data).toMatchObject({
      userId: customerId,
      status: "PLACED",
      paymentMethod: "ONLINE",
      paymentStatus: "PENDING",
      total: "251",
    });

    // Online payment is not verified or completed here.
    // Gateway integration will be implemented separately.
    const savedOrder = await prisma.order.findUnique({
      where: { id: response.body.data.id },
    });

    expect(savedOrder?.paymentStatus).toBe("PENDING");
  });
});
