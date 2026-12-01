import { createHmac, randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import request from "supertest";

const razorpayMocks = vi.hoisted(() => ({
  ordersCreate: vi.fn(),
  ordersAll: vi.fn(),
  paymentsFetch: vi.fn(),
}));

vi.mock("../lib/razorpay.js", () => ({
  razorpay: {
    orders: {
      create: razorpayMocks.ordersCreate,
      all: razorpayMocks.ordersAll,
    },
    payments: {
      fetch: razorpayMocks.paymentsFetch,
    },
  },
}));

import app from "../app.js";
import { prisma } from "../lib/prisma.js";
import { env } from "../Config/env.js";
import { processRazorpayWebhookEvent } from "../modules/payment/payment.service.js";

describe("Payment integration", () => {
  const customerEmail = `payment-customer-${randomUUID()}@test.com`;
  const password = "TestPassword123!";

  const secondCustomerEmail = `payment-customer-${randomUUID()}@test.com`;
  const secondCustomerPassword = "TestPassword123!";

  let secondCustomerToken: string;
  let secondCustomerId: string;

  let customerToken: string;
  let customerId: string;

  let addressId: string;
  let productId: string;
  let inventoryId: string;

  const webhookEventIds: string[] = [];

  async function cleanupTestData() {
    if (!customerId) return;

    // Payments must be deleted before their related orders.
    await prisma.payment.deleteMany({
      where: {
        order: { userId: customerId },
      },
    });

    await prisma.order.deleteMany({
      where: { userId: customerId },
    });

    await prisma.inventoryMovement.deleteMany({
      where: { inventoryId },
    });

    await prisma.cart.deleteMany({
      where: { userId: customerId },
    });

    await prisma.inventory.deleteMany({
      where: { productId },
    });

    await prisma.product.deleteMany({
      where: { id: productId },
    });

    await prisma.address.deleteMany({
      where: { userId: customerId },
    });

    if (webhookEventIds.length > 0) {
      await prisma.razorpayWebhookEvent.deleteMany({
        where: {
          eventId: {
            in: webhookEventIds,
          },
        },
      });

      webhookEventIds.length = 0;
    }
  }

  beforeAll(async () => {
    await prisma.$connect();

    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Payment Test Customer",
        email: customerEmail,
        password,
      })
      .expect(201);

    const login = await request(app)
      .post("/api/auth/login")
      .send({
        email: customerEmail,
        password,
      })
      .expect(200);

    customerToken = login.body.data.accessToken;

    const customer = await prisma.user.findUniqueOrThrow({
      where: { email: customerEmail },
      select: { id: true },
    });

    customerId = customer.id;

    const secondRegisterResponse = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Payment Test Customer 2",
        email: secondCustomerEmail,
        password: secondCustomerPassword,
      });

    expect(secondRegisterResponse.status).toBe(201);

    const secondLoginResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: secondCustomerEmail,
        password: secondCustomerPassword,
      });

    expect(secondLoginResponse.status).toBe(200);

    secondCustomerToken = secondLoginResponse.body.data.accessToken;

    const secondCustomer = await prisma.user.findUniqueOrThrow({
      where: { email: secondCustomerEmail },
      select: { id: true },
    });

    secondCustomerId = secondCustomer.id;
  });

  beforeEach(async () => {
    await cleanupTestData();
    vi.clearAllMocks();

    const address = await prisma.address.create({
      data: {
        userId: customerId,
        label: "Home",
        recipientName: "Payment Test Customer",
        phone: "+919876543210",
        addressLine1: "123 Main Street",
        city: "Thiruvananthapuram",
        state: "Kerala",
        postalCode: "695001",
        country: "India",
        isDefault: true,
      },
    });

    addressId = address.id;

    const product = await prisma.product.create({
      data: {
        name: "Payment Integration Product",
        slug: `payment-product-${randomUUID()}`,
        sku: `PAY-${randomUUID()}`,
        description: "Product for payment integration testing",
        brand: "Test Brand",
        price: "125.50",
        unitValue: "500.000",
        unit: "GRAM",
        status: "ACTIVE",
      },
    });

    productId = product.id;

    const inventory = await prisma.inventory.create({
      data: {
        productId,
        quantity: 20,
        reservedQuantity: 0,
      },
    });

    inventoryId = inventory.id;

    const cart = await prisma.cart.create({
      data: { userId: customerId },
    });

    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId,
        quantity: 2,
      },
    });
  });

  afterEach(async () => {
    await cleanupTestData();
  });

  afterAll(async () => {
    await cleanupTestData();

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [customerId, secondCustomerId],
        },
      },
    });

    await prisma.$disconnect();
  });

  it("should create a Razorpay order for an ONLINE order", async () => {
    // Arrange: create a real ONLINE order through our API.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      })
      .expect(201);

    const orderId = orderResponse.body.data.id;

    expect(orderResponse.body.data.paymentStatus).toBe("PENDING");

    // Mock only Razorpay's external API.
    razorpayMocks.ordersCreate.mockImplementation(async (input) => ({
      id: "order_gateway_test_123",
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt,
    }));

    // Act: request payment order creation.
    const response = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    // Assert: API response.
    expect(response.body.success).toBe(true);

    expect(response.body.data).toMatchObject({
      orderId,
      razorpayOrderId: "order_gateway_test_123",
      amount: 25100,
      currency: "INR",
    });

    expect(response.body.data.paymentId).toBeTruthy();
    expect(response.body.data.keyId).toBeTruthy();

    // Assert: Razorpay received the database-derived amount.
    expect(razorpayMocks.ordersCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 25100,
        currency: "INR",
        receipt: expect.any(String),
        notes: expect.objectContaining({
          internalOrderId: orderId,
          internalPaymentId: expect.any(String),
        }),
      }),
    );

    // Assert: payment attempt was persisted in PostgreSQL.
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: response.body.data.paymentId },
    });

    expect(payment).toMatchObject({
      orderId,
      attemptNumber: 1,
      gateway: "RAZORPAY",
      gatewayOrderId: "order_gateway_test_123",
      amountPaise: 25100,
      currency: "INR",
      status: "CREATED",
    });

    expect(payment.receipt).toBeTruthy();

    // Creating a gateway order must not mark the order as paid.
    const savedOrder = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(savedOrder.paymentStatus).toBe("PENDING");
  });

  it("should reuse an existing active payment attempt", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: "order_gateway_reuse_test",
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    // Act: request a payment order for the first time.
    const firstResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(firstResponse.status).toBe(200);

    // Act: request it again for the same order.
    const secondResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(secondResponse.status).toBe(200);

    // Assert: both responses reuse the same payment attempt.
    expect(secondResponse.body.data.paymentId).toBe(
      firstResponse.body.data.paymentId,
    );

    expect(secondResponse.body.data.razorpayOrderId).toBe(
      firstResponse.body.data.razorpayOrderId,
    );

    // Razorpay order should only be created once.
    expect(razorpayMocks.ordersCreate).toHaveBeenCalledTimes(1);

    // Only one payment attempt should exist.
    const payments = await prisma.payment.findMany({
      where: { orderId },
    });

    expect(payments).toHaveLength(1);
  });

  it("should verify a successful Razorpay payment and mark the order as PAID", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;

    // Create a Razorpay order.
    const gatewayOrderId = "order_gateway_verify_test";

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    // Prepare a successful Razorpay payment.
    const gatewayPaymentId = "pay_gateway_verify_test";

    razorpayMocks.paymentsFetch.mockResolvedValue({
      id: gatewayPaymentId,
      order_id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      status: "captured",
    });

    // Generate the real checkout signature.
    const signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");

    // Act: verify the payment.
    const verifyResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: signature,
      });

    // Assert: API response.
    expect(verifyResponse.status).toBe(200);
    expect(verifyResponse.body.success).toBe(true);

    expect(verifyResponse.body.data).toMatchObject({
      orderId,
      paymentStatus: "CAPTURED",
      orderPaymentStatus: "PAID",
      alreadyProcessed: false,
    });

    // Assert: payment persisted in the database.
    const payment = await prisma.payment.findFirst({
      where: { orderId },
    });

    expect(payment).toMatchObject({
      gatewayOrderId,
      gatewayPaymentId,
      status: "CAPTURED",
      amountPaise: 25100,
      currency: "INR",
    });

    // Assert: order payment status changed, but delivery status did not.
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.paymentStatus).toBe("PAID");
    expect(order?.status).toBe("PLACED");
  });

  it("should reject payment verification with an invalid signature", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = "order_gateway_invalid_signature";

    // Create a Razorpay order.
    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    // Act: submit an invalid signature.
    const verifyResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: "pay_invalid_signature",
        razorpay_signature: "invalid_signature",
      });

    // Assert: verification is rejected.
    expect(verifyResponse.status).toBe(400);

    expect(razorpayMocks.paymentsFetch).not.toHaveBeenCalled();

    // Payment must remain CREATED.
    const payment = await prisma.payment.findFirst({
      where: { orderId },
    });

    expect(payment?.status).toBe("CREATED");
    expect(payment?.gatewayPaymentId).toBeNull();

    // Order must remain unpaid.
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.paymentStatus).toBe("PENDING");
    expect(order?.status).toBe("PLACED");
  });

  it("should reject payment verification when the gateway amount does not match", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = "order_gateway_amount_mismatch";

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    const gatewayPaymentId = "pay_gateway_amount_mismatch";

    // Simulate a captured payment with an incorrect amount.
    razorpayMocks.paymentsFetch.mockResolvedValue({
      id: gatewayPaymentId,
      order_id: gatewayOrderId,
      amount: 10000,
      currency: "INR",
      status: "captured",
    });

    const signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");

    // Act: verify the payment.
    const verifyResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: signature,
      });

    // Assert: reject the mismatched amount.
    expect(verifyResponse.status).toBe(409);
    expect(verifyResponse.body.success).toBe(false);

    // Database must remain unchanged.
    const payment = await prisma.payment.findFirst({
      where: { orderId },
    });

    expect(payment?.status).toBe("CREATED");
    expect(payment?.gatewayPaymentId).toBeNull();

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.paymentStatus).toBe("PENDING");
    expect(order?.status).toBe("PLACED");
  });

  it("should reject payment verification when the gateway currency does not match", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = "order_gateway_currency_mismatch";

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    const gatewayPaymentId = "pay_gateway_currency_mismatch";

    razorpayMocks.paymentsFetch.mockResolvedValue({
      id: gatewayPaymentId,
      order_id: gatewayOrderId,
      amount: 25100,
      currency: "USD",
      status: "captured",
    });

    const signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");

    // Act: verify payment.
    const verifyResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: signature,
      });

    // Assert: reject mismatched currency.
    expect(verifyResponse.status).toBe(409);
    expect(verifyResponse.body.success).toBe(false);

    const payment = await prisma.payment.findFirst({
      where: { orderId },
    });

    expect(payment?.status).toBe("CREATED");
    expect(payment?.gatewayPaymentId).toBeNull();

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.paymentStatus).toBe("PENDING");
    expect(order?.status).toBe("PLACED");
  });

  it("should reject a payment belonging to a different Razorpay order", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = "order_gateway_wrong_payment_order";

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    const gatewayPaymentId = "pay_gateway_wrong_order";

    // Simulate a payment linked to a different gateway order.
    razorpayMocks.paymentsFetch.mockResolvedValue({
      id: gatewayPaymentId,
      order_id: "order_someone_elses",
      amount: 25100,
      currency: "INR",
      status: "captured",
    });

    const signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");

    // Act: verify payment.
    const verifyResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: signature,
      });

    // Assert: reject the unrelated payment.
    expect(verifyResponse.status).toBe(409);
    expect(verifyResponse.body.success).toBe(false);

    const payment = await prisma.payment.findFirst({
      where: { orderId },
    });

    expect(payment?.status).toBe("CREATED");
    expect(payment?.gatewayPaymentId).toBeNull();

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.paymentStatus).toBe("PENDING");
    expect(order?.status).toBe("PLACED");
  });

  it("should reject a payment belonging to a different Razorpay order", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = "order_gateway_wrong_payment_order";

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    const gatewayPaymentId = "pay_gateway_wrong_order";

    // Simulate a payment linked to a different gateway order.
    razorpayMocks.paymentsFetch.mockResolvedValue({
      id: gatewayPaymentId,
      order_id: "order_someone_elses",
      amount: 25100,
      currency: "INR",
      status: "captured",
    });

    const signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");

    // Act: verify payment.
    const verifyResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: signature,
      });

    // Assert: reject the unrelated payment.
    expect(verifyResponse.status).toBe(409);
    expect(verifyResponse.body.success).toBe(false);

    const payment = await prisma.payment.findFirst({
      where: { orderId },
    });

    expect(payment?.status).toBe("CREATED");
    expect(payment?.gatewayPaymentId).toBeNull();

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.paymentStatus).toBe("PENDING");
    expect(order?.status).toBe("PLACED");
  });

  it("should process repeated verification of the same payment idempotently", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = "order_gateway_idempotency_test";
    const gatewayPaymentId = "pay_gateway_idempotency_test";

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    razorpayMocks.paymentsFetch.mockResolvedValue({
      id: gatewayPaymentId,
      order_id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      status: "captured",
    });

    const signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");

    const payload = {
      razorpay_order_id: gatewayOrderId,
      razorpay_payment_id: gatewayPaymentId,
      razorpay_signature: signature,
    };

    // Act: verify the same payment twice.
    const firstResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(payload);

    const secondResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(payload);

    // Assert: both requests succeed.
    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);

    expect(firstResponse.body.data.alreadyProcessed).toBe(false);
    expect(secondResponse.body.data.alreadyProcessed).toBe(true);

    // Only one payment record exists.
    const payments = await prisma.payment.findMany({
      where: { orderId },
    });

    expect(payments).toHaveLength(1);

    expect(payments[0]).toMatchObject({
      gatewayPaymentId,
      status: "CAPTURED",
    });

    // Order remains PAID and PLACED.
    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(updatedOrder?.paymentStatus).toBe("PAID");
    expect(updatedOrder?.status).toBe("PLACED");
  });

  it("should handle concurrent verification of the same payment safely", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = "order_gateway_concurrent_test";
    const gatewayPaymentId = "pay_gateway_concurrent_test";

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    razorpayMocks.paymentsFetch.mockResolvedValue({
      id: gatewayPaymentId,
      order_id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      status: "captured",
    });

    const signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");

    const payload = {
      razorpay_order_id: gatewayOrderId,
      razorpay_payment_id: gatewayPaymentId,
      razorpay_signature: signature,
    };

    // Act: send both verification requests concurrently.
    const [firstResponse, secondResponse] = await Promise.all([
      request(app)
        .post("/api/payment/verify")
        .set("Authorization", `Bearer ${customerToken}`)
        .send(payload),

      request(app)
        .post("/api/payment/verify")
        .set("Authorization", `Bearer ${customerToken}`)
        .send(payload),
    ]);

    // Assert: both requests should succeed.
    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);

    const alreadyProcessedValues = [
      firstResponse.body.data.alreadyProcessed,
      secondResponse.body.data.alreadyProcessed,
    ].sort();

    expect(alreadyProcessedValues).toEqual([false, true]);

    // Only one payment record exists.
    const payments = await prisma.payment.findMany({
      where: { orderId },
    });

    expect(payments).toHaveLength(1);

    expect(payments[0]).toMatchObject({
      gatewayPaymentId,
      status: "CAPTURED",
    });

    // Order must remain PAID.
    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(updatedOrder?.paymentStatus).toBe("PAID");
    expect(updatedOrder?.status).toBe("PLACED");
  });

  it("should prevent another customer from verifying someone else's payment", async () => {
    // Arrange: first customer creates an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      });

    expect(orderResponse.status).toBe(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = "order_gateway_ownership_test";
    const gatewayPaymentId = "pay_gateway_ownership_test";

    razorpayMocks.ordersCreate.mockResolvedValue({
      id: gatewayOrderId,
      amount: 25100,
      currency: "INR",
      receipt: expect.any(String),
    });

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(paymentOrderResponse.status).toBe(200);

    const signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");

    // Act: second customer attempts to verify the first customer's payment.
    const verifyResponse = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${secondCustomerToken}`)
      .send({
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: signature,
      });

    // Assert: payment must not be accessible to another customer.
    expect(verifyResponse.status).toBe(404);
    expect(verifyResponse.body.success).toBe(false);

    // Gateway must not be queried for an unauthorized customer's request.
    expect(razorpayMocks.paymentsFetch).not.toHaveBeenCalled();

    // Original payment must remain unchanged.
    const payment = await prisma.payment.findFirst({
      where: { orderId },
    });

    expect(payment?.status).toBe("CREATED");
    expect(payment?.gatewayPaymentId).toBeNull();

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(order?.paymentStatus).toBe("PENDING");
  });

  it("should process a captured Razorpay webhook and mark the order as PAID", async () => {
    // Arrange: create a real ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      })
      .expect(201);

    const orderId = orderResponse.body.data.id;

    const gatewayOrderId = `order_gateway_webhook_${randomUUID()}`;

    // Mock Razorpay order creation.
    razorpayMocks.ordersCreate.mockImplementation(async (input) => ({
      id: gatewayOrderId,
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt,
    }));

    // Create the internal payment attempt.
    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    const paymentId = paymentOrderResponse.body.data.paymentId;

    // Prepare a captured Razorpay payment event.
    const gatewayPaymentId = `pay_gateway_webhook_${randomUUID()}`;
    const eventId = `evt_webhook_captured_${randomUUID()}`;

    webhookEventIds.push(eventId);

    const payload = {
      payment: {
        entity: {
          id: gatewayPaymentId,
          order_id: gatewayOrderId,
          amount: 25100,
          currency: "INR",
          status: "captured",
        },
      },
    };

    // Act: process the webhook event through the real service.
    const result = await processRazorpayWebhookEvent({
      eventId,
      event: "payment.captured",
      payload,
    });

    // Assert: webhook was processed.
    expect(result).toMatchObject({
      duplicate: false,
      status: "PROCESSED",
    });

    const duplicateResult = await processRazorpayWebhookEvent({
      eventId,
      event: "payment.captured",
      payload,
    });

    // The second delivery must be recognized as a duplicate.
    expect(duplicateResult).toMatchObject({
      duplicate: true,
      status: "DUPLICATE",
    });

    // Assert: payment attempt was updated in PostgreSQL.
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: paymentId },
    });

    expect(payment).toMatchObject({
      orderId,
      gatewayOrderId,
      gatewayPaymentId,
      amountPaise: 25100,
      currency: "INR",
      status: "CAPTURED",
    });

    // Assert: order payment status was updated.
    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(order.paymentStatus).toBe("PAID");

    // Payment confirmation must not change delivery status.
    expect(order.status).toBe("PLACED");

    // Assert: webhook event was persisted.
    const webhookEvent = await prisma.razorpayWebhookEvent.findUniqueOrThrow({
      where: { eventId },
    });

    expect(webhookEvent).toMatchObject({
      eventId,
      event: "payment.captured",
      status: "PROCESSED",
    });

    expect(webhookEvent.processedAt).toBeInstanceOf(Date);

    // Only one webhook event should exist for this event ID.
    const webhookEventCount = await prisma.razorpayWebhookEvent.count({
      where: { eventId },
    });

    expect(webhookEventCount).toBe(1);
  });

  it("should process a failed Razorpay webhook without changing order payment status", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      })
      .expect(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = `order_gateway_failed_${randomUUID()}`;

    razorpayMocks.ordersCreate.mockImplementation(async (input) => ({
      id: gatewayOrderId,
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt,
    }));

    // Create the payment attempt.
    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    const paymentId = paymentOrderResponse.body.data.paymentId;

    const eventId = `evt_webhook_failed_${randomUUID()}`;
    webhookEventIds.push(eventId);

    const payload = {
      payment: {
        entity: {
          id: `pay_gateway_failed_${randomUUID()}`,
          order_id: gatewayOrderId,
          amount: 25100,
          currency: "INR",
          status: "failed",
          error_code: "BAD_REQUEST_ERROR",
          error_description: "Payment declined",
        },
      },
    };

    // Act: process the failed webhook.
    const result = await processRazorpayWebhookEvent({
      eventId,
      event: "payment.failed",
      payload,
    });

    expect(result).toMatchObject({
      duplicate: false,
      status: "PROCESSED",
    });

    // Verify the payment attempt.
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: paymentId },
    });

    expect(payment.status).toBe("FAILED");
    expect(payment.failureCode).toBe("BAD_REQUEST_ERROR");
    expect(payment.failureDescription).toBe("Payment declined");

    // Verify the order remains unpaid and placed.
    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(order.paymentStatus).toBe("PENDING");
    expect(order.status).toBe("PLACED");

    // Verify the webhook event was persisted.
    const webhookEvent = await prisma.razorpayWebhookEvent.findUniqueOrThrow({
      where: { eventId },
    });

    expect(webhookEvent.status).toBe("PROCESSED");
  });

  it("should ignore a late failed webhook after payment capture", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      })
      .expect(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = `order_gateway_late_${randomUUID()}`;

    razorpayMocks.ordersCreate.mockImplementation(async (input) => ({
      id: gatewayOrderId,
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt,
    }));

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    const paymentId = paymentOrderResponse.body.data.paymentId;

    const gatewayPaymentId = `pay_gateway_late_${randomUUID()}`;

    const capturedEventId = `evt_captured_${randomUUID()}`;
    const failedEventId = `evt_failed_${randomUUID()}`;

    webhookEventIds.push(capturedEventId, failedEventId);

    const capturedPayload = {
      payment: {
        entity: {
          id: gatewayPaymentId,
          order_id: gatewayOrderId,
          amount: 25100,
          currency: "INR",
          status: "captured",
        },
      },
    };

    const failedPayload = {
      payment: {
        entity: {
          id: gatewayPaymentId,
          order_id: gatewayOrderId,
          amount: 25100,
          currency: "INR",
          status: "failed",
          error_code: "PAYMENT_ERROR",
          error_description: "Late failure event",
        },
      },
    };

    // First, process the captured event.
    const capturedResult = await processRazorpayWebhookEvent({
      eventId: capturedEventId,
      event: "payment.captured",
      payload: capturedPayload,
    });

    expect(capturedResult.status).toBe("PROCESSED");

    // Then, process the delayed failed event.
    const failedResult = await processRazorpayWebhookEvent({
      eventId: failedEventId,
      event: "payment.failed",
      payload: failedPayload,
    });

    expect(failedResult.status).toBe("IGNORED");

    // Verify the captured payment was not downgraded.
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: paymentId },
    });

    expect(payment.status).toBe("CAPTURED");
    expect(payment.gatewayPaymentId).toBe(gatewayPaymentId);

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(order.paymentStatus).toBe("PAID");

    const failedEvent = await prisma.razorpayWebhookEvent.findUniqueOrThrow({
      where: { eventId: failedEventId },
    });

    expect(failedEvent.status).toBe("IGNORED");
  });

  it("should reject a captured webhook with an incorrect amount", async () => {
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      })
      .expect(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = `order_gateway_mismatch_${randomUUID()}`;

    razorpayMocks.ordersCreate.mockImplementation(async (input) => ({
      id: gatewayOrderId,
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt,
    }));

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    const paymentId = paymentOrderResponse.body.data.paymentId;

    const eventId = `evt_webhook_mismatch_${randomUUID()}`;
    webhookEventIds.push(eventId);

    const payload = {
      payment: {
        entity: {
          id: `pay_gateway_mismatch_${randomUUID()}`,
          order_id: gatewayOrderId,
          amount: 99999,
          currency: "INR",
          status: "captured",
        },
      },
    };

    await expect(
      processRazorpayWebhookEvent({
        eventId,
        event: "payment.captured",
        payload,
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
    });

    // Payment must remain unchanged.
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: paymentId },
    });

    expect(payment.status).toBe("CREATED");
    expect(payment.gatewayPaymentId).toBeNull();

    // Order must remain unpaid.
    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(order.paymentStatus).toBe("PENDING");

    // Failed transaction must not leave a processed webhook event.
    const webhookEvent = await prisma.razorpayWebhookEvent.findUnique({
      where: { eventId },
    });

    expect(webhookEvent).toBeNull();
  });

  it("should mark a captured payment as REVIEW_REQUIRED when its order was cancelled", async () => {
    // Arrange: create a real ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      })
      .expect(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = `order_gateway_cancelled_${randomUUID()}`;

    razorpayMocks.ordersCreate.mockImplementation(async (input) => ({
      id: gatewayOrderId,
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt,
    }));

    // Create the internal payment attempt.
    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    const paymentId = paymentOrderResponse.body.data.paymentId;

    // Cancel the order before the payment capture webhook arrives.
    await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        reason: "Customer changed their mind",
      })
      .expect(200);

    // Prepare a genuine captured payment event.
    const gatewayPaymentId = `pay_gateway_cancelled_${randomUUID()}`;
    const eventId = `evt_webhook_cancelled_${randomUUID()}`;

    webhookEventIds.push(eventId);

    const payload = {
      payment: {
        entity: {
          id: gatewayPaymentId,
          order_id: gatewayOrderId,
          amount: 25100,
          currency: "INR",
          status: "captured",
        },
      },
    };

    // Act: process the captured payment webhook.
    const result = await processRazorpayWebhookEvent({
      eventId,
      event: "payment.captured",
      payload,
    });

    // Assert: payment is captured, but requires reconciliation.
    expect(result).toMatchObject({
      duplicate: false,
      status: "REVIEW_REQUIRED",
    });

    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: paymentId },
    });

    expect(payment).toMatchObject({
      orderId,
      gatewayOrderId,
      gatewayPaymentId,
      status: "CAPTURED",
    });

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(order.status).toBe("CANCELLED");
    expect(order.paymentStatus).toBe("PENDING");

    const webhookEvent = await prisma.razorpayWebhookEvent.findUniqueOrThrow({
      where: { eventId },
    });

    expect(webhookEvent.status).toBe("REVIEW_REQUIRED");
    expect(webhookEvent.processedAt).toBeInstanceOf(Date);
  });

  it("should preserve an unexpected second captured payment ID for the same attempt", async () => {
    // Arrange: create an ONLINE order.
    const orderResponse = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        addressId,
        paymentMethod: "ONLINE",
      })
      .expect(201);

    const orderId = orderResponse.body.data.id;
    const gatewayOrderId = `order_same_attempt_${randomUUID()}`;

    razorpayMocks.ordersCreate.mockImplementation(async (input) => ({
      id: gatewayOrderId,
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt,
    }));

    const paymentOrderResponse = await request(app)
      .post(`/api/payment/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    const paymentId = paymentOrderResponse.body.data.paymentId;

    const firstGatewayPaymentId = `pay_first_${randomUUID()}`;
    const secondGatewayPaymentId = `pay_second_${randomUUID()}`;

    const firstEventId = `evt_first_capture_${randomUUID()}`;
    const secondEventId = `evt_second_capture_${randomUUID()}`;

    webhookEventIds.push(firstEventId, secondEventId);

    const createPayload = (gatewayPaymentId: string) => ({
      payment: {
        entity: {
          id: gatewayPaymentId,
          order_id: gatewayOrderId,
          amount: 25100,
          currency: "INR",
          status: "captured",
        },
      },
    });

    // First captured payment.
    const firstResult = await processRazorpayWebhookEvent({
      eventId: firstEventId,
      event: "payment.captured",
      payload: createPayload(firstGatewayPaymentId),
    });

    expect(firstResult.status).toBe("PROCESSED");

    // Unexpected second captured payment against the same attempt.
    const secondResult = await processRazorpayWebhookEvent({
      eventId: secondEventId,
      event: "payment.captured",
      payload: createPayload(secondGatewayPaymentId),
    });

    expect(secondResult).toMatchObject({
      duplicate: false,
      status: "REVIEW_REQUIRED",
    });

    // The original payment ID must never be overwritten.
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: paymentId },
    });

    expect(payment).toMatchObject({
      status: "CAPTURED",
      gatewayPaymentId: firstGatewayPaymentId,
    });

    // The unexpected charge details must be preserved on its webhook event.
    const secondEvent = await prisma.razorpayWebhookEvent.findUniqueOrThrow({
      where: { eventId: secondEventId },
    });

    expect(secondEvent).toMatchObject({
      eventId: secondEventId,
      status: "REVIEW_REQUIRED",
      gatewayPaymentId: secondGatewayPaymentId,
      gatewayOrderId,
      amountPaise: 25100,
      currency: "INR",
    });

    expect(secondEvent.processedAt).toBeInstanceOf(Date);

    // The original order remains paid.
    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    expect(order.paymentStatus).toBe("PAID");
    expect(order.status).toBe("PLACED");
  });
});
