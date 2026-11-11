import type { RequestHandler } from "express";

import {
  createCategory,
  getCategories,
  updateCategory,
  archiveCategory,
} from "./categories.service.js";

import {
  createCategorySchema,
  updateCategorySchema,
} from "./categories.validation.js";

// POST /api/categories
export const createCategoryController : RequestHandler = async (
  req,
  res,
  next,
)  => {
  try {
    const validation = createCategorySchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid category data",
        errors: validation.error.flatten(),
      });
      return;
    }

    const category = await createCategory(validation.data);

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: { category },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/categories
export const getCategoriesController : RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const categories = await getCategories();

    res.status(200).json({
      success: true,
      message: "Categories retrieved successfully",
      data: { categories },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/categories/:id
export const updateCategoryController : RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const validation = updateCategorySchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid category data",
        errors: validation.error.flatten(),
      });
      return;
    }

    const category = await updateCategory(
      req.params.id as string,
      validation.data,
    );

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: { category },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/categories/:id/archive
export const archiveCategoryController : RequestHandler = async (
  req,
  res,
  next,
) => {
  try {

    const { id } = req.params as { id: string };

    const category = await archiveCategory( id );

    res.status(200).json({
      success: true,
      message: "Category archived successfully",
      data: { category },
    });
  } catch (error) {
    next(error);
  }
};