
import { randomUUID } from "node:crypto";

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("Address integration", () => {
  const customerEmail = `address-customer-${randomUUID()}@test.com`;
  const anotherCustomerEmail = `another-address-customer-${randomUUID()}@test.com`;
  const password = "TestPassword123!";

  let customerToken: string;
  let anotherCustomerToken: string;

  let customerId: string;
  let anotherCustomerId: string;

  const addressInput = {
    label: "Home",
    recipientName: "Address Test Customer",
    phone: "+919876543210",
    addressLine1: "123 Main Street",
    addressLine2: "Near City Center",
    city: "Thiruvananthapuram",
    state: "Kerala",
    postalCode: "695001",
    country: "India",
    isDefault: true,
  };

  beforeAll(async () => {
    await prisma.$connect();

    // Register first customer.
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Address Test Customer",
        email: customerEmail,
        password,
      })
      .expect(201);

    // Register second customer.
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Another Address Customer",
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
  });

  beforeEach(async () => {
    // Keep each test independent.
    await prisma.address.deleteMany({
      where: {
        userId: {
          in: [customerId, anotherCustomerId],
        },
      },
    });
  });

  afterAll(async () => {
    // Delete dependent address records first.
    await prisma.address.deleteMany({
      where: {
        userId: {
          in: [customerId, anotherCustomerId],
        },
      },
    });

    await prisma.user.deleteMany({
      where: {
        email: {
          in: [customerEmail, anotherCustomerEmail],
        },
      },
    });

    await prisma.$disconnect();
  });

  it("should reject address access without an access token", async () => {
    const response = await request(app)
      .get("/api/address")
      .expect(401);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Authentication required");
  });

  it("should return an empty address list for a customer", async () => {
    const response = await request(app)
      .get("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual([]);
  });

  it("should reject invalid address data", async () => {
    const response = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        ...addressInput,
        phone: "invalid-phone",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should create an address and persist it in the database", async () => {
    const response = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(addressInput)
      .expect(201);

    expect(response.body.success).toBe(true);

    expect(response.body.data).toMatchObject({
      userId: customerId,
      label: "Home",
      recipientName: "Address Test Customer",
      phone: "+919876543210",
      city: "Thiruvananthapuram",
      isDefault: true,
    });

    // Verify actual database persistence.
    const savedAddress = await prisma.address.findUnique({
      where: {
        id: response.body.data.id,
      },
    });

    expect(savedAddress).not.toBeNull();

    expect(savedAddress).toMatchObject({
      userId: customerId,
      recipientName: "Address Test Customer",
      phone: "+919876543210",
      isDefault: true,
    });
  });
});
