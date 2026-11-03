import { RequestHandler } from "express";
import { env } from "../../Config/env.js";
import { hashRefreshToken, REFRESH_TOKEN_TTL_MS } from "./auth.tokens.js";
import {
  googleLoginSchema,
  loginSchema,
  registerSchema,
} from "./auth.validation.js";
import {
  googleLoginUser,
  loginUser,
  refreshAuthenticatedSession,
  registerUser,
} from "./auth.services.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";

const REFRESH_TOKEN_NAME = "refreshToken";

const refreshCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/auth",
  maxAge: REFRESH_TOKEN_TTL_MS,
};

export const registerController: RequestHandler = async (req, res, next) => {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid registeration data",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const useragent = req.get("user-agent") ?? undefined;

   

    const result = await registerUser(validation.data, {
      useragent,
      ipAddress: req.ip,
    });

    res.cookie(REFRESH_TOKEN_NAME, result.refreshToken, refreshCookieOptions);

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    console.log("Something went wrong", error);
    return next(error);
  }
};

export const loginController: RequestHandler = async (req, res, next) => {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid login data",
        error: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const result = await loginUser(validation.data, {
      useragent: req.get("user-agent"),
      ipAddress: req.ip,
    });

    res.cookie(REFRESH_TOKEN_NAME, result.refreshToken, refreshCookieOptions);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    console.log(error);
    return next(error);
  }
};

export const refreshController: RequestHandler = async (req, res, next) => {
  const rawRefreshToken: unknown = req.cookies?.refreshToken;

  if (typeof rawRefreshToken !== "string" || rawRefreshToken.length === 0) {
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
    });

    return res.status(401).json({
      success: false,
      message: "Refresh token required",
    });
  }

  try {
    const result = await refreshAuthenticatedSession(rawRefreshToken, {
      userAgent: req.get("user-agent") ?? undefined,
      ipAddress: req.ip,
    });

    res.cookie("refreshToken", result.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: REFRESH_TOKEN_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    if (error instanceof AppError) {
      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/auth",
      });
    }

    return next(error);
  }
};

export const logoutController: RequestHandler = async (req, res, next) => {
  const rawRefreshToken: unknown = req.cookies?.refreshToken;

  try {
    if (typeof rawRefreshToken === "string" && rawRefreshToken.length > 0) {
      const tokenHash = hashRefreshToken(rawRefreshToken);

      await prisma.refreshSession.updateMany({
        where: {
          tokenHash,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
    });

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    return next(error);
  }
};

export const googleLoginController: RequestHandler = async (req, res, next) => {
  const validation = googleLoginSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid Google login data",
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const result = await googleLoginUser(validation.data, {
      useragent: req.get("user-agent") ?? undefined,
      ipAddress: req.ip,
    });

    res.cookie("refreshToken", result.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: REFRESH_TOKEN_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    return next(error);
  }
};
