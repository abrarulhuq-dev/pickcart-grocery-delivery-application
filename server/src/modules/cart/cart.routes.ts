
import { Router } from "express";

import { authenticate } from "../auth/auth.middleware.js";

import {
  addToCartSchema,
  cartProductParamsSchema,
  updateCartItemQuantitySchema,
} from "./cart.validation.js";

import {
  addToCartController,
  clearCartController,
  getCartController,
  removeCartItemController,
  updateCartItemQuantityController,
} from "./cart.controller.js";
import { validateRequest } from "../../middlewares/validation.middleware.js";

const router = Router();

// All cart routes require authentication.
router.use(authenticate);

// GET /api/cart
router.get("/", getCartController);

// POST /api/cart/items
router.post(
  "/items",
  validateRequest(addToCartSchema, "body"),
  addToCartController,
);

// PATCH /api/cart/items/:productId
router.patch(
  "/items/:productId",
  validateRequest(cartProductParamsSchema, "params"),
  validateRequest(updateCartItemQuantitySchema, "body"),
  updateCartItemQuantityController,
);

// DELETE /api/cart/items/:productId
router.delete(
  "/items/:productId",
  validateRequest(cartProductParamsSchema, "params"),
  removeCartItemController,
);

// DELETE /api/cart/items
router.delete("/items", clearCartController);

export default router;
