import { describe, expect, it } from "vitest";
import request from 'supertest';
import app from "../../app.js";

describe("Auth module", () => {
  it("should reject registration with an invalid email", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "not-an-email",
      password: "StrongPass123",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("should reject a registration password shorter than 8 characters", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "test@example.com",
      password: "short",
    });

    expect(response.status).toBe(400);
  });

  it("should reject unknown fields during registration", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "test@example.com",
      password: "StrongPass123",
      isAdmin: true,
    });

    expect(response.status).toBe(400);
  });

  it("should reject login with missing credentials", async () => {
    const response = await request(app).post("/api/auth/login").send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("should reject Google login without an ID token", async () => {
    const response = await request(app).post("/api/auth/google").send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});


