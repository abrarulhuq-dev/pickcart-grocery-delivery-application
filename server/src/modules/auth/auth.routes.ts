import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  googleLoginController,
  loginController,
  logoutController,
  refreshController,
  registerController,
} from "./auth.controller.js";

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

router.post("/register", authRateLimiter, registerController);
router.post("/login", authRateLimiter, loginController);
router.post("/refresh", authRateLimiter, refreshController);
router.post("/logout", authRateLimiter, logoutController);
router.post("/google", authRateLimiter, googleLoginController);

export default router;
