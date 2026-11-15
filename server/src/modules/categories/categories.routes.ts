import { Router } from "express";

import {
  createCategoryController,
  getCategoriesController,
  updateCategoryController,
  archiveCategoryController,
} from "./categories.controller.js";

import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";
import { validateRequest } from "../../middlewares/validation.middleware.js";
import { categoryParamsSchema, createCategorySchema, updateCategorySchema } from "./categories.validation.js";

const router = Router();

// Public: Get active categories
router.get("/", getCategoriesController);

// Admin: Create category
router.post(
  "/",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(createCategorySchema, "body", "Invalid category data"),
  createCategoryController,
);

// Admin: Update category
router.patch(
  "/:id",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(categoryParamsSchema, "params", "Invalid category ID"),
  validateRequest(updateCategorySchema, "body", "Invalid category data"),
  updateCategoryController,
);

// Admin: Archive category
router.patch(
  "/:id/archive",
  authenticate,
  authorizeRoles("ADMIN"),
  validateRequest(categoryParamsSchema, "params", "Invalid category ID"),
  archiveCategoryController,
);

export default router;
