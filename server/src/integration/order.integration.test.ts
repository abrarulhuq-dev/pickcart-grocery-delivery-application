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

  const adminEmail = `admin-order-${randomUUID()}@test.com`;

  let adminToken: string;
  let adminId: string;

  let customerToken: string;
  let customerId: string;

  let addressId: string;
  let productId: string;
  let inventoryId: string;
  let cartId: string;
  let cartItemId: string;

  const productIds: string[] = [];
  const inventoryIds: string[] = [];

  const anotherCustomerEmail = `another-order-${randomUUID()}@test.com`;

  let anotherCustomerToken: string;
  let anotherCustomerId: string;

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
      where: {
        userId: {
          in: [customerId, anotherCustomerId, adminId],
        },
      },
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
      where: { userId: { in: [customerId, anotherCustomerId] } },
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
      where: {
        userId: {
          in: [customerId, anotherCustomerId],
        },
      },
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

    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Another Order Customer",
        email: anotherCustomerEmail,
        password,
      })
      .expect(201);

    const anotherLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: anotherCustomerEmail,
        password,
      })
      .expect(200);

    anotherCustomerToken = anotherLogin.body.data.accessToken;

    const anotherCustomer = await prisma.user.findUniqueOrThrow({
      where: { email: anotherCustomerEmail },
      select: { id: true },
    });

    anotherCustomerId = anotherCustomer.id;

    // Register admin test account.
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Order Test Admin",
        email: adminEmail,
        password,
      })
      .expect(201);

    // Retrieve admin ID.
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: adminEmail },
      select: { id: true },
    });

    adminId = admin.id;

    // Promote the test account directly in the database.
    await prisma.user.update({
      where: { id: adminId },
      data: { role: "ADMIN" },
    });

    // Login after promotion to obtain an ADMIN access token.
    const adminLogin = await request(app)
      .post("/api/auth/login")
      .send({
        email: adminEmail,
        password,
      })
      .expect(200);

    adminToken = adminLogin.body.data.accessToken;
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
      where: {
        email: {
          in: [customerEmail, anotherCustomerEmail, adminEmail],
        },
      },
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

  it("should reject an order when the delivery address does not exist", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId: randomUUID(),
        paymentMethod: "COD",
      })
      .expect(404);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Delivery address not found");

    // No order should be created.
    const orderCount = await prisma.order.count({
      where: { userId: customerId },
    });

    expect(orderCount).toBe(0);
  });

  it("should reject order creation when the cart is empty", async () => {
    await prisma.cartItem.deleteMany({
      where: { cartId },
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Your cart is empty");

    const orderCount = await prisma.order.count({
      where: { userId: customerId },
    });

    expect(orderCount).toBe(0);
  });

  it("should reject an order containing an inactive product", async () => {
    await prisma.product.update({
      where: { id: productId },
      data: { status: "ARCHIVED" },
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(409);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "Integration Test Product is no longer available",
    );

    // Verify no order was created.
    const orderCount = await prisma.order.count({
      where: { userId: customerId },
    });

    expect(orderCount).toBe(0);

    // Verify inventory was not changed.
    const inventory = await prisma.inventory.findUniqueOrThrow({
      where: { id: inventoryId },
    });

    expect(inventory.quantity).toBe(20);
    expect(inventory.reservedQuantity).toBe(0);

    // Cart item must remain.
    const cartItem = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
    });

    expect(cartItem).not.toBeNull();
  });

  it("should reject an order when available stock is insufficient", async () => {
    // Cart requests 2 units, but only 1 is available.
    await prisma.inventory.update({
      where: { id: inventoryId },
      data: {
        quantity: 1,
        reservedQuantity: 0,
      },
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(409);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "Integration Test Product has only 1 units available",
    );

    // No order should be created.
    const orderCount = await prisma.order.count({
      where: { userId: customerId },
    });

    expect(orderCount).toBe(0);

    // No inventory reservation should happen.
    const inventory = await prisma.inventory.findUniqueOrThrow({
      where: { id: inventoryId },
    });

    expect(inventory.quantity).toBe(1);
    expect(inventory.reservedQuantity).toBe(0);

    // No inventory movement should be recorded.
    const movementCount = await prisma.inventoryMovement.count({
      where: { inventoryId },
    });

    expect(movementCount).toBe(0);

    // Cart item must remain available for the customer.
    const cartItem = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
    });

    expect(cartItem).not.toBeNull();
    expect(cartItem?.quantity).toBe(2);
  });

  it("should prevent two customers from reserving the same available stock", async () => {
    // The first customer's cart already contains 2 units.
    // Set available stock to exactly 2.
    await prisma.inventory.update({
      where: { id: inventoryId },
      data: {
        quantity: 2,
        reservedQuantity: 0,
      },
    });

    // Create a separate address for the second customer.
    const anotherAddress = await prisma.address.create({
      data: {
        userId: anotherCustomerId,
        ...addressInput,
        recipientName: "Another Order Customer",
      },
    });

    // Create a separate cart for the second customer.
    const anotherCart = await prisma.cart.create({
      data: {
        userId: anotherCustomerId,
      },
    });

    const anotherCartItem = await prisma.cartItem.create({
      data: {
        cartId: anotherCart.id,
        productId,
        quantity: 2,
      },
    });

    // Both customers attempt to purchase the same stock.
    const [firstResponse, secondResponse] = await Promise.all([
      request(app)
        .post("/api/orders")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({
          addressId,
          paymentMethod: "COD",
        }),

      request(app)
        .post("/api/orders")
        .set("Authorization", `Bearer ${anotherCustomerToken}`)
        .send({
          addressId: anotherAddress.id,
          paymentMethod: "COD",
        }),
    ]);

    const responses = [firstResponse, secondResponse];

    // Exactly one order must succeed.
    expect(
      responses.filter((response) => response.status === 201),
    ).toHaveLength(1);

    // The other order must fail because stock is no longer available
    // or its serializable transaction encountered a conflict.
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(1);

    const successfulResponse = responses.find(
      (response) => response.status === 201,
    );

    expect(successfulResponse?.body.success).toBe(true);

    // Verify only one order exists.
    const orders = await prisma.order.findMany({
      where: {
        userId: {
          in: [customerId, anotherCustomerId],
        },
      },
    });

    expect(orders).toHaveLength(1);

    // Verify stock was not oversold.
    const inventory = await prisma.inventory.findUniqueOrThrow({
      where: { id: inventoryId },
    });

    expect(inventory.quantity).toBe(2);
    expect(inventory.reservedQuantity).toBe(2);

    // Only one reservation movement should exist.
    const movements = await prisma.inventoryMovement.findMany({
      where: { inventoryId },
    });

    expect(movements).toHaveLength(1);
    expect(movements[0].reservedChange).toBe(2);

    // The failed customer's cart item must remain.
    const remainingCartItem = await prisma.cartItem.findUnique({
      where: { id: anotherCartItem.id },
    });

    expect(remainingCartItem).not.toBeNull();
  });

  it("should reject an address belonging to another customer", async () => {
    const anotherAddress = await prisma.address.create({
      data: {
        userId: anotherCustomerId,
        ...addressInput,
        recipientName: "Another Customer",
      },
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId: anotherAddress.id,
        paymentMethod: "COD",
      })
      .expect(404);

    expect(response.body.success).toBe(false);

    const orders = await prisma.order.findMany({
      where: { userId: customerId },
    });

    expect(orders).toHaveLength(0);

    const inventory = await prisma.inventory.findUniqueOrThrow({
      where: { id: inventoryId },
    });

    expect(inventory.reservedQuantity).toBe(0);
  });

  it("should reject an order when a product has no inventory record", async () => {
    await prisma.inventory.delete({
      where: { id: inventoryId },
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(409);

    expect(response.body.success).toBe(false);

    const orders = await prisma.order.findMany({
      where: { userId: customerId },
    });

    expect(orders).toHaveLength(0);

    const cartItem = await prisma.cartItem.findFirst({
      where: { cartId },
    });

    expect(cartItem).not.toBeNull();

    const movements = await prisma.inventoryMovement.findMany({
      where: { inventoryId },
    });

    expect(movements).toHaveLength(0);
  });

  it("should return the customer's own orders with pagination", async () => {
    // Arrange: create an order through the real API.
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(201);

    // Retrieve the created order ID from the test database.
    const order = await prisma.order.findFirstOrThrow({
      where: {
        userId: customerId,
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
      },
    });

    // Act: request the customer's order list.
    const response = await request(app)
      .get("/api/orders?page=1&limit=10")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    // Assert: order list and pagination.
    expect(response.body.data.orders).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: order.id,
          orderNumber: order.orderNumber,
          status: "PLACED",
        }),
      ]),
    );

    expect(response.body.data.pagination).toEqual(
      expect.objectContaining({
        page: 1,
        limit: 10,
        totalOrders: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      }),
    );
  });

  it("should filter customer orders by status", async () => {
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(201);

    // Change the created order's status for filtering purposes.
    await prisma.order.updateMany({
      where: { userId: customerId },
      data: { status: "CONFIRMED" },
    });

    const placedResponse = await request(app)
      .get("/api/orders?status=PLACED")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    expect(placedResponse.body.data.orders).toHaveLength(0);
    expect(placedResponse.body.data.pagination.totalOrders).toBe(0);

    const confirmedResponse = await request(app)
      .get("/api/orders?status=CONFIRMED")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    expect(confirmedResponse.body.data.orders).toHaveLength(1);
    expect(confirmedResponse.body.data.orders[0].status).toBe("CONFIRMED");
  });

  it("should reject an invalid customer order status filter", async () => {
    const response = await request(app)
      .get("/api/orders?status=INVALID")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should reject unauthenticated customer order-list requests", async () => {
    const response = await request(app).get("/api/orders").expect(401);

    expect(response.body.success).toBe(false);
  });

  it("should return the customer's order details with items and status history", async () => {
    // Create an order.
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(201);

    const order = await prisma.order.findFirstOrThrow({
      where: { userId: customerId },
      select: { id: true },
    });

    // Retrieve order details.
    const response = await request(app)
      .get(`/api/orders/${order.id}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    const orderDetails = response.body.data;

    expect(orderDetails).toEqual(
      expect.objectContaining({
        id: order.id,
        status: "PLACED",
        paymentMethod: "COD",
        paymentStatus: "PENDING",
        recipientName: addressInput.recipientName,
        city: addressInput.city,
        items: expect.arrayContaining([
          expect.objectContaining({
            productId,
            productName: "Integration Test Product",
            quantity: 2,
          }),
        ]),
        statusHistory: expect.arrayContaining([
          expect.objectContaining({
            fromStatus: null,
            toStatus: "PLACED",
          }),
        ]),
      }),
    );

    expect(orderDetails.items).toHaveLength(1);
    expect(orderDetails.statusHistory).toHaveLength(1);
  });

  it("should not allow a customer to access another customer's order", async () => {
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(201);

    const order = await prisma.order.findFirstOrThrow({
      where: { userId: customerId },
      select: { id: true },
    });

    const response = await request(app)
      .get(`/api/orders/${order.id}`)
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .expect(404);

    expect(response.body.success).toBe(false);
  });

  it("should return 404 for a nonexistent order", async () => {
    const response = await request(app)
      .get(`/api/orders/${randomUUID()}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(404);

    expect(response.body.success).toBe(false);
  });

  it("should reject an invalid order ID", async () => {
    const response = await request(app)
      .get("/api/orders/invalid-order-id")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should reject unauthenticated order-detail requests", async () => {
    const response = await request(app)
      .get(`/api/orders/${randomUUID()}`)
      .expect(401);

    expect(response.body.success).toBe(false);
  });

  it("should allow admin to view orders from multiple customers", async () => {
    // Create an order for the first customer.
    const firstOrderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(201);

    // Create an address for the second customer.
    const anotherAddress = await prisma.address.create({
      data: {
        ...addressInput,
        userId: anotherCustomerId,
        recipientName: "Another Order Customer",
        isDefault: true,
      },
    });

    // Create a cart and cart item for the second customer.
    const anotherCart = await prisma.cart.create({
      data: {
        userId: anotherCustomerId,
      },
    });

    await prisma.cartItem.create({
      data: {
        cartId: anotherCart.id,
        productId,
        quantity: 2,
      },
    });

    // Create an order for the second customer.
    const secondOrderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .send({
        addressId: anotherAddress.id,
        paymentMethod: "COD",
      })
      .expect(201);

    // Retrieve all orders using the admin account.
    const response = await request(app)
      .get("/api/orders/admin")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const orders = response.body.data.orders;

    expect(orders).toHaveLength(2);

    expect(orders).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          user: expect.objectContaining({
            id: customerId,
            email: customerEmail,
          }),
          _count: { items: 1 },
        }),
        expect.objectContaining({
          user: expect.objectContaining({
            id: anotherCustomerId,
            email: anotherCustomerEmail,
          }),
          _count: { items: 1 },
        }),
      ]),
    );
  });

  it("should reject customer access to the admin order list", async () => {
    const response = await request(app)
      .get("/api/orders/admin")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(403);

    expect(response.body.success).toBe(false);
  });

  it("should reject unauthenticated admin order-list requests", async () => {
    const response = await request(app).get("/api/orders/admin").expect(401);

    expect(response.body.success).toBe(false);
  });

  it("should reject an invalid admin order status filter", async () => {
    const response = await request(app)
      .get("/api/orders/admin?status=INVALID")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should paginate the admin order list", async () => {
    // Create the first customer's order.
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      })
      .expect(201);

    // Create the second customer's address.
    const anotherAddress = await prisma.address.create({
      data: {
        ...addressInput,
        userId: anotherCustomerId,
        recipientName: "Another Order Customer",
        isDefault: true,
      },
    });

    // Create the second customer's cart.
    const anotherCart = await prisma.cart.create({
      data: {
        userId: anotherCustomerId,
      },
    });

    await prisma.cartItem.create({
      data: {
        cartId: anotherCart.id,
        productId,
        quantity: 2,
      },
    });

    // Create the second customer's order.
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .send({
        addressId: anotherAddress.id,
        paymentMethod: "COD",
      })
      .expect(201);

    // Request page 1.
    const firstPage = await request(app)
      .get("/api/orders/admin?page=1&limit=1")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(firstPage.body.data.orders).toHaveLength(1);
    expect(firstPage.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      totalOrders: 2,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    // Request page 2.
    const secondPage = await request(app)
      .get("/api/orders/admin?page=2&limit=1")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(secondPage.body.data.orders).toHaveLength(1);
    expect(secondPage.body.data.pagination).toEqual({
      page: 2,
      limit: 1,
      totalOrders: 2,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });
  });

  it("should cancel a PLACED order and release reserved inventory", async () => {
    // Create an order using the existing test customer.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;

    // Confirm the inventory was reserved.
    const inventoryBefore = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(inventoryBefore?.quantity).toBe(20);
    expect(inventoryBefore?.reservedQuantity).toBe(2);

    // Cancel the order.
    const response = await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        reason: "Ordered by mistake",
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe("CANCELLED");
    expect(response.body.data.cancellationReason).toBe("Ordered by mistake");
    expect(response.body.data.cancelledAt).toBeTruthy();

    // Verify reserved stock was released, not sold.
    const inventoryAfter = await prisma.inventory.findUnique({
      where: { productId },
    });

    expect(inventoryAfter?.quantity).toBe(20);
    expect(inventoryAfter?.reservedQuantity).toBe(0);

    // Verify the RELEASE movement.
    const releaseMovement = await prisma.inventoryMovement.findFirst({
      where: {
        orderId,
        type: "RELEASE",
      },
    });

    expect(releaseMovement).not.toBeNull();
    expect(releaseMovement?.quantityChange).toBe(0);
    expect(releaseMovement?.reservedChange).toBe(-2);

    // Verify order status history.
    const history = await prisma.orderStatusHistory.findMany({
      where: { orderId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    expect(history).toHaveLength(2);
    expect(history[0].toStatus).toBe("PLACED");
    expect(history[1].fromStatus).toBe("PLACED");
    expect(history[1].toStatus).toBe("CANCELLED");
    expect(history[1].reason).toBe("Ordered by mistake");
  });
  it("should reject cancellation without an access token", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" })
      .expect(201);

    const response = await request(app)
      .patch(`/api/orders/${orderResponse.body.data.id}/cancel`)
      .send({ reason: "Ordered by mistake" })
      .expect(401);

    expect(response.body.success).toBe(false);
  });
  it("should not allow another customer to cancel the order", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" })
      .expect(201);

    const orderId = orderResponse.body.data.id;

    const response = await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .send({ reason: "Trying to cancel another order" })
      .expect(404);

    expect(response.body.success).toBe(false);

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(order.status).toBe("PLACED");

    const inventory = await prisma.inventory.findUniqueOrThrow({
      where: { id: inventoryId },
    });

    expect(inventory.reservedQuantity).toBe(2);
  });
  it("should return 404 when the order does not exist", async () => {
    const response = await request(app)
      .patch(`/api/orders/${randomUUID()}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ reason: "Ordered by mistake" })
      .expect(404);

    expect(response.body.success).toBe(false);
  });
  it("should reject an invalid order ID during cancellation", async () => {
    const response = await request(app)
      .patch("/api/orders/invalid-order-id/cancel")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ reason: "Ordered by mistake" })
      .expect(400);

    expect(response.body.success).toBe(false);
  });
  it.each([
    ["missing reason", {}],
    ["empty reason", { reason: "" }],
    ["too short reason", { reason: "No" }],
    ["whitespace reason", { reason: "   " }],
    ["too long reason", { reason: "a".repeat(501) }],
  ])("should reject cancellation with %s", async (_description, body) => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" })
      .expect(201);

    const orderId = orderResponse.body.data.id;

    const response = await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send(body)
      .expect(400);

    expect(response.body.success).toBe(false);

    // Invalid input must not cancel the order.
    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(order.status).toBe("PLACED");
  });

  it("should roll back inventory and order changes when RELEASE movement creation fails", async () => {
    // First, create a normal order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;

    // Generate unique PostgreSQL function and trigger names.
    const suffix = randomUUID().replace(/-/g, "");
    const functionName = `test_fail_release_${suffix}`;
    const triggerName = `test_fail_release_trigger_${suffix}`;

    try {
      // Create a temporary failure trigger for RELEASE movements.
      await prisma.$executeRawUnsafe(`
      CREATE FUNCTION "${functionName}"()
      RETURNS trigger AS $$
      BEGIN
        IF NEW."type" = 'RELEASE' THEN
          RAISE EXCEPTION 'Simulated RELEASE movement failure';
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

      await prisma.$executeRawUnsafe(`
      CREATE TRIGGER "${triggerName}"
      BEFORE INSERT ON "inventory_movements"
      FOR EACH ROW
      EXECUTE FUNCTION "${functionName}"();
    `);

      // Attempt cancellation. The trigger should cause the transaction to fail.
      const response = await request(app)
        .patch(`/api/orders/${orderId}/cancel`)
        .set("Authorization", `Bearer ${customerToken}`)
        .send({
          reason: "Testing transaction rollback",
        });

      expect(response.status).toBe(500);

      // Verify that inventory changes were rolled back.
      const inventory = await prisma.inventory.findUnique({
        where: { id: inventoryId },
      });

      expect(inventory?.quantity).toBe(20);
      expect(inventory?.reservedQuantity).toBe(2);

      // Verify that the order was not cancelled.
      const order = await prisma.order.findUnique({
        where: { id: orderId },
      });

      expect(order?.status).toBe("PLACED");
      expect(order?.cancellationReason).toBeNull();
      expect(order?.cancelledAt).toBeNull();

      // Verify that no RELEASE movement was committed.
      const releaseMovement = await prisma.inventoryMovement.findFirst({
        where: {
          orderId,
          type: "RELEASE",
        },
      });

      expect(releaseMovement).toBeNull();

      // Only the initial PLACED history record should exist.
      const history = await prisma.orderStatusHistory.findMany({
        where: { orderId },
      });

      expect(history).toHaveLength(1);
      expect(history[0].toStatus).toBe("PLACED");
    } finally {
      // Always remove the test trigger and function.
      await prisma.$executeRawUnsafe(`
      DROP TRIGGER IF EXISTS "${triggerName}"
      ON "inventory_movements";
    `);

      await prisma.$executeRawUnsafe(`
      DROP FUNCTION IF EXISTS "${functionName}"();
    `);
    }
  });

  it("should allow an admin to move an order through its complete lifecycle", async () => {
    // Create an order as a customer.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;

    // Confirm the order.
    const confirmed = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "CONFIRMED" });

    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.status).toBe("CONFIRMED");
    expect(confirmed.body.data.confirmedAt).toBeTruthy();

    // Pack the order.
    const packed = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "PACKED" });

    expect(packed.status).toBe(200);
    expect(packed.body.data.status).toBe("PACKED");
    expect(packed.body.data.packedAt).toBeTruthy();

    // Assign the order.
    const assigned = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "ASSIGNED" });

    expect(assigned.status).toBe(200);
    expect(assigned.body.data.status).toBe("ASSIGNED");
    expect(assigned.body.data.assignedAt).toBeTruthy();

    // Deliver the order.
    const delivered = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "DELIVERED" });

    expect(delivered.status).toBe(200);
    expect(delivered.body.data.status).toBe("DELIVERED");
    expect(delivered.body.data.deliveredAt).toBeTruthy();

    // Verify persisted order status.
    const savedOrder = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(savedOrder?.status).toBe("DELIVERED");
    expect(savedOrder?.confirmedAt).toBeTruthy();
    expect(savedOrder?.packedAt).toBeTruthy();
    expect(savedOrder?.assignedAt).toBeTruthy();
    expect(savedOrder?.deliveredAt).toBeTruthy();

    // Verify complete status history.
    const history = await prisma.orderStatusHistory.findMany({
      where: { orderId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });

    expect(history).toHaveLength(5);

    expect(history.map((entry) => entry.toStatus)).toEqual([
      "PLACED",
      "CONFIRMED",
      "PACKED",
      "ASSIGNED",
      "DELIVERED",
    ]);

    expect(
      history.slice(1).every((entry) => entry.changedByUserId === adminId),
    ).toBe(true);
  });

  it("should allow an admin to mark an order as FAILED and release reserved inventory", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;

    // Verify initial inventory reservation.
    const inventoryBefore = await prisma.inventory.findUnique({
      where: { id: inventoryId },
    });

    expect(inventoryBefore?.quantity).toBe(20);
    expect(inventoryBefore?.reservedQuantity).toBe(2);

    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "FAILED",
        reason: "Unable to fulfil the order",
      });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("FAILED");
    expect(response.body.data.failedAt).toBeTruthy();
    expect(response.body.data.failureReason).toBe("Unable to fulfil the order");

    // Verify order.
    const savedOrder = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(savedOrder?.status).toBe("FAILED");
    expect(savedOrder?.failureReason).toBe("Unable to fulfil the order");

    // Verify inventory reservation was released.
    const inventoryAfter = await prisma.inventory.findUnique({
      where: { id: inventoryId },
    });

    expect(inventoryAfter?.quantity).toBe(20);
    expect(inventoryAfter?.reservedQuantity).toBe(0);

    // Verify RELEASE movement.
    const releaseMovements = await prisma.inventoryMovement.findMany({
      where: {
        orderId,
        type: "RELEASE",
      },
    });

    expect(releaseMovements).toHaveLength(1);
    expect(releaseMovements[0].inventoryId).toBe(inventoryId);
    expect(releaseMovements[0].quantityChange).toBe(0);
    expect(releaseMovements[0].reservedChange).toBe(-2);

    // Verify status history.
    const history = await prisma.orderStatusHistory.findMany({
      where: { orderId },
      orderBy: { createdAt: "asc" },
    });

    expect(history).toHaveLength(2);
    expect(history[1].fromStatus).toBe("PLACED");
    expect(history[1].toStatus).toBe("FAILED");
    expect(history[1].reason).toBe("Unable to fulfil the order");
    expect(history[1].changedByUserId).toBe(adminId);
  });

  it("should reject a customer attempting to update order status", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" });

    const orderId = orderResponse.body.data.id;

    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ status: "CONFIRMED" });

    expect(response.status).toBe(403);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.status).toBe("PLACED");
  });

  it("should reject unauthenticated status updates", async () => {
    const response = await request(app)
      .patch(`/api/orders/${randomUUID()}/status`)
      .send({ status: "CONFIRMED" });

    expect(response.status).toBe(401);
  });

  it("should reject an admin attempting to skip order stages", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" });

    const orderId = orderResponse.body.data.id;

    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "PACKED" });

    expect(response.status).toBe(409);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.status).toBe("PLACED");

    const history = await prisma.orderStatusHistory.findMany({
      where: { orderId },
    });

    expect(history).toHaveLength(1);
  });

  it("should reject status updates on a DELIVERED order", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" });

    const orderId = orderResponse.body.data.id;

    await prisma.order.update({
      where: { id: orderId },
      data: { status: "DELIVERED" },
    });

    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "CONFIRMED" });

    expect(response.status).toBe(409);
  });
  it("should return 404 when updating a nonexistent order", async () => {
    const response = await request(app)
      .patch(`/api/orders/${randomUUID()}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "CONFIRMED" });

    expect(response.status).toBe(404);
  });
  it("should reject FAILED status without a reason", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" });

    const orderId = orderResponse.body.data.id;

    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "FAILED" });

    expect(response.status).toBe(400);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.status).toBe("PLACED");
  });
  it("should reject an unsupported order status", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" });

    const orderId = orderResponse.body.data.id;

    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "PLACED" });

    expect(response.status).toBe(400);
  });
  it("should reject a FAILED reason shorter than five characters", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: "COD" });

    const orderId = orderResponse.body.data.id;

    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "FAILED",
        reason: "No",
      });

    expect(response.status).toBe(400);
  });
  it("should allow only one of two concurrent status updates", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "COD",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;

    const [confirmedResponse, failedResponse] = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "CONFIRMED" }),

      request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          status: "FAILED",
          reason: "Unable to fulfil the order",
        }),
    ]);

    const responses = [confirmedResponse, failedResponse];

    expect(
      responses.filter((response) => response.status === 200),
    ).toHaveLength(1);
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(1);

    const finalOrder = await prisma.order.findUnique({
      where: { id: orderId },
      select: { status: true },
    });

    expect(["CONFIRMED", "FAILED"]).toContain(finalOrder?.status);

    const historyCount = await prisma.orderStatusHistory.count({
      where: {
        orderId,
        toStatus: {
          in: ["CONFIRMED", "FAILED"],
        },
      },
    });

    expect(historyCount).toBe(1);
  });
});
