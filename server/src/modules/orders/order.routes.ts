import { Router } from "express";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import {
  cancelCustomerOrderController,
  createOrderController,
  getAdminOrdersController,
  getCustomerOrderDetailsController,
  getCustomerOrdersController,
} from "./order.controller.js";
import {
  cancelOrderSchema,
  createOrderSchema,
  listOrdersSchema,
  orderIdParamSchema,
} from "./order.validation.js";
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
  "/admin",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(listOrdersSchema, "query"),
  getAdminOrdersController,
);

router.get(
  "/:orderId",
  authenticate,
  validateRequest(orderIdParamSchema, "params"),
  getCustomerOrderDetailsController,
);

router.patch(
  "/:orderId/cancel",
  authenticate,
  validateRequest(orderIdParamSchema, "params"),
  validateRequest(cancelOrderSchema, "body"),
  cancelCustomerOrderController,
);

export default router;
