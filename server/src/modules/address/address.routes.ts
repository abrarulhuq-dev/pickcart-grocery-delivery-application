
import { Router } from "express";

import { authenticate } from "../auth/auth.middleware.js";

import {
  addressIdSchema,
  createAddressSchema,
  updateAddressSchema,
} from "./address.validation.js";

import {
  createAddressController,
  deleteAddressController,
  getAddressesController,
  getAddressByIdController,
  setDefaultAddressController,
  updateAddressController,
} from "./address.controller.js";

import { validateRequest } from "../../middlewares/validation.middleware.js";

const router = Router();

// All address routes require authentication.
router.use(authenticate);

// GET /api/addresses
router.get("/", getAddressesController);

// POST /api/addresses
router.post(
  "/",
  validateRequest(createAddressSchema, "body"),
  createAddressController,
);

// GET /api/addresses/:id
router.get(
  "/:id",
  validateRequest(addressIdSchema, "params"),
  getAddressByIdController,
);

// PATCH /api/addresses/:id
router.patch(
  "/:id",
  validateRequest(addressIdSchema, "params"),
  validateRequest(updateAddressSchema, "body"),
  updateAddressController,
);

// PATCH /api/addresses/:id/default
router.patch(
  "/:id/default",
  validateRequest(addressIdSchema, "params"),
  setDefaultAddressController,
);

// DELETE /api/addresses/:id
router.delete(
  "/:id",
  validateRequest(addressIdSchema, "params"),
  deleteAddressController,
);

export default router;
