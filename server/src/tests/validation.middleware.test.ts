import { describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import z from "zod";
import { validateRequest } from "../middlewares/validation.middleware.js";

describe("validateRequest", () => {
  it("should pass valid request body data to the next middleware", () => {
    const schema = z.object({
      name: z.string(),
      quantity: z.number().positive(),
    });

    const req = {
      body: {
        name: "Apple",
        quantity: 5,
      },
    } as Request;

    const next = vi.fn();

    const middleware = validateRequest(schema, "body");

    middleware(req, {} as Response, next);

    expect(req.body).toEqual({
      name: "Apple",
      quantity: 5,
    });

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it("should return a 400 response when request data is invalid", () => {
  const schema = z.object({
    quantity: z.number().positive(),
  });

  const req = {
    body: {
      quantity: -5,
    },
  } as Request;

  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });

  const res = {
    status,
  } as unknown as Response;

  const next = vi.fn();

  const middleware = validateRequest(schema, "body");

  middleware(req, res, next);

  expect(status).toHaveBeenCalledWith(400);

  expect(json).toHaveBeenCalledWith({
    success: false,
    message: "Invalid request data",
    errors: [
      {
        field: "quantity",
        message: expect.any(String),
      },
    ],
  });

  expect(next).not.toHaveBeenCalled();
});
  it("should validate route parameters", () => {
    const schema = z.object({
      productId: z.string().uuid(),
    });

    const productId = "550e8400-e29b-41d4-a716-446655440000";

    const req = {
      params: { productId },
    } as unknown as Request;

    const next = vi.fn();

    const middleware = validateRequest(schema, "params");

    middleware(req, {} as Response, next);

    expect(req.params.productId).toBe(productId);
    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it("should validate query parameters", () => {
    const schema = z.object({
      page: z.coerce.number().int().positive(),
    });

    const req = {
      query: { page: "2" },
    } as unknown as Request;

    const next = vi.fn();

    const middleware = validateRequest(schema, "query");

    middleware(req, {} as Response, next);

    expect(req.query.page).toBe(2);
    expect(next).toHaveBeenCalledOnce();
  });

  it("should apply Zod transformations to request data", () => {
    const schema = z.object({
      name: z.string().trim(),
    });

    const req = {
      body: {
        name: "  Apple  ",
      },
    } as Request;

    const next = vi.fn();

    const middleware = validateRequest(schema, "body");

    middleware(req, {} as Response, next);

    expect(req.body.name).toBe("Apple");
    expect(next).toHaveBeenCalledOnce();
  });
});
