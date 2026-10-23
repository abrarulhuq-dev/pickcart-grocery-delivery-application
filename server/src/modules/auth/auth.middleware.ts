import { RequestHandler } from "express";
import { VerifyAccessToken } from "./auth.tokens.js";

export const authenticate: RequestHandler = (req, res, next) => {
  const authorization = req.get("authorization");

  if (!authorization?.startsWith("Bearer")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  const token = authorization.slice("Bearer".length).trim();


  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }



  try {
    const payload = VerifyAccessToken(token);


    res.locals.auth = {
      userId: payload.sub,
      role: payload.role,
    };

    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }
};
