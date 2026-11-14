import { Router } from "express";

import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";

import {
  getInventoryController,
  restockInventoryController,
  adjustInventoryController,
  updateLowStockThresholdController,
} from "./inventory.controller.js";

const router = Router();

// Get inventory by product ID (ADMIN).
router.get(
  "/:productId",
  authenticate,
  authorizeRoles("ADMIN"),
  getInventoryController,
);

// Restock inventory (ADMIN).
router.post(
  "/:productId/restock",
  authenticate,
  authorizeRoles("ADMIN"),
  restockInventoryController,
);

// Adjust inventory stock (ADMIN).
router.patch(
  "/:productId/adjust",
  authenticate,
  authorizeRoles("ADMIN"),
  adjustInventoryController,
);

// Update low-stock threshold (ADMIN).
router.patch(
  "/:productId/threshold",
  authenticate,
  authorizeRoles("ADMIN"),
  updateLowStockThresholdController,
);

export default router;