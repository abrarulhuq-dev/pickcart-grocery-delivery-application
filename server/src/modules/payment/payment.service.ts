import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";

export class PaymentServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "PaymentServiceError";
  }
}

const MAX_PAYMENT_ATTEMPTS = 3;

type ReservePaymentAttemptInput = {
  orderId: string;
  userId: string;
};

export async function reservePaymentAttempt({
  orderId,
  userId,
}: ReservePaymentAttemptInput) {
  return prisma.$transaction(async (tx) => {
    // Lock this order so concurrent requests cannot reserve
    // multiple attempts for the same order simultaneously.
    await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"
      FROM "orders"
      WHERE "id" = ${orderId}::uuid
        AND "userId" = ${userId}::uuid
      FOR UPDATE
    `;

    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      select: {
        id: true,
        total: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
      },
    });

    if (!order) {
      throw new PaymentServiceError("Order not found", 404);
    }

    if (order.paymentMethod !== "ONLINE") {
      throw new PaymentServiceError(
        "This order does not use online payment",
        400,
      );
    }

    if (order.status === "CANCELLED" || order.status === "FAILED") {
      throw new PaymentServiceError(
        "Payment is not allowed for this order",
        400,
      );
    }

    if (order.paymentStatus === "PAID") {
      throw new PaymentServiceError("This order has already been paid", 409);
    }

    if (order.paymentStatus === "REFUNDED") {
      throw new PaymentServiceError(
        "This order has already been refunded",
        409,
      );
    }

    // Reuse an existing active attempt rather than creating another.
    const activeAttempt = await tx.payment.findFirst({
      where: {
        orderId,
        status: {
          in: ["CREATING", "CREATED", "AUTHORIZED"],
        },
      },
    });

    if (activeAttempt) {
      return {
        order,
        payment: activeAttempt,
        isNewAttempt: false,
      };
    }

    const attemptCount = await tx.payment.count({
      where: { orderId },
    });

    if (attemptCount >= MAX_PAYMENT_ATTEMPTS) {
      throw new PaymentServiceError(
        "Maximum payment attempts reached for this order",
        409,
      );
    }

    const amountPaise = order.total.mul(100).toNumber();

    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      throw new PaymentServiceError("Invalid order payment amount", 400);
    }

    const payment = await tx.payment.create({
      data: {
        orderId,
        attemptNumber: attemptCount + 1,
        amountPaise,
        receipt: randomUUID(),
        currency: "INR",
        gateway: "RAZORPAY",
        status: "CREATING",
      },
    });

    return {
      order,
      payment,
      isNewAttempt: true,
    };
  });
}
