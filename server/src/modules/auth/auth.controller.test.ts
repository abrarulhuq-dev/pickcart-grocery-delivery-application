import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const mocks = vi.hoisted(() => ({
  refreshAuthenticatedSession: vi.fn(),
  hashRefreshToken: vi.fn(),
  updateMany: vi.fn(),
  googleLoginUser: vi.fn(),
  registerUser: vi.fn(),
  loginUser: vi.fn(),
}));

vi.mock("./auth.services.js", () => ({
  refreshAuthenticatedSession: mocks.refreshAuthenticatedSession,
  registerUser: mocks.registerUser,
  loginUser: mocks.loginUser,
  googleLoginUser: mocks.googleLoginUser,
  createAuthenticatedSession: vi.fn(),
  AuthServiceError: class AuthServiceError extends Error {
    statusCode: number;

    constructor(message: string, statusCode: number) {
      super(message);
      this.name = "AuthServiceError";
      this.statusCode = statusCode;
    }
  },
}));

vi.mock("./auth.tokens.js", () => ({
  hashRefreshToken: mocks.hashRefreshToken,
  REFRESH_TOKEN_TTL_MS: 7 * 24 * 60 * 60 * 1000,
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    refreshSession: {
      updateMany: mocks.updateMany,
    },
  },
}));

import app from "../../app.js";
import { AppError } from "../../utils/AppError.js";

describe("Auth refresh and logout controllers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers a user and sets a secure refresh cookie", async () => {
    mocks.registerUser.mockResolvedValue({
      user: {
        id: "user-123",
        name: "Test User",
        email: "test@example.com",
        role: "CUSTOMER",
      },
      accessToken: "new-access-token",
      refreshToken: "new-refresh-token",
    });

    const response = await request(app)
      .post("/api/auth/register")
      .set("User-Agent", "PickCart-Test/1.0")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "StrongPassword123!",
      });

    expect(response.status).toBe(201);

    expect(mocks.registerUser).toHaveBeenCalledWith(
      {
        name: "Test User",
        email: "test@example.com",
        password: "StrongPassword123!",
      },
      expect.objectContaining({
        useragent: "PickCart-Test/1.0",
      }),
    );

    expect(response.body).toMatchObject({
      success: true,
      message: "Account created successfully",
      data: {
        user: {
          id: "user-123",
          email: "test@example.com",
        },
        accessToken: "new-access-token",
      },
    });

    const cookies = response.headers["set-cookie"];
    const cookieHeader = Array.isArray(cookies)
      ? cookies.join("; ")
      : String(cookies ?? "");

    expect(cookieHeader).toContain("refreshToken=new-refresh-token");
    expect(cookieHeader.toLowerCase()).toContain("httponly");
    expect(cookieHeader.toLowerCase()).toContain("path=/api/auth");
  });

  it("rejects invalid registration data without calling the service", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "not-an-email",
      password: "123",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid registeration data");
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "name" }),
        expect.objectContaining({ field: "email" }),
        expect.objectContaining({ field: "password" }),
      ]),
    );

    expect(mocks.registerUser).not.toHaveBeenCalled();
  });

  it("forwards duplicate-email registration errors to the error handler", async () => {
    mocks.registerUser.mockRejectedValue(
      new AppError("An account with this email already exists", 409),
    );

    const response = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "existing@example.com",
      password: "StrongPassword123!",
    });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      success: false,
      message: "An account with this email already exists",
    });
  });

  it("logs in a user and sets the refresh cookie", async () => {
    mocks.loginUser.mockResolvedValue({
      user: {
        id: "user-123",
        name: "Test User",
        email: "test@example.com",
        role: "CUSTOMER",
      },
      accessToken: "login-access-token",
      refreshToken: "login-refresh-token",
    });

    const response = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "PickCart-Test/1.0")
      .send({
        email: "test@example.com",
        password: "StrongPassword123!",
      });

    expect(response.status).toBe(200);

    expect(mocks.loginUser).toHaveBeenCalledWith(
      {
        email: "test@example.com",
        password: "StrongPassword123!",
      },
      expect.objectContaining({
        useragent: "PickCart-Test/1.0",
      }),
    );

    expect(response.body).toMatchObject({
      success: true,
      message: "Login successful",
      data: {
        user: {
          id: "user-123",
          email: "test@example.com",
        },
        accessToken: "login-access-token",
      },
    });

    const cookies = response.headers["set-cookie"];
    const cookieHeader = Array.isArray(cookies)
      ? cookies.join("; ")
      : String(cookies ?? "");

    expect(cookieHeader).toContain("refreshToken=login-refresh-token");
    expect(cookieHeader.toLowerCase()).toContain("httponly");
    expect(cookieHeader.toLowerCase()).toContain("path=/api/auth");
  });

  it("rejects invalid login data without calling the service", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "not-an-email",
      password: "",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid login data");
    expect(mocks.loginUser).not.toHaveBeenCalled();
  });

  it("rejects refresh when the cookie is missing", async () => {
    const response = await request(app).post("/api/auth/refresh");

    expect(response.status).toBe(401);
    expect(String(response.headers["set-cookie"])).toContain("refreshToken=");
    expect(mocks.refreshAuthenticatedSession).not.toHaveBeenCalled();
  });

  it("rejects an invalid refresh token and clears the cookie", async () => {
    mocks.refreshAuthenticatedSession.mockRejectedValue(
      new AppError("Invalid refresh token", 401),
    );

    const response = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", "refreshToken=invalid-token");

    console.log("Response headers:", response.headers["set-cookie"]); // Debugging line

    expect(response.status).toBe(401);
    const setCookie = String(response.headers["set-cookie"]);

    expect(setCookie).toContain("refreshToken=");
    expect(setCookie.toLowerCase()).toContain("expires=");
  });

  it("revokes a refresh session during logout", async () => {
    mocks.hashRefreshToken.mockReturnValue("hashed-refresh-token");
    mocks.updateMany.mockResolvedValue({ count: 1 });

    const response = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", "refreshToken=valid-refresh-token");

    expect(response.status).toBe(200);
    expect(mocks.hashRefreshToken).toHaveBeenCalledWith("valid-refresh-token");
    expect(mocks.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tokenHash: "hashed-refresh-token",
          revokedAt: null,
        }),
      }),
    );
    expect(String(response.headers["set-cookie"])).toContain("refreshToken=");
  });

  it("allows logout when no refresh cookie is present", async () => {
    const response = await request(app).post("/api/auth/logout");

    expect(response.status).toBe(200);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("rotates the refresh token and returns a new access token", async () => {
    mocks.refreshAuthenticatedSession.mockResolvedValue({
      user: {
        id: "user-123",
        name: "Test User",
        email: "test@example.com",
        role: "CUSTOMER",
      },
      accessToken: "new-access-token",
      refreshToken: "new-refresh-token",
    });

    const response = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", "refreshToken=old-refresh-token")
      .set("User-Agent", "PickCart-Test/1.0");

    expect(response.status).toBe(200);

    expect(mocks.refreshAuthenticatedSession).toHaveBeenCalledWith(
      "old-refresh-token",
      expect.objectContaining({
        userAgent: expect.any(String),
      }),
    );

    expect(response.body).toMatchObject({
      success: true,
      data: {
        user: {
          id: "user-123",
          email: "test@example.com",
        },
        accessToken: "new-access-token",
      },
    });

    const cookies = response.headers["set-cookie"];
    const cookieHeader = Array.isArray(cookies)
      ? cookies.join("; ")
      : String(cookies ?? "");

    expect(cookieHeader).toContain("refreshToken=new-refresh-token");
    expect(cookieHeader.toLowerCase()).toContain("httponly");
    expect(cookieHeader.toLowerCase()).toContain("path=/api/auth");
  });

  it("rejects invalid Google login data without calling the service", async () => {
    const response = await request(app).post("/api/auth/google").send({});

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      message: "Invalid Google login data",
    });

    expect(mocks.googleLoginUser).not.toHaveBeenCalled();
  });

  it("logs in with Google and sets the refresh cookie", async () => {
    mocks.googleLoginUser.mockResolvedValue({
      user: {
        id: "google-user-123",
        name: "Google User",
        email: "google@example.com",
        role: "CUSTOMER",
      },
      accessToken: "google-access-token",
      refreshToken: "google-refresh-token",
    });

    const response = await request(app)
      .post("/api/auth/google")
      .set("User-Agent", "PickCart-Test/1.0")
      .send({
        idToken: "mock-google-id-token",
      });

    expect(response.status).toBe(200);

    expect(mocks.googleLoginUser).toHaveBeenCalledWith(
      { idToken: "mock-google-id-token" },
      expect.objectContaining({
        useragent: "PickCart-Test/1.0",
      }),
    );

    expect(response.body).toMatchObject({
      success: true,
      data: {
        user: {
          id: "google-user-123",
          email: "google@example.com",
        },
        accessToken: "google-access-token",
      },
    });

    const cookies = response.headers["set-cookie"];
    const cookieHeader = Array.isArray(cookies)
      ? cookies.join("; ")
      : String(cookies ?? "");

    expect(cookieHeader).toContain("refreshToken=google-refresh-token");
    expect(cookieHeader.toLowerCase()).toContain("httponly");
    expect(cookieHeader.toLowerCase()).toContain("path=/api/auth");
  });
});
