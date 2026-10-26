import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import {
  AuthServiceError,
  loginUser,
  registerUser,
  refreshAuthenticatedSession,
} from "./auth.services.js";
import { argon2id } from "argon2";

const mocks = vi.hoisted(() => ({
  prisma: {
    $transaction: vi.fn(),

    user: {
      findUnique: vi.fn(),
    },
    refreshSession: {
      create: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  },
  hash: vi.fn(),
  verify: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: mocks.prisma,
}));

vi.mock("argon2", () => ({
  default: {
    argon2id: 2,
    hash: mocks.hash,
    verify: mocks.verify,
  },
}));

vi.mock("./auth.tokens.js", () => ({
  createAccessToken: vi.fn(() => "test-access-token"),
  createRefreshToken: vi.fn(() => "test-refresh-token"),
  getRefreshTokenExpiry: vi.fn(() => new Date("2030-01-01T00:00:00.000Z")),
  hashRefreshToken: vi.fn(() => "hashed-refresh-token"),
}));

const safeUser = {
  id: "user-123",
  name: "Test User",
  email: "test@example.com",
  role: "CUSTOMER" as const,
  emailVerified: false,
};

describe("Authentication services", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.hash.mockResolvedValue("hashed-password");
    mocks.verify.mockResolvedValue(false);
  });

  describe("registerUser", () => {
    it("should create a user and an authenticated session", async () => {
      const tx = {
        user: {
          create: vi.fn().mockResolvedValue(safeUser),
        },
        refreshSession: {
          create: vi.fn().mockResolvedValue({
            id: "session-123",
          }),
        },
      };

      mocks.hash.mockResolvedValue("hashed-password");

      mocks.prisma.$transaction.mockImplementation(async (callback) =>
        callback(tx),
      );

      const result = await registerUser({
        name: "Test User",
        email: "test@example.com",
        password: "StrongPass123",
      });

      expect(mocks.hash).toHaveBeenCalledWith(
        "StrongPass123",
        expect.objectContaining({ type: expect.any(Number) }),
      );

      expect(tx.user.create).toHaveBeenCalled();

      expect(tx.refreshSession.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: safeUser.id,
          tokenHash: "hashed-refresh-token",
          expiresAt: expect.any(Date),
        }),
      });

      // Both writes must use the transaction client.
      expect(mocks.prisma.refreshSession.create).not.toHaveBeenCalled();

      expect(result.user).toEqual(safeUser);
      expect(result.accessToken).toBe("test-access-token");
      expect(result.refreshToken).toBe("test-refresh-token");
    });

    it("should reject if refresh-session creation fails", async () => {
      const tx = {
        user: {
          create: vi.fn().mockResolvedValue(safeUser),
        },
        refreshSession: {
          create: vi
            .fn()
            .mockRejectedValue(new Error("Session creation failed")),
        },
      };

      mocks.prisma.$transaction.mockImplementation(async (callback) =>
        callback(tx),
      );

      await expect(
        registerUser({
          name: "Test User",
          email: "test@example.com",
          password: "StrongPass123",
        }),
      ).rejects.toThrow("Session creation failed");

      expect(tx.user.create).toHaveBeenCalledTimes(1);
      expect(tx.refreshSession.create).toHaveBeenCalledTimes(1);
    });

    it("should return a conflict error for a duplicate email", async () => {
      const duplicateEmailError = new Prisma.PrismaClientKnownRequestError(
        "Unique constraint failed",
        {
          code: "P2002",
          clientVersion: "test",
        },
      );

      mocks.hash.mockResolvedValue("hashed-password");
      mocks.prisma.$transaction.mockRejectedValue(duplicateEmailError);

      await expect(
        registerUser({
          name: "Test User",
          email: "test@example.com",
          password: "StrongPass123",
        }),
      ).rejects.toMatchObject({
        message: "An account with this email already exists",
        statusCode: 409,
      });

      expect(mocks.prisma.refreshSession.create).not.toHaveBeenCalled();
    });
  });

  describe("loginUser", () => {
    it("should reject an unknown email", async () => {
      mocks.prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        loginUser({
          email: "unknown@example.com",
          password: "StrongPass123",
        }),
      ).rejects.toMatchObject({
        message: "Invalid email or password",
        statusCode: 401,
      });

      expect(mocks.verify).not.toHaveBeenCalled();
      expect(mocks.prisma.refreshSession.create).not.toHaveBeenCalled();
    });

    it("should reject an incorrect password", async () => {
      mocks.prisma.user.findUnique.mockResolvedValue({
        ...safeUser,
        passwordHash: "stored-password-hash",
      });

      mocks.verify.mockResolvedValue(false);

      await expect(
        loginUser({
          email: "test@example.com",
          password: "WrongPassword123",
        }),
      ).rejects.toMatchObject({
        message: "Invalid email or password",
        statusCode: 401,
      });

      expect(mocks.verify).toHaveBeenCalledWith(
        "stored-password-hash",
        "WrongPassword123",
      );

      expect(mocks.prisma.refreshSession.create).not.toHaveBeenCalled();
    });
  });
});

describe("refreshAuthenticatedSession", () => {
  const rawToken = "old-refresh-token";

  const existingSession = {
    id: "session-old",
    userId: safeUser.id,
    tokenHash: "hashed-refresh-token",
    revokedAt: null,
    expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    user: {
      ...safeUser,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
  };

  it("should reject an unknown refresh token", async () => {
    mocks.prisma.refreshSession.findUnique.mockResolvedValue(null);

    await expect(refreshAuthenticatedSession(rawToken)).rejects.toMatchObject({
      message: "Invalid refresh token",
      statusCode: 401,
    });

    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("should reject a revoked refresh token", async () => {
    mocks.prisma.refreshSession.findUnique.mockResolvedValue({
      ...existingSession,
      revokedAt: new Date(),
    });

    await expect(refreshAuthenticatedSession(rawToken)).rejects.toMatchObject({
      message: "Invalid refresh token",
      statusCode: 401,
    });

    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("should reject an expired refresh token", async () => {
    mocks.prisma.refreshSession.findUnique.mockResolvedValue({
      ...existingSession,
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    });

    await expect(refreshAuthenticatedSession(rawToken)).rejects.toMatchObject({
      message: "Invalid refresh token",
      statusCode: 401,
    });

    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("should rotate a valid refresh token", async () => {
    mocks.prisma.refreshSession.findUnique.mockResolvedValue(existingSession);

    const tx = {
      refreshSession: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({ id: "session-new" }),
      },
    };

    mocks.prisma.$transaction.mockImplementation(async (callback) =>
      callback(tx),
    );

    const result = await refreshAuthenticatedSession(rawToken);

    expect(tx.refreshSession.updateMany).toHaveBeenCalledWith({
      where: {
        id: "session-old",
        revokedAt: null,
        expiresAt: { gt: expect.any(Date) },
      },
      data: {
        revokedAt: expect.any(Date),
      },
    });

    expect(tx.refreshSession.create).toHaveBeenCalled();
    expect(result.user).toEqual(existingSession.user);
    expect(result.accessToken).toBe("test-access-token");
    expect(result.refreshToken).toBe("test-refresh-token");
  });

  it("should reject rotation if another request already revoked the session", async () => {
    mocks.prisma.refreshSession.findUnique.mockResolvedValue(existingSession);

    const tx = {
      refreshSession: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn(),
      },
    };

    mocks.prisma.$transaction.mockImplementation(async (callback) =>
      callback(tx),
    );

    await expect(refreshAuthenticatedSession(rawToken)).rejects.toMatchObject({
      message: "Invalid or expired refresh token",
      statusCode: 401,
    });

    expect(tx.refreshSession.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.refreshSession.create).not.toHaveBeenCalled();
  });
});
