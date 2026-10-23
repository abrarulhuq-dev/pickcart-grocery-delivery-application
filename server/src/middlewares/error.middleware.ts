
import type { ErrorRequestHandler } from "express";
import { env } from "../Config/env.js";
import { AuthServiceError } from "../modules/auth/auth.services.js";

export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    return next(error);
  }

  // Handle known authentication errors.
  if (error instanceof AuthServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  // Normalize unknown thrown values.
  const message =
    error instanceof Error
      ? error.message
      : "Something went wrong";

  const candidateStatus =
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
      ? error.status
      : undefined;

  const statusCode =
    candidateStatus !== undefined &&
    candidateStatus >= 400 &&
    candidateStatus < 600
      ? candidateStatus
      : 500;

  console.error("Unhandled application error:", error);

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode === 500 && env.NODE_ENV === "production"
        ? "Internal server error"
        : message,
  });
};
