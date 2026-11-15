
import type { RequestHandler } from "express";
import type { z } from "zod";

import { AppError } from "../utils/AppError.js";

type ValidationSource = "body" | "params" | "query";

export function validateRequest(
  schema: z.ZodType,
  source: ValidationSource = "body",
  errorMessage?: string,
): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);

     if (!result.success) {
      return _res.status(400).json({
        success: false,
        message: errorMessage ?? "Invalid request data",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // Replace the original request data with validated data.
    // This also preserves Zod transformations and defaults.
    Object.defineProperty(req, source, {
      value: result.data,
      writable: true,
      configurable: true,
      enumerable: true,
    });

    return next();
  };
}
