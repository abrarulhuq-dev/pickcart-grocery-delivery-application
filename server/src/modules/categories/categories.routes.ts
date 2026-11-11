import { Router } from "express";

import {
  createCategoryController,
  getCategoriesController,
  updateCategoryController,
  archiveCategoryController,
} from "./categories.controller.js";

import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";

const router = Router();

// Public: Get active categories
router.get("/", getCategoriesController);

// Admin: Create category
router.post(
  "/",
  authenticate,
  authorizeRoles("ADMIN"),
  createCategoryController,
);

// Admin: Update category
router.patch(
  "/:id",
  authenticate,
  authorizeRoles("ADMIN"),
  updateCategoryController,
);

// Admin: Archive category
router.patch(
  "/:id/archive",
  authenticate,
  authorizeRoles("ADMIN"),
  archiveCategoryController,
);

export default router;
