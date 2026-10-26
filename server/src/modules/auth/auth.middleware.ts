
import type { RequestHandler } from "express";
import { VerifyAccessToken } from "./auth.tokens.js";

export const authenticate: RequestHandler = (req, res, next) => {
  const authorization = req.get("authorization");

  // Require a valid Bearer token format.
  const match = authorization
    ?.trim()
    .match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  const token = match[1];

  try {
    const payload = VerifyAccessToken(token);

    res.locals.auth = {
      userId: payload.sub,
      role: payload.role,
    };

    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }
};
