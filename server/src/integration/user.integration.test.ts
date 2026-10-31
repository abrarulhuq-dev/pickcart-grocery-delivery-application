import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("Users integration", () => {
  const email = `users-${randomUUID()}@pickcart.test`;
  const password = "StrongPassword123!";

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    try {
      // Find the test user.
      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (user) {
        // Delete dependent refresh sessions first.
        await prisma.refreshSession.deleteMany({
          where: { userId: user.id },
        });

        // Delete the test user.
        await prisma.user.delete({
          where: { id: user.id },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it("returns the authenticated user's profile", async () => {
    // 1. Arrange: register a real user.
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Users Integration Test",
        email,
        password,
      });

    expect(registerResponse.statusCode).toBe(201);

    const accessToken = registerResponse.body.data.accessToken;

    expect(accessToken).toBeTypeOf("string");

    // 2. Act: request the current user's profile.
    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${accessToken}`);

    // 3. Assert: HTTP response.
    expect(response.statusCode).toBe(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data).toMatchObject({
      name: "Users Integration Test",
      email,
      role: "CUSTOMER",
      emailVerified: false,
    });

    // 4. Verify important fields are returned.
    expect(response.body.data.id).toBeTypeOf("string");
    expect(response.body.data.createdAt).toBeTruthy();

    // 5. Verify sensitive fields are NOT exposed.
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.body.data).not.toHaveProperty("accounts");
    expect(response.body.data).not.toHaveProperty("refreshSessions");

    // 6. Verify the user exists in PostgreSQL.
    const savedUser = await prisma.user.findUnique({
      where: { email },
    });

    expect(savedUser).not.toBeNull();
    expect(response.body.data.id).toBe(savedUser!.id);
  });

  it("rejects requests without an access token", async () => {
    // Act: request the profile without authentication.
    const response = await request(app).get("/api/users/me");

    // Assert: authentication middleware rejects the request.
    expect(response.statusCode).toBe(401);

    expect(response.body).toMatchObject({
      success: false,
      message: "Authentication required",
    });
  });

  it("rejects requests with an invalid access token", async () => {
    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", "Bearer invalid-access-token");

    expect(response.statusCode).toBe(401);

    expect(response.body).toMatchObject({
      success: false,
      message: "Authentication required",
    });
  });
});
