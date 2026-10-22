import { RequestHandler } from "express";
import { env } from "../../Config/env.js";
import { REFRESH_TOKEN_TTL_MS } from "./auth.tokens.js";
import { loginSchema, registerSchema } from "./auth.validation.js";
import { loginUser, registerUser } from "./auth.services.js";

const REFRESH_TOKEN_NAME = "refreshToken";

const refreshCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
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

    const result = await registerUser(validation.data, {
      useragent: req.get("user_agent"),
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
    console.log(error)
    return next(error);
  }
};
