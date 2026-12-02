import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { razorpay } from "../../lib/razorpay.js";
import { Refunds } from "razorpay/dist/types/refunds.js";

export class RefundServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "RefundServiceError";
  }
}

const ACTIVE_REFUND_STATUSES = ["REQUESTED", "SUBMITTING", "PENDING"] as const;

type ReserveRefundInput = {
  paymentId: string;
  adminId: string;
  amountPaise: number;
  reason: string;
  requestKey: string;
};

type ReserveRefundResult = {
  refund: Awaited<ReturnType<typeof prisma.paymentRefund.create>>;
  isNewRefund: boolean;
};

type ExecuteRefundInput = {
  refundId: string;
};

export async function reserveRefund({
  paymentId,
  adminId,
  amountPaise,
  reason,
  requestKey,
}: ReserveRefundInput): Promise<ReserveRefundResult> {
  return prisma.$transaction(async (tx) => {
    // First check whether this exact API request was already received.
    const existingRefund = await tx.paymentRefund.findUnique({
      where: { requestKey },
    });

    if (existingRefund) {
      if (
        existingRefund.paymentId !== paymentId ||
        existingRefund.initiatedById !== adminId ||
        existingRefund.amountPaise !== amountPaise ||
        existingRefund.reason !== reason
      ) {
        throw new RefundServiceError(
          "Idempotency key was already used with different refund details",
          409,
        );
      }

      return {
        refund: existingRefund,
        isNewRefund: false,
      };
    }

    // Find the order associated with this payment.
    const initialPayment = await tx.payment.findUnique({
      where: { id: paymentId },
      select: { orderId: true },
    });

    if (!initialPayment) {
      throw new RefundServiceError("Payment not found", 404);
    }

    // Lock in a consistent order: order first, payment second.
    await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"
      FROM "orders"
      WHERE "id" = ${initialPayment.orderId}::uuid
      FOR UPDATE
    `;

    await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"
      FROM "payments"
      WHERE "id" = ${paymentId}::uuid
      FOR UPDATE
    `;

    // Re-read after acquiring the locks.
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      select: {
        id: true,
        orderId: true,
        amountPaise: true,
        currency: true,
        gatewayPaymentId: true,
        status: true,
      },
    });

    if (!payment) {
      throw new RefundServiceError("Payment not found", 404);
    }

    if (payment.status !== "CAPTURED" || !payment.gatewayPaymentId) {
      throw new RefundServiceError(
        "Only captured payments can be refunded",
        409,
      );
    }

    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      throw new RefundServiceError("Invalid refund amount", 400);
    }

    // Include REQUESTED and PENDING refunds in the reserved amount.
    const reservedRefunds = await tx.paymentRefund.aggregate({
      where: {
        paymentId,
        status: {
          in: [...ACTIVE_REFUND_STATUSES, "PROCESSED"],
        },
      },
      _sum: {
        amountPaise: true,
      },
    });

    const alreadyReserved = reservedRefunds._sum.amountPaise ?? 0;

    const remainingRefundable = payment.amountPaise - alreadyReserved;

    if (amountPaise > remainingRefundable) {
      throw new RefundServiceError(
        `Refund exceeds the remaining refundable amount of ${remainingRefundable} paise`,
        409,
      );
    }

    const refund = await tx.paymentRefund.create({
      data: {
        paymentId,
        initiatedById: adminId,
        amountPaise,
        currency: payment.currency,
        reason,
        requestKey,
        receipt: randomUUID(),
        status: "REQUESTED",
      },
    });

    return {
      refund,
      isNewRefund: true,
    };
  });
}

export async function executeRefund({ refundId }: ExecuteRefundInput) {
  const refund = await prisma.paymentRefund.findUnique({
    where: { id: refundId },
    include: {
      payment: {
        select: {
          gatewayPaymentId: true,
          currency: true,
        },
      },
    },
  });

  if (!refund) {
    throw new RefundServiceError("Refund not found", 404);
  }

  // A refund that already has a gateway ID must never be submitted again.
  if (refund.gatewayRefundId) {
    return refund;
  }
  // Atomically claim this refund for execution.
  // Only one concurrent request can change REQUESTED to PENDING here.
  const executionClaim = await prisma.paymentRefund.updateMany({
    where: {
      id: refund.id,
      status: "REQUESTED",
      gatewayRefundId: null,
    },
    data: {
      status: "SUBMITTING",
    },
  });
  if (executionClaim.count !== 1) {
    throw new RefundServiceError(
      "Refund is already being processed or is not eligible for execution",
      409,
    );
  }

  const gatewayPaymentId = refund.payment.gatewayPaymentId;

  if (!gatewayPaymentId) {
    throw new RefundServiceError(
      "Captured Razorpay payment ID is missing",
      409,
    );
  }

  let gatewayRefund: Refunds.RazorpayRefund;

  try {
    gatewayRefund = await razorpay.payments.refund(gatewayPaymentId, {
      amount: refund.amountPaise,
      speed: "normal",
      receipt: refund.receipt,
      notes: {
        internal_refund_id: refund.id,
        order_reason: refund.reason,
      },
    });
  } catch {
    // Do not mark this refund as failed.
    // The request may have reached Razorpay even if we lost its response.
    throw new RefundServiceError(
      "Refund submission could not be confirmed. Reconciliation is required.",
      502,
    );
  }

  if (
    gatewayRefund.payment_id !== gatewayPaymentId ||
    gatewayRefund.amount !== refund.amountPaise ||
    gatewayRefund.currency !== refund.currency
  ) {
    throw new RefundServiceError(
      "Razorpay refund response does not match the requested refund",
      502,
    );
  }

  const statusMap = {
    pending: "PENDING",
    processed: "PROCESSED",
    failed: "FAILED",
  } as const;

  const status = statusMap[gatewayRefund.status];

  return prisma.paymentRefund.update({
    where: { id: refund.id },
    data: {
      gatewayRefundId: gatewayRefund.id,
      status,
      failureCode: null,
      failureDescription: null,
    },
  });
}
