import { Router } from "express";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import {
  createOrderController,
  getAdminOrdersController,
  getCustomerOrderDetailsController,
  getCustomerOrdersController,
} from "./order.controller.js";
import { createOrderSchema, listOrdersSchema, orderIdParamSchema } from "./order.validation.js";
import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";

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

router.get(
  "/admin",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(listOrdersSchema, "query"),
  getAdminOrdersController,
);

export default router;
