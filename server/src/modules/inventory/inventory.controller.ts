import { RequestHandler } from "express";
import {
  adjustInventory,
  getInventoryByProductId,
  restockInventory,
  updateLowStockThreshold,
} from "./inventory.service.js";


// Get inventory by product ID.
export const getInventoryController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    
    const { productId } = req.params as { productId: string };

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
       const { productId } = req.params as { productId: string };

    const inventory = await restockInventory(productId, req.body);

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
    

    const { productId } = req.params as { productId: string };

    const inventory = await adjustInventory(productId, req.body);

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
    
    const { productId } = req.params as { productId: string };
    const { threshold } = req.body;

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
