import { Router } from "express";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import {
  createOrderController,
  getCustomerOrderDetailsController,
  getCustomerOrdersController,
} from "./order.controller.js";
import { createOrderSchema, listOrdersSchema, orderIdParamSchema } from "./order.validation.js";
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

router.get(
  "/:orderId",
  authenticate,
  validateRequest(orderIdParamSchema, "params"),
  getCustomerOrderDetailsController,
);

export default router;
