import { z } from "zod";

export const createPaymentOrderSchema = z.object({
  params: z.object({
    orderId: z.string().uuid("Invalid order ID"),
  }),
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
  }),
});

export const getPaymentStatusSchema = z.object({
  params: z.object({
    orderId: z.string().uuid("Invalid order ID"),
  }),
});

export type CreatePaymentOrderInput = z.infer<
  typeof createPaymentOrderSchema
>["params"];

export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>["body"];

export type GetPaymentStatusInput = z.infer<
  typeof getPaymentStatusSchema
>["params"];
