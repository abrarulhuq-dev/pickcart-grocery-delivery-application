import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

const mocks = vi.hoisted(() => ({
  getInventoryByProductId: vi.fn(),
  restockInventory: vi.fn(),
  adjustInventory: vi.fn(),
  updateLowStockThreshold: vi.fn(),
}));

vi.mock("./inventory.service.js", () => ({
  getInventoryByProductId: mocks.getInventoryByProductId,
  restockInventory: mocks.restockInventory,
  adjustInventory: mocks.adjustInventory,
  updateLowStockThreshold: mocks.updateLowStockThreshold,
}));

import {
  adjustInventoryController,
  getInventoryController,
  restockInventoryController,
  updateLowStockThresholdController,
} from "./inventory.controller.js";

describe("Inventory Controller", () => {
  const productId = "550e8400-e29b-41d4-a716-446655440000";

  const mockInventory = {
    id: "inventory-123",
    productId,
    quantity: 20,
    reservedQuantity: 4,
    lowStockThreshold: 5,
    availableQuantity: 16,
    stockStatus: "IN_STOCK",
  };

  let req: Request;
  let res: Response;
  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();

    req = {
      params: { productId },
      body: {},
    } as unknown as Request;

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    next = vi.fn();
  });

  describe("getInventoryController", () => {
    it("should retrieve inventory and return 200", async () => {
      mocks.getInventoryByProductId.mockResolvedValue(mockInventory);

      await getInventoryController(req, res, next);

      expect(mocks.getInventoryByProductId).toHaveBeenCalledWith(productId);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Inventory retrieved successfully",
        data: {
          inventory: mockInventory,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid product ID", async () => {
      req.params = { productId: "invalid-id" };

      await getInventoryController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid product ID",
      });

      expect(mocks.getInventoryByProductId).not.toHaveBeenCalled();
    });

    it("should forward service errors to next", async () => {
      const error = new Error("Database connection failed");

      mocks.getInventoryByProductId.mockRejectedValue(error);

      await getInventoryController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("restockInventoryController", () => {
    it("should restock inventory and return 200", async () => {
      req.body = {
        quantity: 10,
        note: "New stock received",
      };

      const updatedInventory = {
        ...mockInventory,
        quantity: 30,
        availableQuantity: 26,
      };

      mocks.restockInventory.mockResolvedValue(updatedInventory);

      await restockInventoryController(req, res, next);

      expect(mocks.restockInventory).toHaveBeenCalledWith(productId, {
        quantity: 10,
        note: "New stock received",
      });

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Inventory restocked successfully",
        data: {
          inventory: updatedInventory,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid product ID", async () => {
      req.params = { productId: "invalid-id" };
      req.body = { quantity: 10 };

      await restockInventoryController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(mocks.restockInventory).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid restock data", async () => {
      req.body = {
        quantity: -5,
      };

      await restockInventoryController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: "Invalid restock data",
        }),
      );

      expect(mocks.restockInventory).not.toHaveBeenCalled();
    });

    it("should forward service errors to next", async () => {
      req.body = { quantity: 10 };

      const error = new Error("Inventory not found");

      mocks.restockInventory.mockRejectedValue(error);

      await restockInventoryController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("adjustInventoryController", () => {
    it("should adjust inventory and return 200", async () => {
      req.body = {
        quantity: 15,
        note: "Physical stock count",
      };

      const updatedInventory = {
        ...mockInventory,
        quantity: 15,
        availableQuantity: 11,
      };

      mocks.adjustInventory.mockResolvedValue(updatedInventory);

      await adjustInventoryController(req, res, next);

      expect(mocks.adjustInventory).toHaveBeenCalledWith(productId, {
        quantity: 15,
        note: "Physical stock count",
      });

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Inventory adjusted successfully",
        data: {
          inventory: updatedInventory,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid product ID", async () => {
      req.params = { productId: "invalid-id" };
      req.body = { quantity: 15 };

      await adjustInventoryController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mocks.adjustInventory).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid adjustment data", async () => {
      req.body = {
        quantity: -5,
      };

      await adjustInventoryController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: "Invalid adjustment data",
        }),
      );

      expect(mocks.adjustInventory).not.toHaveBeenCalled();
    });

    it("should forward service errors to next", async () => {
      req.body = { quantity: 15 };

      const error = new Error("Inventory adjustment failed");

      mocks.adjustInventory.mockRejectedValue(error);

      await adjustInventoryController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("updateLowStockThresholdController", () => {
    it("should update threshold and return 200", async () => {
      req.body = {
        threshold: 10,
      };

      const updatedInventory = {
        ...mockInventory,
        lowStockThreshold: 10,
      };

      mocks.updateLowStockThreshold.mockResolvedValue(updatedInventory);

      await updateLowStockThresholdController(req, res, next);

      expect(mocks.updateLowStockThreshold).toHaveBeenCalledWith(productId, 10);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Low-stock threshold updated successfully",
        data: {
          inventory: updatedInventory,
        },
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid product ID", async () => {
      req.params = { productId: "invalid-id" };
      req.body = { threshold: 10 };

      await updateLowStockThresholdController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mocks.updateLowStockThreshold).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid threshold data", async () => {
      req.body = {
        threshold: -5,
      };

      await updateLowStockThresholdController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: "Invalid threshold data",
        }),
      );

      expect(mocks.updateLowStockThreshold).not.toHaveBeenCalled();
    });

    it("should forward service errors to next", async () => {
      req.body = { threshold: 10 };

      const error = new Error("Inventory not found");

      mocks.updateLowStockThreshold.mockRejectedValue(error);

      await updateLowStockThresholdController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
