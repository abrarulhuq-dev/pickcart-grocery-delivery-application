import { RequestHandler } from "express";
import {
  adjustInventory,
  getInventoryByProductId,
  restockInventory,
  updateLowStockThreshold,
} from "./inventory.service.js";
import {
  adjustInventorySchema,
  inventoryProductIdParamsSchema,
  restockInventorySchema,
  updateLowStockThresholdSchema,
} from "./inventory.validation.js";

// Get inventory by product ID.
export const getInventoryController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const validation = inventoryProductIdParamsSchema.safeParse(req.params);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const { productId } = validation.data;

    const inventory = await getInventoryByProductId(productId);

    return res.status(200).json({
      success: true,
      message: "Inventory retrieved successfully",
      data: {
        inventory,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Restock inventory.
export const restockInventoryController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const paramsValidation = inventoryProductIdParamsSchema.safeParse(
      req.params,
    );

    if (!paramsValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const bodyValidation = restockInventorySchema.safeParse(req.body);

    if (!bodyValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid restock data",
        errors: bodyValidation.error.issues,
      });
    }

    const { productId } = paramsValidation.data;

    const inventory = await restockInventory(productId, bodyValidation.data);

    return res.status(200).json({
      success: true,
      message: "Inventory restocked successfully",
      data: {
        inventory,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Adjust inventory.
export const adjustInventoryController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const paramsValidation = inventoryProductIdParamsSchema.safeParse(
      req.params,
    );

    if (!paramsValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const bodyValidation = adjustInventorySchema.safeParse(req.body);

    if (!bodyValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid adjustment data",
        errors: bodyValidation.error.issues,
      });
    }

    const { productId } = paramsValidation.data;

    const inventory = await adjustInventory(productId, bodyValidation.data);

    return res.status(200).json({
      success: true,
      message: "Inventory adjusted successfully",
      data: {
        inventory,
      },
    });
  } catch (error) {
    next(error);
  }
};

// update low stock threshold
export const updateLowStockThresholdController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const paramsValidation = inventoryProductIdParamsSchema.safeParse(
      req.params,
    );

    if (!paramsValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const bodyValidation = updateLowStockThresholdSchema.safeParse(req.body);

    if (!bodyValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid threshold data",
        errors: bodyValidation.error.issues,
      });
    }

    const { productId } = paramsValidation.data;
    const { threshold } = bodyValidation.data;

    const inventory = await updateLowStockThreshold(productId, threshold);

    return res.status(200).json({
      success: true,
      message: "Low-stock threshold updated successfully",
      data: {
        inventory,
      },
    });
  } catch (error) {
    next(error);
  }
};
