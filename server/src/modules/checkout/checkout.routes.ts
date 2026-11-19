import { Router } from "express";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import { getCheckoutQuoteController } from "./checkout.controller.js";
import { checkoutQuoteSchema } from "./checkout.validation.js";
import { authenticate } from "../auth/auth.middleware.js";

const router = Router();

router.post(
  "/quote",
  authenticate,
  validateRequest(checkoutQuoteSchema, "body"),
  getCheckoutQuoteController,
);

export default router;