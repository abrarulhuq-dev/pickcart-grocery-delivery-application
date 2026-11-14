
import type { RequestHandler } from "express";
import type { z } from "zod";

import { AppError } from "../utils/AppError.js";

type ValidationSource = "body" | "params" | "query";

export function validateRequest(
  schema: z.ZodType,
  source: ValidationSource = "body",
): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const message = result.error.issues
        .map((issue) => {
          const path = issue.path.join(".");
          return path ? `${path}: ${issue.message}` : issue.message;
        })
        .join(", ");

      return next(new AppError(message, 400));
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
