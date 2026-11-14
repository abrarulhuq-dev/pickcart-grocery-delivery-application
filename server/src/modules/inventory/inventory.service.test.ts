import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  inventoryFindUnique: vi.fn(),
  inventoryUpdate: vi.fn(),
  inventoryMovementCreate: vi.fn(),
  mockTransaction: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    $transaction: mocks.mockTransaction,

    inventory: {
      findUnique: mocks.inventoryFindUnique,
      update: mocks.inventoryUpdate,
    },

    inventoryMovement: {
      create: mocks.inventoryMovementCreate,
    },
  },
}));

import {
  adjustInventory,
  getInventoryByProductId,
  InventoryServiceError,
  restockInventory,
  updateLowStockThreshold,
} from "./inventory.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

describe("Inventory Service", () => {
  const productId = "550e8400-e29b-41d4-a716-446655440000";

  const mockInventory = {
    id: "inventory-123",
    productId,
    quantity: 20,
    reservedQuantity: 4,
    lowStockThreshold: 5,
    product: {
      id: productId,
      name: "Organic Rice",
      sku: "RICE-001",
      status: "ACTIVE",
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mocks.mockTransaction.mockImplementation(async (callback) =>
      callback({
        inventory: {
          findUnique: mocks.inventoryFindUnique,
          update: mocks.inventoryUpdate,
        },

        inventoryMovement: {
          create: mocks.inventoryMovementCreate,
        },
      }),
    );
  });

  describe("getInventoryByProductId", () => {
    it("should return inventory with calculated available quantity", async () => {
      mocks.inventoryFindUnique.mockResolvedValue(mockInventory);

      const result = await getInventoryByProductId(productId);

      expect(result).toEqual({
        ...mockInventory,
        availableQuantity: 16,
        stockStatus: "IN_STOCK",
      });

      expect(mocks.inventoryFindUnique).toHaveBeenCalledWith({
        where: {
          productId,
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              status: true,
            },
          },
        },
      });

      expect(mocks.inventoryFindUnique).toHaveBeenCalledTimes(1);
    });

    it("should throw 404 when inventory does not exist", async () => {
      mocks.inventoryFindUnique.mockResolvedValue(null);

      await expect(getInventoryByProductId(productId)).rejects.toMatchObject({
        message: "Inventory not found",
        statusCode: 404,
      });
    });

    it("should return OUT_OF_STOCK when no stock is available", async () => {
      mocks.inventoryFindUnique.mockResolvedValue({
        ...mockInventory,
        quantity: 4,
        reservedQuantity: 4,
      });

      const result = await getInventoryByProductId(productId);

      expect(result.availableQuantity).toBe(0);
      expect(result.stockStatus).toBe("OUT_OF_STOCK");
    });

    it("should return LOW_STOCK when available quantity reaches the threshold", async () => {
      mocks.inventoryFindUnique.mockResolvedValue({
        ...mockInventory,
        quantity: 9,
        reservedQuantity: 4,
      });

      const result = await getInventoryByProductId(productId);

      expect(result.availableQuantity).toBe(5);
      expect(result.stockStatus).toBe("LOW_STOCK");
    });
  });

  describe("restockInventory", () => {
    it("should increase stock and create an inventory movement", async () => {
      const updatedInventory = {
        ...mockInventory,
        quantity: 25,
      };

      mocks.inventoryUpdate.mockResolvedValue(updatedInventory);
      mocks.inventoryMovementCreate.mockResolvedValue({
        id: "movement-123",
      });

      const result = await restockInventory(productId, {
        quantity: 5,
        note: "New stock received",
      });

      expect(result.quantity).toBe(25);
      expect(result.availableQuantity).toBe(21);
      expect(result.stockStatus).toBe("IN_STOCK");

      expect(mocks.inventoryUpdate).toHaveBeenCalledWith({
        where: {
          productId,
        },
        data: {
          quantity: {
            increment: 5,
          },
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              status: true,
            },
          },
        },
      });

      expect(mocks.inventoryMovementCreate).toHaveBeenCalledWith({
        data: {
          inventoryId: mockInventory.id,
          type: "RESTOCK",
          quantityChange: 5,
          reservedChange: 0,
          note: "New stock received",
        },
      });

      expect(mocks.mockTransaction).toHaveBeenCalledTimes(1);
    });

    it.each([0, -5, 1.5])(
      "should reject invalid restock quantity: %s",
      async (quantity) => {
        await expect(
          restockInventory(productId, { quantity }),
        ).rejects.toMatchObject({
          message: "Restock quantity must be a positive integer",
          statusCode: 400,
        });

        expect(mocks.mockTransaction).not.toHaveBeenCalled();
      },
    );

    it("should throw 404 when inventory does not exist", async () => {
      mocks.inventoryUpdate.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("Record to update not found", {
          code: "P2025",
          clientVersion: "test",
        }),
      );

      await expect(
        restockInventory(productId, { quantity: 5 }),
      ).rejects.toMatchObject({
        message: "Inventory not found",
        statusCode: 404,
      });

      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
    });

    it("should forward errors when inventory movement creation fails", async () => {
      const movementError = new Error("Movement creation failed");

      mocks.inventoryUpdate.mockResolvedValue({
        ...mockInventory,
        quantity: 25,
      });

      mocks.inventoryMovementCreate.mockRejectedValue(movementError);

      await expect(restockInventory(productId, { quantity: 5 })).rejects.toBe(
        movementError,
      );

      expect(mocks.inventoryUpdate).toHaveBeenCalledTimes(1);
      expect(mocks.inventoryMovementCreate).toHaveBeenCalledTimes(1);
    });

    it("should throw 404 when inventory does not exist", async () => {
      mocks.inventoryUpdate.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("Record to update not found", {
          code: "P2025",
          clientVersion: "test",
        }),
      );

      await expect(
        restockInventory(productId, { quantity: 5 }),
      ).rejects.toMatchObject({
        message: "Inventory not found",
        statusCode: 404,
      });

      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
    });

    it("should forward errors when inventory movement creation fails", async () => {
      const movementError = new Error("Movement creation failed");

      mocks.inventoryUpdate.mockResolvedValue({
        ...mockInventory,
        quantity: 25,
      });

      mocks.inventoryMovementCreate.mockRejectedValue(movementError);

      await expect(restockInventory(productId, { quantity: 5 })).rejects.toBe(
        movementError,
      );

      expect(mocks.inventoryUpdate).toHaveBeenCalledTimes(1);
      expect(mocks.inventoryMovementCreate).toHaveBeenCalledTimes(1);
    });
  });

  describe("adjustInventory", () => {
    it("should update stock and create an adjustment movement", async () => {
      const updatedInventory = {
        ...mockInventory,
        quantity: 18,
      };

      mocks.inventoryFindUnique.mockResolvedValue(mockInventory);
      mocks.inventoryUpdate.mockResolvedValue(updatedInventory);
      mocks.inventoryMovementCreate.mockResolvedValue({
        id: "movement-456",
      });

      const result = await adjustInventory(productId, {
        quantity: 18,
        note: "Physical stock count",
      });

      expect(result.quantity).toBe(18);
      expect(result.availableQuantity).toBe(14);
      expect(result.stockStatus).toBe("IN_STOCK");

      expect(mocks.inventoryFindUnique).toHaveBeenCalledWith({
        where: { productId },
      });

      expect(mocks.inventoryUpdate).toHaveBeenCalledWith({
        where: { productId },
        data: { quantity: 18 },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              status: true,
            },
          },
        },
      });

      expect(mocks.inventoryMovementCreate).toHaveBeenCalledWith({
        data: {
          inventoryId: mockInventory.id,
          type: "ADJUSTMENT",
          quantityChange: -2,
          reservedChange: 0,
          note: "Physical stock count",
        },
      });

      expect(mocks.mockTransaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    });

    it.each([-1, 1.5])(
      "should reject invalid stock quantity: %s",
      async (quantity) => {
        await expect(
          adjustInventory(productId, { quantity }),
        ).rejects.toMatchObject({
          message: "Stock quantity must be a non-negative integer",
          statusCode: 400,
        });

        expect(mocks.mockTransaction).not.toHaveBeenCalled();
      },
    );

    it("should reject adjustment below reserved quantity", async () => {
      mocks.inventoryFindUnique.mockResolvedValue(mockInventory);

      await expect(adjustInventory(productId, { quantity: 2 })).rejects.toMatchObject({
        message: "Stock quantity cannot be lower than reserved quantity",
        statusCode: 409,
      });

      expect(mocks.inventoryUpdate).not.toHaveBeenCalled();
      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
    });

    it("should throw 404 when inventory does not exist", async () => {
      mocks.inventoryFindUnique.mockResolvedValue(null);

      await expect(adjustInventory(productId, { quantity: 10 })).rejects.toMatchObject({
        message: "Inventory not found",
        statusCode: 404,
      });

      expect(mocks.inventoryUpdate).not.toHaveBeenCalled();
    });

    it("should convert Prisma P2025 into a 404 error", async () => {
      mocks.inventoryFindUnique.mockResolvedValue(mockInventory);

      mocks.inventoryUpdate.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("Record to update not found", {
          code: "P2025",
          clientVersion: "test",
        }),
      );

      await expect(adjustInventory(productId, { quantity: 10 })).rejects.toMatchObject({
        message: "Inventory not found",
        statusCode: 404,
      });
    });

    it("should convert Prisma P2034 into a 409 concurrency error", async () => {
      mocks.inventoryFindUnique.mockResolvedValue(mockInventory);

      mocks.inventoryUpdate.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError(
          "Transaction failed due to a write conflict",
          {
            code: "P2034",
            clientVersion: "test",
          },
        ),
      );

      await expect(adjustInventory(productId, { quantity: 10 })).rejects.toMatchObject({
        message: "Inventory changed concurrently. Please retry the adjustment.",
        statusCode: 409,
      });
    });

    it("should propagate unexpected adjustment errors", async () => {
      const error = new Error("Database connection failed");

      mocks.inventoryFindUnique.mockResolvedValue(mockInventory);
      mocks.inventoryUpdate.mockRejectedValue(error);

      await expect(adjustInventory(productId, { quantity: 10 })).rejects.toBe(error);
    });
  });

  describe("updateLowStockThreshold", () => {
    it("should update the low-stock threshold", async () => {
      const updatedInventory = {
        ...mockInventory,
        lowStockThreshold: 10,
      };

      mocks.inventoryUpdate.mockResolvedValue(updatedInventory);

      const result = await updateLowStockThreshold(productId, 10);

      expect(result.lowStockThreshold).toBe(10);
      expect(result.availableQuantity).toBe(16);
      expect(result.stockStatus).toBe("IN_STOCK");

      expect(mocks.inventoryUpdate).toHaveBeenCalledWith({
        where: { productId },
        data: {
          lowStockThreshold: 10,
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              status: true,
            },
          },
        },
      });
    });

    it.each([-1, 1.5])(
      "should reject invalid threshold: %s",
      async (threshold) => {
        await expect(
          updateLowStockThreshold(productId, threshold),
        ).rejects.toMatchObject({
          message: "Low-stock threshold must be a non-negative integer",
          statusCode: 400,
        });

        expect(mocks.inventoryUpdate).not.toHaveBeenCalled();
      },
    );

    it("should throw 404 when inventory does not exist", async () => {
      mocks.inventoryUpdate.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("Record to update not found", {
          code: "P2025",
          clientVersion: "test",
        }),
      );

      await expect(
        updateLowStockThreshold(productId, 10),
      ).rejects.toMatchObject({
        message: "Inventory not found",
        statusCode: 404,
      });
    });
  });
});
