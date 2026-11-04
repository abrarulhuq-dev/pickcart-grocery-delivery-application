
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";

const mocks = vi.hoisted(() => ({
  VerifyAccessToken: vi.fn(),
}));

vi.mock("./auth.tokens.js", () => ({
  VerifyAccessToken: mocks.VerifyAccessToken,
}));

import { authenticate, authorizeRoles } from "./auth.middleware.js";

describe("authenticate middleware", () => {
  const createMocks = (authorization?: string) => {
    const req = {
      get: vi.fn((header: string) =>
        header.toLowerCase() === "authorization"
          ? authorization
          : undefined,
      ),
    } as unknown as Request;

    const res = {
      locals: {},
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    const next = vi.fn() as unknown as NextFunction;

    return { req, res, next };
  };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("should reject a missing authorization header", () => {
    const { req, res, next } = createMocks();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Authentication required",
    });
    expect(mocks.VerifyAccessToken).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject a malformed Bearer header", () => {
    const { req, res, next } = createMocks("BearerToken");

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(mocks.VerifyAccessToken).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject an invalid or expired access token", () => {
    mocks.VerifyAccessToken.mockImplementation(() => {
      throw new Error("Invalid token");
    });

    const { req, res, next } = createMocks("Bearer invalid-token");

    authenticate(req, res, next);

    expect(mocks.VerifyAccessToken).toHaveBeenCalledWith(
      "invalid-token",
    );
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("should authenticate a valid access token", () => {
    mocks.VerifyAccessToken.mockReturnValue({
      sub: "user-123",
      role: "CUSTOMER",
    });

    const { req, res, next } = createMocks("Bearer valid-token");

    authenticate(req, res, next);

    expect(mocks.VerifyAccessToken).toHaveBeenCalledWith(
      "valid-token",
    );
    expect(res.locals.auth).toEqual({
      userId: "user-123",
      role: "CUSTOMER",
    });
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("should accept the Bearer scheme case-insensitively", () => {
    mocks.VerifyAccessToken.mockReturnValue({
      sub: "user-123",
      role: "CUSTOMER",
    });

    const { req, res, next } = createMocks("bearer valid-token");

    authenticate(req, res, next);

    expect(mocks.VerifyAccessToken).toHaveBeenCalledWith(
      "valid-token",
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});



describe("authorizeRoles middleware", () => {
  const createResponse = (auth?: {
    userId: string;
    role: "CUSTOMER" | "ADMIN";
  }) => {
    const res = {
      locals: { auth },
      status: vi.fn(),
      json: vi.fn(),
    };

    res.status.mockReturnValue(res);
    res.json.mockReturnValue(res);

    return res;
  };

  it("allows an ADMIN user", () => {
    const req = {} as Request;
    const res = createResponse({
      userId: "admin-123",
      role: "ADMIN",
    });
    const next = vi.fn();

    authorizeRoles("ADMIN")(
      req,
      res as unknown as Response,
      next,
    );

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it("rejects a CUSTOMER user with 403", () => {
    const req = {} as Request;
    const res = createResponse({
      userId: "customer-123",
      role: "CUSTOMER",
    });
    const next = vi.fn();

    authorizeRoles("ADMIN")(
      req,
      res as unknown as Response,
      next,
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "You do not have permission to perform this action",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a missing authentication context with 401", () => {
    const req = {} as Request;
    const res = createResponse(undefined);
    const next = vi.fn();

    authorizeRoles("ADMIN")(
      req,
      res as unknown as Response,
      next,
    );

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Authentication required",
    });
    expect(next).not.toHaveBeenCalled();
  });
});
