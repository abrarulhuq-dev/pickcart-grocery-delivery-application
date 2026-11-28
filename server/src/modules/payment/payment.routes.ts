import { Router } from "express";

import { authenticate } from "../auth/auth.middleware.js";
import {
  createPaymentOrderController,
  razorpayWebhookController,
  verifyPaymentController,
} from "./payment.controller.js";

import { validateRequest } from "../../middlewares/validation.middleware.js";

import {
  createPaymentOrderSchema,
  verifyPaymentSchema,
} from "./payment.validation.js";

const router = Router();

// Public gateway callback; no customer JWT required.
router.post("/webhook", razorpayWebhookController);

// All payment endpoints require authentication.
router.use(authenticate);

// Create a Razorpay order for a PickCart order.
router.post(
  "/orders/:orderId",
  validateRequest(createPaymentOrderSchema, "params"),
  createPaymentOrderController,
);

// Verify Razorpay checkout payment.
router.post(
  "/verify",
  validateRequest(verifyPaymentSchema, "body"),
  verifyPaymentController,
);

export default router;
