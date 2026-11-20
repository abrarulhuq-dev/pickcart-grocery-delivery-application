import { Router } from "express";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import { createOrderController } from "./order.controller.js";
import { createOrderSchema } from "./order.validation.js";
import { authenticate } from "../auth/auth.middleware.js";

const router = Router();

router.post(
  "/",
  authenticate,
  validateRequest(createOrderSchema, "body"),
  createOrderController,
);

export default router;