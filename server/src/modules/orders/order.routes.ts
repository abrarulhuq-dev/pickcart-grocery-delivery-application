import { Router } from "express";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import {
  createOrderController,
  getCustomerOrdersController,
} from "./order.controller.js";
import { createOrderSchema, listOrdersSchema } from "./order.validation.js";
import { authenticate } from "../auth/auth.middleware.js";

const router = Router();

router.post(
  "/",
  authenticate,
  validateRequest(createOrderSchema, "body"),
  createOrderController,
);

router.get(
  "/",
  authenticate,
  validateRequest(listOrdersSchema, "query"),
  getCustomerOrdersController,
);

export default router;
