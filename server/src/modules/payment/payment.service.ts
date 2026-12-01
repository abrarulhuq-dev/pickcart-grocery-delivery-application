import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { razorpay } from "../../lib/razorpay.js";
import { env } from "../../Config/env.js";
import {
  razorpayWebhookPaymentSchema,
  VerifyPaymentInput,
} from "./payment.validation.js";
import { Prisma } from "../../../generated/prisma/client.js";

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

type CreateRazorpayOrderInput = {
  orderId: string;
  userId: string;
};

type VerifyGatewayPaymentInput = {
  userId: string;
  body: VerifyPaymentInput;
};

type CapturePaymentInput = {
  paymentId: string;
  razorpayPaymentId: string;
};

type VerifyPaymentServiceInput = {
  userId: string;
  body: VerifyPaymentInput;
};

type ProcessRazorpayWebhookInput = {
  eventId: string;
  event: string;
  payload: unknown;
};

function verifyRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string,
): boolean {
  const expectedSignature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "hex");
  const receivedBuffer = Buffer.from(signature, "hex");

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !/^[a-fA-F0-9]+$/.test(signature)
  ) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, receivedBuffer);
}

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

export async function createRazorpayOrder({
  orderId,
  userId,
}: CreateRazorpayOrderInput) {
  const reservation = await reservePaymentAttempt({
    orderId,
    userId,
  });

  const { payment, order } = reservation;

  // An existing attempt must already have a gateway order
  // before it can be reused for Checkout.
  if (!reservation.isNewAttempt) {
    if (payment.gatewayOrderId) {
      return {
        paymentId: payment.id,
        orderId: order.id,
        razorpayOrderId: payment.gatewayOrderId,
        amount: payment.amountPaise,
        currency: payment.currency,
        keyId: env.RAZORPAY_KEY_ID,
      };
    }

    if (payment.status === "CREATING") {
      try {
        const existingOrders = await razorpay.orders.all({
          receipt: payment.receipt,
          count: 1,
        });

        const recoveredOrder = existingOrders.items.find(
          (gatewayOrder) => gatewayOrder.receipt === payment.receipt,
        );

        if (!recoveredOrder) {
          throw new PaymentServiceError(
            "Payment order is still being processed. Please try again shortly",
            409,
          );
        }

        if (
          recoveredOrder.amount !== payment.amountPaise ||
          recoveredOrder.currency !== payment.currency
        ) {
          throw new PaymentServiceError(
            "Payment order details do not match",
            409,
          );
        }

        const updateResult = await prisma.payment.updateMany({
          where: {
            id: payment.id,
            status: "CREATING",
            gatewayOrderId: null,
          },
          data: {
            gatewayOrderId: recoveredOrder.id,
            status: "CREATED",
          },
        });

        if (updateResult.count !== 1) {
          throw new PaymentServiceError(
            "Payment attempt changed while it was being recovered. Please retry",
            409,
          );
        }

        const updatedPayment = await prisma.payment.findUniqueOrThrow({
          where: { id: payment.id },
        });

        return {
          paymentId: updatedPayment.id,
          orderId: order.id,
          razorpayOrderId: recoveredOrder.id,
          amount: updatedPayment.amountPaise,
          currency: updatedPayment.currency,
          keyId: env.RAZORPAY_KEY_ID,
        };
      } catch (error) {
        if (error instanceof PaymentServiceError) {
          throw error;
        }

        throw new PaymentServiceError(
          "Unable to recover the payment order. Please try again shortly",
          502,
        );
      }
    }

    throw new PaymentServiceError("Payment attempt cannot be reused", 409);
  }

  try {
    const razorpayOrder = await razorpay.orders.create({
      amount: payment.amountPaise,
      currency: payment.currency,
      receipt: payment.receipt,
      notes: {
        internalPaymentId: payment.id,
        internalOrderId: order.id,
      },
    });

    const updatedPayment = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        gatewayOrderId: razorpayOrder.id,
        status: "CREATED",
      },
    });

    return {
      paymentId: updatedPayment.id,
      orderId: order.id,
      razorpayOrderId: razorpayOrder.id,
      amount: updatedPayment.amountPaise,
      currency: updatedPayment.currency,
      keyId: env.RAZORPAY_KEY_ID,
    };
  } catch (error) {
    // If the gateway order was created but saving it failed,
    // keep CREATING so we don't accidentally create another order.
    if (error instanceof PaymentServiceError) {
      throw error;
    }

    // A failure before a gateway order is persisted needs
    // reconciliation; do not silently allow another attempt.
    throw new PaymentServiceError(
      "Unable to create or save the payment order. Please contact support if the issue persists",
      502,
    );
  }
}

async function fetchAndValidateGatewayPayment({
  userId,
  body,
}: VerifyGatewayPaymentInput) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

  // 1. Find the payment attempt belonging to this customer.
  const payment = await prisma.payment.findFirst({
    where: {
      gatewayOrderId: razorpay_order_id,
      order: {
        userId,
      },
    },
    include: {
      order: {
        select: {
          id: true,
          status: true,
          paymentStatus: true,
        },
      },
    },
  });

  if (!payment) {
    throw new PaymentServiceError("Payment attempt not found", 404);
  }

  // 2. Verify the checkout signature.
  const isValidSignature = verifyRazorpaySignature(
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  );

  if (!isValidSignature) {
    throw new PaymentServiceError("Invalid payment signature", 400);
  }

  // 3. Fetch payment details directly from Razorpay.
  let gatewayPayment;

  try {
    gatewayPayment = await razorpay.payments.fetch(razorpay_payment_id);
  } catch {
    throw new PaymentServiceError(
      "Unable to verify payment with Razorpay",
      502,
    );
  }

  // 4. Verify that the gateway payment belongs to our attempt.
  if (
    gatewayPayment.order_id !== payment.gatewayOrderId ||
    gatewayPayment.amount !== payment.amountPaise ||
    gatewayPayment.currency !== payment.currency
  ) {
    throw new PaymentServiceError(
      "Payment details do not match our records",
      409,
    );
  }

  // 5. Only a captured payment is considered successful.
  if (gatewayPayment.status !== "captured") {
    throw new PaymentServiceError("Payment has not been captured", 409);
  }

  return {
    payment,
    gatewayPayment,
  };
}

async function markPaymentAsCapturedInTransaction(
  tx: Prisma.TransactionClient,
  { paymentId, razorpayPaymentId }: CapturePaymentInput,
) {
  // First, find the order ID associated with this payment.
  const initialPayment = await tx.payment.findUnique({
    where: { id: paymentId },
    select: { orderId: true },
  });

  if (!initialPayment) {
    throw new PaymentServiceError("Payment attempt not found", 404);
  }

  // Lock the order first to coordinate with order operations.
  await tx.$queryRaw`
      SELECT "id"
      FROM "orders"
      WHERE "id" = ${initialPayment.orderId}::uuid
      FOR UPDATE
    `;

  // Then lock the payment attempt.
  await tx.$queryRaw`
      SELECT "id"
      FROM "payments"
      WHERE "id" = ${paymentId}::uuid
      FOR UPDATE
    `;

  // Re-read after acquiring locks so we see the latest state.
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: {
        select: {
          id: true,
          paymentStatus: true,
        },
      },
    },
  });

  if (!payment) {
    throw new PaymentServiceError("Payment attempt not found", 404);
  }

  // An identical callback has already been processed.
  if (
    payment.status === "CAPTURED" &&
    payment.gatewayPaymentId === razorpayPaymentId &&
    payment.order.paymentStatus === "PAID"
  ) {
    return {
      payment,
      alreadyProcessed: true,
    };
  }

  // Never allow a different payment ID to overwrite this attempt.
  if (payment.status === "CAPTURED" || payment.gatewayPaymentId !== null) {
    throw new PaymentServiceError(
      "Payment attempt has already been processed",
      409,
    );
  }

  if (!["CREATED", "AUTHORIZED"].includes(payment.status)) {
    throw new PaymentServiceError(
      "Payment attempt cannot be captured in its current state",
      409,
    );
  }

  const paymentUpdate = await tx.payment.updateMany({
    where: {
      id: paymentId,
      status: {
        in: ["CREATED", "AUTHORIZED"],
      },
      gatewayPaymentId: null,
    },
    data: {
      gatewayPaymentId: razorpayPaymentId,
      status: "CAPTURED",
    },
  });

  if (paymentUpdate.count !== 1) {
    throw new PaymentServiceError(
      "Payment attempt has already been processed or changed",
      409,
    );
  }

  const orderUpdate = await tx.order.updateMany({
    where: {
      id: payment.order.id,
      paymentStatus: "PENDING",
      status: {
        notIn: ["CANCELLED", "FAILED"],
      },
    },
    data: {
      paymentStatus: "PAID",
    },
  });

  if (orderUpdate.count !== 1) {
    throw new PaymentServiceError("Order cannot be marked as paid", 409);
  }

  const updatedPayment = await tx.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: {
      order: {
        select: {
          id: true,
          paymentStatus: true,
        },
      },
    },
  });

  return {
    payment: updatedPayment,
    alreadyProcessed: false,
  };
}

async function markPaymentAsCaptured({
  paymentId,
  razorpayPaymentId,
}: CapturePaymentInput) {
  return prisma.$transaction(async (tx) => {
    return markPaymentAsCapturedInTransaction(tx, {
      paymentId,
      razorpayPaymentId,
    });
  });
}

export async function verifyPayment({
  userId,
  body,
}: VerifyPaymentServiceInput) {
  const { payment, gatewayPayment } = await fetchAndValidateGatewayPayment({
    userId,
    body,
  });

  const result = await markPaymentAsCaptured({
    paymentId: payment.id,
    razorpayPaymentId: gatewayPayment.id,
  });

  return {
    orderId: payment.orderId,
    paymentId: result.payment.id,
    paymentStatus: result.payment.status,
    orderPaymentStatus: result.payment.order.paymentStatus,
    alreadyProcessed: result.alreadyProcessed,
  };
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer,
  signature: string,
  secret: string,
): boolean {
  // Razorpay sends a 64-character hexadecimal SHA-256 signature.
  if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
    return false;
  }

  const expectedSignature = createHmac("sha256", secret)
    .update(rawBody)
    .digest();

  const receivedSignature = Buffer.from(signature, "hex");

  // Compare signatures in constant time.
  return timingSafeEqual(expectedSignature, receivedSignature);
}

async function captureWebhookPaymentInTransaction(
  tx: Prisma.TransactionClient,
  {
    payment,
    razorpayPaymentId,
  }: {
    payment: {
      id: string;
      orderId: string;
      status: string;
      gatewayPaymentId: string | null;
    };
    razorpayPaymentId: string;
  },
): Promise<{ reviewRequired: boolean }> {
  // The caller already holds the order and payment row locks.

  const order = await tx.order.findUnique({
    where: { id: payment.orderId },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
    },
  });

  if (!order) {
    throw new PaymentServiceError("Order not found", 404);
  }

  // An identical captured callback is safe to process again.
  if (
    payment.status === "CAPTURED" &&
    payment.gatewayPaymentId === razorpayPaymentId
  ) {
    const anotherCapturedPayment = await tx.payment.findFirst({
      where: {
        orderId: payment.orderId,
        id: { not: payment.id },
        status: "CAPTURED",
      },
      select: { id: true },
    });

    return {
      reviewRequired:
        order.status === "CANCELLED" ||
        order.status === "FAILED" ||
        order.paymentStatus !== "PAID" ||
        anotherCapturedPayment !== null,
    };
  }

  // Never overwrite an existing gateway payment ID.
  if (payment.gatewayPaymentId !== null) {
    return {
      reviewRequired: true,
    };
  }

  // A captured event takes precedence over a stale failed event.
  if (!["CREATED", "AUTHORIZED", "FAILED"].includes(payment.status)) {
    throw new PaymentServiceError(
      "Payment attempt cannot be captured in its current state",
      409,
    );
  }

  const paymentUpdate = await tx.payment.updateMany({
    where: {
      id: payment.id,
      status: {
        in: ["CREATED", "AUTHORIZED", "FAILED"],
      },
      gatewayPaymentId: null,
    },
    data: {
      gatewayPaymentId: razorpayPaymentId,
      status: "CAPTURED",
    },
  });

  if (paymentUpdate.count !== 1) {
    throw new PaymentServiceError(
      "Payment attempt has already been processed or changed",
      409,
    );
  }

  // Another attempt may already have successfully captured payment.
  const anotherCapturedPayment = await tx.payment.findFirst({
    where: {
      orderId: payment.orderId,
      id: { not: payment.id },
      status: "CAPTURED",
    },
    select: { id: true },
  });

  // Only mark the order paid when this is its first valid capture
  // and the order is still eligible for payment.
  if (
    order.paymentStatus === "PENDING" &&
    !["CANCELLED", "FAILED"].includes(order.status) &&
    !anotherCapturedPayment
  ) {
    const orderUpdate = await tx.order.updateMany({
      where: {
        id: order.id,
        paymentStatus: "PENDING",
        status: {
          notIn: ["CANCELLED", "FAILED"],
        },
      },
      data: {
        paymentStatus: "PAID",
      },
    });

    if (orderUpdate.count === 1) {
      return { reviewRequired: false };
    }
  }

  // The captured charge is preserved, but requires reconciliation.
  return { reviewRequired: true };
}

export async function processRazorpayWebhookEvent({
  eventId,
  event,
  payload,
}: ProcessRazorpayWebhookInput) {
  const supportedEvents = ["payment.captured", "payment.failed"];

  // Validate payment payload only for events we support.
  let gatewayPayment:
    | {
        id: string;
        order_id: string;
        amount: number;
        currency: string;
        status: string;
        error_code?: string | null;
        error_description?: string | null;
      }
    | undefined;

  if (supportedEvents.includes(event)) {
    const parsedPayload = razorpayWebhookPaymentSchema.safeParse(payload);

    if (!parsedPayload.success) {
      throw new PaymentServiceError(
        "Invalid Razorpay webhook payment payload",
        400,
      );
    }

    gatewayPayment = parsedPayload.data.payment.entity;
  }

  return prisma.$transaction(async (tx) => {
    // 1. Register the event.
    // skipDuplicates prevents processing the same Razorpay event twice.
    const eventInsert = await tx.razorpayWebhookEvent.createMany({
      data: {
        eventId,
        event,
        status: "IGNORED",
      },
      skipDuplicates: true,
    });

    // An event with this ID has already been recorded.
    if (eventInsert.count === 0) {
      return {
        duplicate: true,
        status: "DUPLICATE" as const,
      };
    }

    // 2. Ignore events that we don't currently support.
    if (!gatewayPayment) {
      await tx.razorpayWebhookEvent.update({
        where: { eventId },
        data: {
          status: "IGNORED",
          processedAt: new Date(),
        },
      });

      return {
        duplicate: false,
        status: "IGNORED" as const,
      };
    }

    // 3. Find our internal payment attempt.
    const initialPayment = await tx.payment.findFirst({
      where: {
        gatewayOrderId: gatewayPayment.order_id,
      },
      select: {
        id: true,
        orderId: true,
      },
    });

    // A valid Razorpay event may refer to an order that
    // does not belong to our application.
    if (!initialPayment) {
      await tx.razorpayWebhookEvent.update({
        where: { eventId },
        data: {
          status: "IGNORED",
          processedAt: new Date(),
        },
      });

      return {
        duplicate: false,
        status: "IGNORED" as const,
      };
    }

    // 4. Lock the order first.
    await tx.$queryRaw`
      SELECT "id"
      FROM "orders"
      WHERE "id" = ${initialPayment.orderId}::uuid
      FOR UPDATE
    `;

    // Then lock the payment attempt.
    await tx.$queryRaw`
      SELECT "id"
      FROM "payments"
      WHERE "id" = ${initialPayment.id}::uuid
      FOR UPDATE
    `;

    // 5. Re-read the payment after acquiring locks.
    const payment = await tx.payment.findUnique({
      where: {
        id: initialPayment.id,
      },
    });

    if (!payment) {
      throw new PaymentServiceError("Payment attempt not found", 404);
    }

    // 6. Verify the gateway details against our database.
    if (
      payment.gatewayOrderId !== gatewayPayment.order_id ||
      payment.amountPaise !== gatewayPayment.amount ||
      payment.currency !== gatewayPayment.currency
    ) {
      throw new PaymentServiceError(
        "Webhook payment details do not match our records",
        409,
      );
    }

    // 7. Handle payment.captured.

    // 7. Handle payment.captured.
    if (event === "payment.captured") {
      if (gatewayPayment.status !== "captured") {
        throw new PaymentServiceError("Razorpay payment is not captured", 409);
      }

      const captureResult = await captureWebhookPaymentInTransaction(tx, {
        payment: {
          id: payment.id,
          orderId: payment.orderId,
          status: payment.status,
          gatewayPaymentId: payment.gatewayPaymentId,
        },
        razorpayPaymentId: gatewayPayment.id,
      });

      const eventStatus = captureResult.reviewRequired
        ? "REVIEW_REQUIRED"
        : "PROCESSED";

      await tx.razorpayWebhookEvent.update({
        where: { eventId },
        data: {
          status: eventStatus,
          gatewayPaymentId: gatewayPayment.id,
          gatewayOrderId: gatewayPayment.order_id,
          amountPaise: gatewayPayment.amount,
          currency: gatewayPayment.currency,
          processedAt: new Date(),
        },
      });

      return {
        duplicate: false,
        status: eventStatus,
      };
    }

    // 8. Handle payment.failed.
    if (event === "payment.failed") {
      if (gatewayPayment.status !== "failed") {
        throw new PaymentServiceError(
          "Razorpay payment is not in failed status",
          409,
        );
      }

      // Never overwrite an already captured payment.
      if (payment.status === "CAPTURED" || payment.gatewayPaymentId !== null) {
        await tx.razorpayWebhookEvent.update({
          where: { eventId },
          data: {
            status: "IGNORED",
            processedAt: new Date(),
          },
        });

        return {
          duplicate: false,
          status: "IGNORED" as const,
        };
      }

      // A previous failed event may already have updated this attempt.
      if (payment.status === "FAILED") {
        await tx.razorpayWebhookEvent.update({
          where: { eventId },
          data: {
            status: "PROCESSED",
            processedAt: new Date(),
          },
        });

        return {
          duplicate: false,
          status: "PROCESSED" as const,
        };
      }

      if (!["CREATING", "CREATED", "AUTHORIZED"].includes(payment.status)) {
        throw new PaymentServiceError(
          "Payment attempt cannot be marked as failed",
          409,
        );
      }

      const paymentUpdate = await tx.payment.updateMany({
        where: {
          id: payment.id,
          status: {
            in: ["CREATING", "CREATED", "AUTHORIZED"],
          },
          gatewayPaymentId: null,
        },
        data: {
          status: "FAILED",
          failureCode: gatewayPayment.error_code ?? null,
          failureDescription: gatewayPayment.error_description ?? null,
        },
      });

      if (paymentUpdate.count !== 1) {
        throw new PaymentServiceError(
          "Payment attempt has already been processed or changed",
          409,
        );
      }

      await tx.razorpayWebhookEvent.update({
        where: { eventId },
        data: {
          status: "PROCESSED",
          processedAt: new Date(),
        },
      });

      return {
        duplicate: false,
        status: "PROCESSED" as const,
      };
    }

    throw new PaymentServiceError("Unsupported Razorpay webhook event", 400);
  });
}
