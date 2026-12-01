import { z } from "zod";

export const createPaymentOrderSchema = z.object({
  orderId: z.string().uuid("Invalid order ID"),
});

export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export const getPaymentStatusSchema = z.object({
  orderId: z.string().uuid("Invalid order ID"),
});

// Basic structure shared by Razorpay webhook events.
export const razorpayWebhookEnvelopeSchema = z.object({
  event: z.string().min(1),
  payload: z.unknown(),
});

// Payment details used by payment.captured and payment.failed.
export const razorpayWebhookPaymentSchema = z.object({
  payment: z.object({
    entity: z.object({
      id: z.string().min(1),
      order_id: z.string().min(1),
      amount: z.number().int().positive(),
      currency: z.string().min(1),
      status: z.string().min(1),
      error_code: z.string().nullable().optional(),
      error_description: z.string().nullable().optional(),
    }),
  }),
});

export type CreatePaymentOrderInput = z.infer<typeof createPaymentOrderSchema>;

export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;

export type GetPaymentStatusInput = z.infer<typeof getPaymentStatusSchema>;
