import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import {
  AdjustInventoryRequest,
  RestockInventoryRequest,
} from "./inventory.validation.js";

export class InventoryServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "InventoryServiceError";
  }
}

// Calculate the available stock and stock status.
function formatInventory<
  T extends {
    quantity: number;
    reservedQuantity: number;
    lowStockThreshold: number;
  },
>(inventory: T) {
  const availableQuantity = inventory.quantity - inventory.reservedQuantity;

  let stockStatus: "OUT_OF_STOCK" | "LOW_STOCK" | "IN_STOCK";

  if (availableQuantity <= 0) {
    stockStatus = "OUT_OF_STOCK";
  } else if (availableQuantity <= inventory.lowStockThreshold) {
    stockStatus = "LOW_STOCK";
  } else {
    stockStatus = "IN_STOCK";
  }

  return {
    ...inventory,
    availableQuantity,
    stockStatus,
  };
}

// Get inventory using the product ID.
export async function getInventoryByProductId(productId: string) {
  const inventory = await prisma.inventory.findUnique({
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

  if (!inventory) {
    throw new InventoryServiceError("Inventory not found", 404);
  }

  return formatInventory(inventory);
}

// Add new stock to an existing product.
export async function restockInventory(
  productId: string,
  input: RestockInventoryRequest,
) {
  const { quantity, note } = input;

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new InventoryServiceError(
      "Restock quantity must be a positive integer",
      400,
    );
  }
  try {
    const inventory = await prisma.$transaction(async (tx) => {
      // Increase the physical stock atomically.
      const updatedInventory = await tx.inventory.update({
        where: {
          productId,
        },
        data: {
          quantity: {
            increment: quantity,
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

      // Record the stock movement in the same transaction.
      await tx.inventoryMovement.create({
        data: {
          inventoryId: updatedInventory.id,
          type: "RESTOCK",
          quantityChange: quantity,
          reservedChange: 0,
          note,
        },
      });

      return updatedInventory;
    });

    return formatInventory(inventory);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new InventoryServiceError("Inventory not found", 404);
    }

    throw error;
  }
}

// Correct physical stock after a manual stock count.
export async function adjustInventory(
  productId: string,
  input: AdjustInventoryRequest,
) {
  const { quantity: newQuantity, note } = input;

   if (!Number.isInteger(newQuantity) || newQuantity < 0) {
    throw new InventoryServiceError(
      "Stock quantity must be a non-negative integer",
      400,
    );
  }


  try {
    const inventory = await prisma.$transaction(
      async (tx) => {
        const existingInventory = await tx.inventory.findUnique({
          where: { productId },
        });

        if (!existingInventory) {
          throw new InventoryServiceError("Inventory not found", 404);
        }

        if (newQuantity < existingInventory.reservedQuantity) {
          throw new InventoryServiceError(
            "Stock quantity cannot be lower than reserved quantity",
            409,
          );
        }

        const quantityChange = newQuantity - existingInventory.quantity;

        const updatedInventory = await tx.inventory.update({
          where: { productId },
          data: {
            quantity: newQuantity,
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

        await tx.inventoryMovement.create({
          data: {
            inventoryId: updatedInventory.id,
            type: "ADJUSTMENT",
            quantityChange,
            reservedChange: 0,
            note,
          },
        });

        return updatedInventory;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    return formatInventory(inventory);
  } catch (error) {
    if (error instanceof InventoryServiceError) {
      throw error;
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new InventoryServiceError("Inventory not found", 404);
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new InventoryServiceError(
        "Inventory changed concurrently. Please retry the adjustment.",
        409,
      );
    }

    throw error;
  }
}

// Update the low-stock alert threshold.
export async function updateLowStockThreshold(
  productId: string,
  threshold: number,
) {
  if (!Number.isInteger(threshold) || threshold < 0) {
    throw new InventoryServiceError(
      "Low-stock threshold must be a non-negative integer",
      400,
    );
  }

  try {
    const inventory = await prisma.inventory.update({
      where: {
        productId,
      },
      data: {
        lowStockThreshold: threshold,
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

    return formatInventory(inventory);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new InventoryServiceError("Inventory not found", 404);
    }

    throw error;
  }
}
