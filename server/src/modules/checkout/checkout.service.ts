
import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import type { CheckoutQuoteInput } from "./checkout.validation.js";

export class CheckoutServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "CheckoutServiceError";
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

export async function getCheckoutQuote(
  userId: string,
  input: CheckoutQuoteInput,
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Verify that the selected address belongs to the customer.
        const address = await tx.address.findFirst({
          where: {
            id: input.addressId,
            userId,
          },
          select: {
            id: true,
            label: true,
            recipientName: true,
            phone: true,
            addressLine1: true,
            addressLine2: true,
            city: true,
            state: true,
            postalCode: true,
            country: true,
          },
        });

        if (!address) {
          throw new CheckoutServiceError(
            "Delivery address not found",
            404,
          );
        }

        // 2. Fetch the customer's cart with products and inventory.
        const cart = await tx.cart.findUnique({
          where: {
            userId,
          },
          select: {
            id: true,
            items: {
              orderBy: {
                createdAt: "asc",
              },
              select: {
                id: true,
                quantity: true,
                product: {
                  select: {
                    id: true,
                    name: true,
                    slug: true,
                    sku: true,
                    price: true,
                    unitValue: true,
                    unit: true,
                    status: true,
                    images: {
                      orderBy: {
                        createdAt: "asc",
                      },
                      take: 1,
                      select: {
                        url: true,
                      },
                    },
                    inventory: {
                      select: {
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

        // 3. Reject an empty or missing cart.
        if (!cart || cart.items.length === 0) {
          throw new CheckoutServiceError(
            "Your cart is empty",
            400,
          );
        }

        // 4. Validate products and inventory, and calculate subtotal.
        let subtotal = new Prisma.Decimal(0);

        const items = cart.items.map((item) => {
          const product = item.product;

          if (product.status !== "ACTIVE") {
            throw new CheckoutServiceError(
              `${product.name} is no longer available`,
              409,
            );
          }

          const availableQuantity =
            (product.inventory?.quantity ?? 0) -
            (product.inventory?.reservedQuantity ?? 0);

          if (availableQuantity < item.quantity) {
            throw new CheckoutServiceError(
              `${product.name} has only ${availableQuantity} units available`,
              409,
            );
          }

          const lineTotal = product.price.mul(item.quantity);

          subtotal = subtotal.add(lineTotal);

          return {
            productId: product.id,
            name: product.name,
            slug: product.slug,
            sku: product.sku,
            image: product.images[0]?.url ?? null,
            unitValue: product.unitValue.toString(),
            unit: product.unit,
            unitPrice: product.price.toFixed(2),
            quantity: item.quantity,
            availableQuantity,
            lineTotal: lineTotal.toFixed(2),
          };
        });

        // 5. Initial pricing rules.
        const discountAmount = new Prisma.Decimal(0);
        const deliveryFee = new Prisma.Decimal(0);
        const taxAmount = new Prisma.Decimal(0);

        const total = subtotal
          .sub(discountAmount)
          .add(deliveryFee)
          .add(taxAmount);

        // 6. Return the checkout quote.
        return {
          address,
          items,
          pricing: {
            subtotal: subtotal.toFixed(2),
            discount: discountAmount.toFixed(2),
            deliveryFee: deliveryFee.toFixed(2),
            tax: taxAmount.toFixed(2),
            total: total.toFixed(2),
            currency: "INR",
          },
        };
      },
      {
        isolationLevel: "RepeatableRead",
      },
    );
  } catch (error) {
    if (error instanceof CheckoutServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new CheckoutServiceError(
        "Checkout information changed. Please try again",
        409,
      );
    }

    throw error;
  }
}
