
import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../../app.js";


const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  VerifyAccessToken: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    user: {
      findUnique: mocks.userFindUnique,
    },
  },
}));

vi.mock("../auth/auth.tokens.js", () => ({
  VerifyAccessToken: mocks.VerifyAccessToken,
  REFRESH_TOKEN_TTL_MS: 7 * 24 * 60 * 60 * 1000,
}));


describe("GET /api/users/me", () => {
  const safeUser = {
    id: "user-123",
    name: "Test User",
    email: "test@example.com",
    role: "CUSTOMER",
    avatar: null,
    emailVerified: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("should reject requests without an access token", async () => {
    const response = await request(app).get("/api/users/me");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      message: "Authentication required",
    });

    expect(mocks.VerifyAccessToken).not.toHaveBeenCalled();
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
  });

  it("should reject an invalid access token", async () => {
    mocks.VerifyAccessToken.mockImplementation(() => {
      throw new Error("Invalid token");
    });

    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", "Bearer invalid-token");

    expect(response.status).toBe(401);
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
  });

  it("should return the authenticated user's safe profile", async () => {
    mocks.VerifyAccessToken.mockReturnValue({
      sub: safeUser.id,
      role: safeUser.role,
    });

    mocks.userFindUnique.mockResolvedValue(safeUser);

    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: {
        id: safeUser.id,
        name: safeUser.name,
        email: safeUser.email,
        role: safeUser.role,
        avatar: null,
        emailVerified: false,
      },
    });

    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { id: safeUser.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        emailVerified: true,
        createdAt: true,
      },
    });

    expect(response.body.data).not.toHaveProperty("passwordHash");
  });

  it("should return 404 if the authenticated user no longer exists", async () => {
    mocks.VerifyAccessToken.mockReturnValue({
      sub: "deleted-user",
      role: "CUSTOMER",
    });

    mocks.userFindUnique.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      message: "User account no longer exists",
    });
  });

  it("should forward database errors to the error handler", async () => {
    mocks.VerifyAccessToken.mockReturnValue({
      sub: safeUser.id,
      role: safeUser.role,
    });

    mocks.userFindUnique.mockRejectedValue(
      new Error("Database connection failed"),
    );

    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(500);
  });
});
