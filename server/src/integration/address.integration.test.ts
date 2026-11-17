import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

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
    const response = await request(app).get("/api/address").expect(401);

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

  it("should automatically make the first address the default", async () => {
    const response = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        ...addressInput,
        isDefault: false,
      })
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data.isDefault).toBe(true);

    const addresses = await prisma.address.findMany({
      where: { userId: customerId },
    });

    expect(addresses).toHaveLength(1);
    expect(addresses[0].isDefault).toBe(true);
  });
  it("should keep the existing default when creating a non-default address", async () => {
    // Create the first address.
    const firstResponse = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(addressInput)
      .expect(201);

    const firstAddressId = firstResponse.body.data.id;

    // Create a second address without making it default.
    const secondResponse = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        ...addressInput,
        label: "Work",
        addressLine1: "456 Business Street",
        isDefault: false,
      })
      .expect(201);

    expect(secondResponse.body.data.isDefault).toBe(false);

    const addresses = await prisma.address.findMany({
      where: { userId: customerId },
    });

    expect(addresses).toHaveLength(2);

    const firstAddress = addresses.find(
      (address) => address.id === firstAddressId,
    );

    expect(firstAddress?.isDefault).toBe(true);
  });

  it("should replace the previous default when creating a new default address", async () => {
    const firstResponse = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(addressInput)
      .expect(201);

    const secondResponse = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        ...addressInput,
        label: "Work",
        addressLine1: "456 Business Street",
        isDefault: true,
      })
      .expect(201);

    expect(secondResponse.body.data.isDefault).toBe(true);

    const addresses = await prisma.address.findMany({
      where: { userId: customerId },
    });

    expect(addresses).toHaveLength(2);

    const defaults = addresses.filter((address) => address.isDefault);

    expect(defaults).toHaveLength(1);
    expect(defaults[0].id).toBe(secondResponse.body.data.id);
    expect(defaults[0].id).not.toBe(firstResponse.body.data.id);
  });

  it("should keep each customer's default address independent", async () => {
    const firstCustomerResponse = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(addressInput)
      .expect(201);

    const secondCustomerResponse = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .send({
        ...addressInput,
        recipientName: "Another Customer",
      })
      .expect(201);

    expect(firstCustomerResponse.body.data.isDefault).toBe(true);
    expect(secondCustomerResponse.body.data.isDefault).toBe(true);

    const addresses = await prisma.address.findMany({
      where: {
        userId: { in: [customerId, anotherCustomerId] },
        isDefault: true,
      },
    });

    expect(addresses).toHaveLength(2);
  });

  it("should return all addresses belonging to the customer", async () => {
    await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(addressInput)
      .expect(201);

    await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        ...addressInput,
        label: "Work",
        addressLine1: "456 Business Street",
        isDefault: false,
      })
      .expect(201);

    const response = await request(app)
      .get("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(2);

    expect(response.body.data[0].isDefault).toBe(true);
    expect(response.body.data[1].isDefault).toBe(false);
  });

  it("should return an address by ID", async () => {
    const created = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(addressInput)
      .expect(201);

    const addressId = created.body.data.id;

    const response = await request(app)
      .get(`/api/address/${addressId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.id).toBe(addressId);
    expect(response.body.data.userId).toBe(customerId);
  });

  it("should reject an invalid address ID", async () => {
    const response = await request(app)
      .get("/api/address/invalid-id")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should prevent another customer from accessing an address", async () => {
    const created = await request(app)
      .post("/api/address")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(addressInput)
      .expect(201);

    const addressId = created.body.data.id;

    await request(app)
      .get(`/api/address/${addressId}`)
      .set("Authorization", `Bearer ${anotherCustomerToken}`)
      .expect(404);
  });

it("should update an existing address", async () => {
  const created = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  const addressId = created.body.data.id;

  const response = await request(app)
    .patch(`/api/address/${addressId}`)
    .set("Authorization", `Bearer ${customerToken}`)
    .send({
      label: "Office",
      city: "Kochi",
    })
    .expect(200);

  expect(response.body.success).toBe(true);
  expect(response.body.data.label).toBe("Office");
  expect(response.body.data.city).toBe("Kochi");

  const savedAddress = await prisma.address.findUnique({
    where: { id: addressId },
  });

  expect(savedAddress?.label).toBe("Office");
  expect(savedAddress?.city).toBe("Kochi");
});

it("should reject an empty address update", async () => {
  const created = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  const response = await request(app)
    .patch(`/api/address/${created.body.data.id}`)
    .set("Authorization", `Bearer ${customerToken}`)
    .send({})
    .expect(400);

  expect(response.body.success).toBe(false);
});

it("should return 404 when updating an address belonging to another customer", async () => {
  const created = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  await request(app)
    .patch(`/api/address/${created.body.data.id}`)
    .set("Authorization", `Bearer ${anotherCustomerToken}`)
    .send({ label: "Updated" })
    .expect(404);
});

it("should unset the previous default when updating an address to default", async () => {
  const first = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  const second = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send({
      ...addressInput,
      label: "Work",
      addressLine1: "456 Business Street",
      isDefault: false,
    })
    .expect(201);

  const response = await request(app)
    .patch(`/api/address/${second.body.data.id}`)
    .set("Authorization", `Bearer ${customerToken}`)
    .send({ isDefault: true })
    .expect(200);

  expect(response.body.data.isDefault).toBe(true);

  const defaults = await prisma.address.findMany({
    where: { userId: customerId, isDefault: true },
  });

  expect(defaults).toHaveLength(1);
  expect(defaults[0].id).toBe(second.body.data.id);

  const previousAddress = await prisma.address.findUnique({
    where: { id: first.body.data.id },
  });

  expect(previousAddress?.isDefault).toBe(false);
});


it("should set an existing address as default", async () => {
  await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  const second = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send({
      ...addressInput,
      label: "Work",
      addressLine1: "456 Business Street",
      isDefault: false,
    })
    .expect(201);

  const response = await request(app)
    .patch(`/api/address/${second.body.data.id}/default`)
    .set("Authorization", `Bearer ${customerToken}`)
    .expect(200);

  expect(response.body.success).toBe(true);
  expect(response.body.data.isDefault).toBe(true);

  const defaults = await prisma.address.findMany({
    where: { userId: customerId, isDefault: true },
  });

  expect(defaults).toHaveLength(1);
  expect(defaults[0].id).toBe(second.body.data.id);
});

it("should return 404 when setting another customer's address as default", async () => {
  const created = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  await request(app)
    .patch(`/api/address/${created.body.data.id}/default`)
    .set("Authorization", `Bearer ${anotherCustomerToken}`)
    .expect(404);
});


it("should delete an address", async () => {
  const created = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  const addressId = created.body.data.id;

  const response = await request(app)
    .delete(`/api/address/${addressId}`)
    .set("Authorization", `Bearer ${customerToken}`)
    .expect(200);

  expect(response.body.success).toBe(true);

  const deletedAddress = await prisma.address.findUnique({
    where: { id: addressId },
  });

  expect(deletedAddress).toBeNull();
});

it("should promote the oldest remaining address when deleting the default", async () => {
  const first = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  const second = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send({
      ...addressInput,
      label: "Work",
      addressLine1: "456 Business Street",
      isDefault: false,
    })
    .expect(201);

  await request(app)
    .delete(`/api/address/${first.body.data.id}`)
    .set("Authorization", `Bearer ${customerToken}`)
    .expect(200);

  const remainingAddress = await prisma.address.findUnique({
    where: { id: second.body.data.id },
  });

  expect(remainingAddress).not.toBeNull();
  expect(remainingAddress?.isDefault).toBe(true);
});

it("should not change the default when deleting a non-default address", async () => {
  const first = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  const second = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send({
      ...addressInput,
      label: "Work",
      addressLine1: "456 Business Street",
      isDefault: false,
    })
    .expect(201);

  await request(app)
    .delete(`/api/address/${second.body.data.id}`)
    .set("Authorization", `Bearer ${customerToken}`)
    .expect(200);

  const remainingAddress = await prisma.address.findUnique({
    where: { id: first.body.data.id },
  });

  expect(remainingAddress?.isDefault).toBe(true);
});

it("should return 404 when deleting another customer's address", async () => {
  const created = await request(app)
    .post("/api/address")
    .set("Authorization", `Bearer ${customerToken}`)
    .send(addressInput)
    .expect(201);

  await request(app)
    .delete(`/api/address/${created.body.data.id}`)
    .set("Authorization", `Bearer ${anotherCustomerToken}`)
    .expect(404);
});

it("should return 404 when deleting a non-existent address", async () => {
  await request(app)
    .delete("/api/address/650e8400-e29b-41d4-a716-446655440000")
    .set("Authorization", `Bearer ${customerToken}`)
    .expect(404);
});

});
