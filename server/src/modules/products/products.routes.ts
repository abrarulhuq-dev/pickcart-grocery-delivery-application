import { Router } from "express";
import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";
import {
  createProductController,
  getProductBySlugController,
  getProductsController,
  updateProductController,
} from "./products.controller.js";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import {
  createProductSchema,
  productListQuerySchema,
  productParamsSchema,
  updateProductSchema,
} from "./products.validation.js";

const router = Router();

router.post(
  "/",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(createProductSchema, "body", "Invalid product data"),
  createProductController,
);
router.get("/:slug", getProductBySlugController);
router.get(
  "/",
  validateRequest(productListQuerySchema, "query", "Invalid query parameters"),
  getProductsController,
);
router.patch(
  "/:id",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(productParamsSchema, "params", "Invalid product ID"),
  validateRequest(updateProductSchema, "body", "Invalid product data"),
  updateProductController,
);

export default router;
