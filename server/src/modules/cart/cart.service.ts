import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";

export class CartServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "CartServiceError";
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

export async function addToCart(
  userId: string,
  productId: string,
  quantity: number,
) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new CartServiceError("Quantity must be a positive integer", 400);
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Find an active product and its inventory.
        const product = await tx.product.findFirst({
          where: {
            id: productId,
            status: "ACTIVE",
          },
          select: {
            id: true,
            inventory: {
              select: {
                quantity: true,
                reservedQuantity: true,
              },
            },
          },
        });

        if (!product) {
          throw new CartServiceError("Product is not available", 404);
        }

        // 2. Calculate currently available stock.
        const availableQuantity =
          (product.inventory?.quantity ?? 0) -
          (product.inventory?.reservedQuantity ?? 0);

        if (availableQuantity <= 0) {
          throw new CartServiceError("Product is out of stock", 409);
        }

        // 3. Find the customer's cart or create one.
        const cart = await tx.cart.upsert({
          where: {
            userId,
          },
          update: {},
          create: {
            userId,
          },
        });

        // 4. Add the item or increase its existing quantity.
        const cartItem = await tx.cartItem.upsert({
          where: {
            cartId_productId: {
              cartId: cart.id,
              productId,
            },
          },
          update: {
            quantity: {
              increment: quantity,
            },
          },
          create: {
            cartId: cart.id,
            productId,
            quantity,
          },
        });

        // 5. Ensure the resulting cart quantity doesn't exceed stock.
        if (cartItem.quantity > availableQuantity) {
          throw new CartServiceError(
            `Only ${availableQuantity} units are currently available`,
            409,
          );
        }

        // 6. Return the complete updated cart.
        return tx.cart.findUnique({
          where: {
            id: cart.id,
          },
          include: {
            items: {
              orderBy: {
                createdAt: "asc",
              },
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    slug: true,
                    sku: true,
                    price: true,
                    status: true,
                  },
                },
              },
            },
          },
        });
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (error instanceof CartServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new CartServiceError(
        "Cart was modified concurrently. Please try again",
        409,
      );
    }

    throw error;
  }
}

export async function getCart(userId: string) {
  const cart = await prisma.cart.findUnique({
    where: {
      userId,
    },
    include: {
      items: {
        orderBy: {
          createdAt: "asc",
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              sku: true,
              price: true,
              status: true,
            },
          },
        },
      },
    },
  });

  return cart;
}

export async function updateCartItemQuantity(
  userId: string,
  productId: string,
  quantity: number,
) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new CartServiceError("Quantity must be a positive integer", 400);
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Find the item belonging to this customer.
        const cartItem = await tx.cartItem.findFirst({
          where: {
            productId,
            cart: {
              userId,
            },
          },
          include: {
            product: {
              select: {
                id: true,
                status: true,
                inventory: {
                  select: {
                    quantity: true,
                    reservedQuantity: true,
                  },
                },
              },
            },
          },
        });

        if (!cartItem) {
          throw new CartServiceError("Product not found in cart", 404);
        }

        // 2. Ensure the product is still active.
        if (cartItem.product.status !== "ACTIVE") {
          throw new CartServiceError("Product is not available", 404);
        }

        // 3. Calculate available inventory.
        const availableQuantity =
          (cartItem.product.inventory?.quantity ?? 0) -
          (cartItem.product.inventory?.reservedQuantity ?? 0);

        if (quantity > availableQuantity) {
          throw new CartServiceError(
            `Only ${availableQuantity} units are currently available`,
            409,
          );
        }

        // 4. Update the item quantity.
        await tx.cartItem.update({
          where: {
            id: cartItem.id,
          },
          data: {
            quantity,
          },
        });

        // 5. Return the updated cart.
        return tx.cart.findUnique({
          where: {
            userId,
          },
          include: {
            items: {
              orderBy: {
                createdAt: "asc",
              },
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    slug: true,
                    sku: true,
                    price: true,
                    status: true,
                  },
                },
              },
            },
          },
        });
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (error instanceof CartServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new CartServiceError(
        "Cart was modified concurrently. Please try again",
        409,
      );
    }

    throw error;
  }
}

export async function removeCartItem(userId: string, productId: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      const result = await tx.cartItem.deleteMany({
        where: {
          productId,
          cart: {
            userId,
          },
        },
      });

      if (result.count === 0) {
        throw new CartServiceError(
          "Cart item not found",
          404,
        );
      }

      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            orderBy: {
              createdAt: "asc",
            },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  sku: true,
                  price: true,
                  status: true,
                },
              },
            },
          },
        },
      });

      return cart;
    });
  } catch (error) {
    if (error instanceof CartServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new CartServiceError(
        "Cart was modified concurrently. Please try again.",
        409,
      );
    }

    throw error;
  }
}

export async function clearCart(userId: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      // Remove all items belonging to this customer's cart.
      await tx.cartItem.deleteMany({
        where: {
          cart: {
            userId,
          },
        },
      });

      // Return the now-empty cart.
      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            orderBy: {
              createdAt: "asc",
            },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  sku: true,
                  price: true,
                  status: true,
                },
              },
            },
          },
        },
      });

      return cart;
    });
  } catch (error) {
    if (error instanceof CartServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new CartServiceError(
        "Cart was modified concurrently. Please try again.",
        409,
      );
    }

    throw error;
  }
}
