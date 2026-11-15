import { Router } from "express";

import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";

import {
  getInventoryController,
  restockInventoryController,
  adjustInventoryController,
  updateLowStockThresholdController,
} from "./inventory.controller.js";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import {
  adjustInventorySchema,
  inventoryProductIdParamsSchema,
  restockInventorySchema,
  updateLowStockThresholdSchema,
} from "./inventory.validation.js";

const router = Router();

router.use(authenticate, authorizeRoles("ADMIN"));

// Get inventory by product ID (ADMIN).
router.get(
  "/:productId",
  validateRequest(
    inventoryProductIdParamsSchema,
    "params",
    "Invalid product ID",
  ),
  getInventoryController,
);

// Restock inventory (ADMIN).
router.post(
  "/:productId/restock",
  validateRequest(
    inventoryProductIdParamsSchema,
    "params",
    "Invalid product ID",
  ),
  validateRequest(restockInventorySchema, "body", "Invalid restock data"),
  restockInventoryController,
);

// Adjust inventory stock (ADMIN).
router.patch(
  "/:productId/adjust",
  validateRequest(
    inventoryProductIdParamsSchema,
    "params",
    "Invalid product ID",
  ),
  validateRequest(adjustInventorySchema, "body", "Invalid adjustment data"),

  adjustInventoryController,
);

// Update low-stock threshold (ADMIN).
router.patch(
  "/:productId/threshold",
  validateRequest(
    inventoryProductIdParamsSchema,
    "params",
    "Invalid product ID",
  ),
  validateRequest(
    updateLowStockThresholdSchema,
    "body",
    "Invalid threshold data",
  ),
  updateLowStockThresholdController,
);

export default router;
