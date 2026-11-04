import type { RequestHandler } from "express";
import { VerifyAccessToken } from "./auth.tokens.js";

type UserRole = "CUSTOMER" | "ADMIN";

type AuthContext = {
  userId: string;
  role: UserRole;
};

export const authenticate: RequestHandler = (req, res, next) => {
  const authorization = req.get("authorization");

  // Require a valid Bearer token format.
  const match = authorization?.trim().match(/^Bearer\s+(\S+)$/i);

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

export const authorizeRoles = (...allowedRoles: UserRole[]): RequestHandler => {
  return (req, res, next) => {
    const auth = res.locals.auth as AuthContext | undefined;

    // Authentication context must exist.
    if (!auth) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // Check whether the user has an allowed role.
    if (!allowedRoles.includes(auth.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action",
      });
    }

    return next();
  };
};
