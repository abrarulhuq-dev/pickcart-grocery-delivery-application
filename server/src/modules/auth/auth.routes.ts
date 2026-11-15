import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  googleLoginController,
  loginController,
  logoutController,
  refreshController,
  registerController,
} from "./auth.controller.js";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import { googleLoginSchema, loginSchema, registerSchema } from "./auth.validation.js";

const router = Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  // Skip rate limiting only while running automated tests.
  skip: () => process.env.NODE_ENV === "test",
  statusCode: 429,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again later.",
  },
});

router.use(authRateLimiter);

router.post("/register",validateRequest(registerSchema, "body", "Invalid registeration data") , registerController);
router.post("/login",validateRequest(loginSchema, "body", "Invalid login data") , loginController);
router.post("/refresh", refreshController);
router.post("/logout", logoutController);
router.post("/google",validateRequest(googleLoginSchema, "body", "Invalid Google login data") , googleLoginController);

export default router;
