import { randomUUID } from "node:crypto";
import { OrderStatus, Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateOrderInput, ListOrdersInput } from "./order.validation.js";

export class OrderServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "OrderServiceError";
  }
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function isSerializationConflict(error: unknown): boolean {
  if (isPrismaErrorCode(error, "P2034")) {
    return true;
  }

  if (
    !isPrismaErrorCode(error, "P2010") ||
    typeof error !== "object" ||
    error === null
  ) {
    return false;
  }

  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : "";

  const meta = "meta" in error ? error.meta : undefined;

  const adapterError =
    typeof meta === "object" && meta !== null && "driverAdapterError" in meta
      ? meta.driverAdapterError
      : "";

  return /40001|could not serialize access|TransactionWriteConflict/i.test(
    `${message} ${String(adapterError)}`,
  );
}

function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();

  return `PC-${timestamp}-${random}`;
}

const allowedOrderTransitions: Record<string, string[]> = {
  PLACED: ["CONFIRMED", "FAILED"],
  CONFIRMED: ["PACKED", "FAILED"],
  PACKED: ["ASSIGNED", "FAILED"],
  ASSIGNED: ["DELIVERED", "FAILED"],
  DELIVERED: [],
  CANCELLED: [],
  FAILED: [],
};

export async function createOrder(userId: string, input: CreateOrderInput) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Verify address ownership.
        const address = await tx.address.findFirst({
          where: {
            id: input.addressId,
            userId,
          },
        });

        if (!address) {
          throw new OrderServiceError("Delivery address not found", 404);
        }

        // 2. Fetch the current cart and its products.
        const cart = await tx.cart.findUnique({
          where: { userId },
          select: {
            id: true,
            items: {
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                quantity: true,
                product: {
                  select: {
                    id: true,
                    name: true,
                    sku: true,
                    price: true,
                    unitValue: true,
                    unit: true,
                    status: true,
                    inventory: {
                      select: {
                        id: true,
                        quantity: true,
                        reservedQuantity: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!cart || cart.items.length === 0) {
          throw new OrderServiceError("Your cart is empty", 400);
        }

        // 3. Validate products and calculate current prices.
        let subtotal = new Prisma.Decimal(0);

        const validatedItems = cart.items.map((item) => {
          const product = item.product;

          if (product.status !== "ACTIVE") {
            throw new OrderServiceError(
              `${product.name} is no longer available`,
              409,
            );
          }

          if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
            throw new OrderServiceError(
              `Invalid quantity for ${product.name}`,
              400,
            );
          }

          const inventory = product.inventory;

          const availableQuantity = inventory
            ? inventory.quantity - inventory.reservedQuantity
            : 0;

          if (!inventory || availableQuantity < item.quantity) {
            throw new OrderServiceError(
              `${product.name} has only ${availableQuantity} units available`,
              409,
            );
          }

          const lineTotal = product.price.mul(item.quantity);

          subtotal = subtotal.add(lineTotal);

          return {
            productId: product.id,
            inventoryId: inventory.id,
            productName: product.name,
            productSku: product.sku,
            unitValue: product.unitValue,
            unit: product.unit,
            quantity: item.quantity,
            unitPrice: product.price,
            lineTotal,
          };
        });

        // 4. Initial pricing rules.
        const discountAmount = new Prisma.Decimal(0);
        const deliveryFee = new Prisma.Decimal(0);
        const taxAmount = new Prisma.Decimal(0);

        const total = subtotal
          .sub(discountAmount)
          .add(deliveryFee)
          .add(taxAmount);

        // 5. Create the order.
        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            userId,
            status: "PLACED",
            paymentMethod: input.paymentMethod,
            paymentStatus: "PENDING",

            subtotal,
            discountAmount,
            deliveryFee,
            taxAmount,
            total,
            currency: "INR",

            addressId: address.id,

            recipientName: address.recipientName,
            phone: address.phone,
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2,
            city: address.city,
            state: address.state,
            postalCode: address.postalCode,
            country: address.country,

            items: {
              create: validatedItems.map((item) => ({
                productId: item.productId,
                productName: item.productName,
                productSku: item.productSku,
                unitValue: item.unitValue,
                unit: item.unit,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                lineTotal: item.lineTotal,
              })),
            },

            statusHistory: {
              create: {
                fromStatus: null,
                toStatus: "PLACED",
                reason: "Order placed",
                changedByUserId: userId,
              },
            },
          },
        });

        // 6. Reserve inventory atomically.

        for (const item of validatedItems) {
          const reservedRows = await tx.$queryRaw<{ id: string }[]>`
    UPDATE "inventory"
    SET
      "reservedQuantity" = "reservedQuantity" + ${item.quantity},
      "updatedAt" = NOW()
    WHERE
      "id" = ${item.inventoryId}::uuid
      AND "quantity" - "reservedQuantity" >= ${item.quantity}
    RETURNING "id"
  `;

          if (reservedRows.length === 0) {
            throw new OrderServiceError(
              `Stock changed for ${item.productName}. Please review your cart`,
              409,
            );
          }

          await tx.inventoryMovement.create({
            data: {
              inventoryId: item.inventoryId,
              type: "RESERVATION",
              quantityChange: 0,
              reservedChange: item.quantity,
              note: `Stock reserved for order ${order.orderNumber}`,
              orderId: order.id,
            },
          });
        }

        // 7. Clear the purchased cart items.
        await tx.cartItem.deleteMany({
          where: {
            cartId: cart.id,
            id: {
              in: cart.items.map((item) => item.id),
            },
          },
        });

        return order;
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (error instanceof OrderServiceError) {
      throw error;
    }

    if (isSerializationConflict(error)) {
      throw new OrderServiceError(
        "Order information changed. Please try again",
        409,
      );
    }

    throw error;
  }
}

export async function getCustomerOrders(
  userId: string,
  query: ListOrdersInput,
) {
  const { page, limit, status } = query;

  const where: Prisma.OrderWhereInput = {
    userId,
    ...(status ? { status } : {}),
  };

  const skip = (page - 1) * limit;

  const [orders, totalOrders] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: limit,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        subtotal: true,
        discountAmount: true,
        deliveryFee: true,
        taxAmount: true,
        total: true,
        currency: true,
        placedAt: true,
        deliveredAt: true,
        cancelledAt: true,
        items: {
          select: {
            id: true,
            productName: true,
            productSku: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
          },
        },
      },
    }),

    prisma.order.count({
      where,
    }),
  ]);

  const totalPages = Math.ceil(totalOrders / limit);

  return {
    orders,
    pagination: {
      page,
      limit,
      totalOrders,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && totalOrders > 0,
    },
  };
}

export async function getCustomerOrderDetails(userId: string, orderId: string) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId,
    },
    select: {
      id: true,
      orderNumber: true,

      status: true,
      paymentMethod: true,
      paymentStatus: true,

      subtotal: true,
      discountAmount: true,
      deliveryFee: true,
      taxAmount: true,
      total: true,
      currency: true,

      recipientName: true,
      phone: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      state: true,
      postalCode: true,
      country: true,

      cancellationReason: true,
      failureReason: true,

      placedAt: true,
      confirmedAt: true,
      packedAt: true,
      assignedAt: true,
      deliveredAt: true,
      cancelledAt: true,
      failedAt: true,

      createdAt: true,
      updatedAt: true,

      items: {
        select: {
          id: true,
          productId: true,

          productName: true,
          productSku: true,

          unitValue: true,
          unit: true,

          quantity: true,
          unitPrice: true,
          lineTotal: true,

          product: {
            select: {
              images: {
                take: 1,
                orderBy: {
                  position: "asc",
                },
                select: {
                  url: true,
                  altText: true,
                },
              },
            },
          },
        },
      },

      statusHistory: {
        orderBy: {
          createdAt: "asc",
        },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          reason: true,
          createdAt: true,
          changedByUserId: true,
        },
      },
    },
  });

  if (!order) {
    throw new OrderServiceError("Order not found", 404);
  }

  return order;
}

export async function getAdminOrders(query: ListOrdersInput) {
  const { page, limit, status } = query;

  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
  };

  const skip = (page - 1) * limit;

  const [orders, totalOrders] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: limit,
      select: {
        id: true,
        orderNumber: true,

        status: true,
        paymentMethod: true,
        paymentStatus: true,

        subtotal: true,
        discountAmount: true,
        deliveryFee: true,
        taxAmount: true,
        total: true,
        currency: true,

        placedAt: true,
        deliveredAt: true,
        cancelledAt: true,

        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },

        _count: {
          select: {
            items: true,
          },
        },
      },
    }),

    prisma.order.count({ where }),
  ]);

  const totalPages = Math.ceil(totalOrders / limit);

  return {
    orders,
    pagination: {
      page,
      limit,
      totalOrders,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && totalOrders > 0,
    },
  };
}

export async function cancelCustomerOrder(
  userId: string,
  orderId: string,
  reason: string,
) {
  return await prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findFirst({
        where: {
          id: orderId,
          userId,
        },
        select: {
          id: true,
          status: true,
          items: {
            select: {
              productId: true,
              quantity: true,
              product: {
                select: {
                  inventory: {
                    select: {
                      id: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!order) {
        throw new OrderServiceError("Order not found", 404);
      }

      if (!["PLACED", "CONFIRMED"].includes(order.status)) {
        throw new OrderServiceError(
          "This order can no longer be cancelled",
          409,
        );
      }

      // Release reserved inventory for every order item.
      for (const item of order.items) {
        const inventory = item.product.inventory;

        if (!inventory) {
          throw new OrderServiceError(
            "Inventory record not found for an order item",
            409,
          );
        }

        const released = await tx.inventory.updateMany({
          where: {
            id: inventory.id,
            reservedQuantity: {
              gte: item.quantity,
            },
          },
          data: {
            reservedQuantity: {
              decrement: item.quantity,
            },
          },
        });

        if (released.count !== 1) {
          throw new OrderServiceError(
            "Unable to release reserved inventory",
            409,
          );
        }

        await tx.inventoryMovement.create({
          data: {
            inventoryId: inventory.id,
            type: "RELEASE",
            quantityChange: 0,
            reservedChange: -item.quantity,
            note: `Reservation released for cancelled order ${order.id}`,
            orderId: order.id,
          },
        });
      }

      // Update the order status.
      const updatedOrder = await tx.order.update({
        where: {
          id: order.id,
        },
        data: {
          status: "CANCELLED",
          cancellationReason: reason,
          cancelledAt: new Date(),
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: "CANCELLED",
              reason,
              changedByUserId: userId,
            },
          },
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          cancellationReason: true,
          cancelledAt: true,
        },
      });

      return updatedOrder;
    },
    {
      isolationLevel: "Serializable",
    },
  );
}

export async function updateOrderStatus(
  adminId: string,
  orderId: string,
  status: OrderStatus,
  reason?: string,
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          select: {
            id: true,
            status: true,
            items: {
              select: {
                id: true,
                quantity: true,
                product: {
                  select: {
                    inventory: {
                      select: {
                        id: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!order) {
          throw new OrderServiceError("Order not found", 404);
        }

        const allowedStatuses = allowedOrderTransitions[order.status];

        if (!allowedStatuses?.includes(status)) {
          throw new OrderServiceError(
            `Cannot change order status from ${order.status} to ${status}`,
            409,
          );
        }

        const now = new Date();

        if (status === "FAILED") {
          for (const item of order.items) {
            const inventory = item.product.inventory;

            if (!inventory) {
              throw new OrderServiceError(
                "Inventory not found for an order item",
                409,
              );
            }

            const releasedInventory = await tx.inventory.updateMany({
              where: {
                id: inventory.id,
                reservedQuantity: {
                  gte: item.quantity,
                },
              },
              data: {
                reservedQuantity: {
                  decrement: item.quantity,
                },
              },
            });

            if (releasedInventory.count !== 1) {
              throw new OrderServiceError(
                "Unable to release reserved inventory for this order",
                409,
              );
            }

            await tx.inventoryMovement.create({
              data: {
                inventoryId: inventory.id,
                type: "RELEASE",
                quantityChange: 0,
                reservedChange: -item.quantity,
                note: reason ?? "Order marked as failed",
                orderId: order.id,
              },
            });
          }
        }

        const updatedOrder = await tx.order.update({
          where: {
            id: order.id,
          },
          data: {
            status,

            ...(status === "CONFIRMED" && {
              confirmedAt: now,
            }),

            ...(status === "PACKED" && {
              packedAt: now,
            }),

            ...(status === "ASSIGNED" && {
              assignedAt: now,
            }),

            ...(status === "DELIVERED" && {
              deliveredAt: now,
            }),

            ...(status === "FAILED" && {
              failedAt: now,
              failureReason: reason,
            }),

            statusHistory: {
              create: {
                fromStatus: order.status,
                toStatus: status,
                reason: reason ?? null,
                changedByUserId: adminId,
              },
            },
          },
          select: {
            id: true,
            orderNumber: true,
            status: true,
            confirmedAt: true,
            packedAt: true,
            assignedAt: true,
            deliveredAt: true,
            failedAt: true,
            failureReason: true,
          },
        });

        return updatedOrder;
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (isSerializationConflict(error)) {
      throw new OrderServiceError(
        "This order was updated by another request. Please refresh and try again.",
        409,
      );
    }

    throw error;
  }
}
