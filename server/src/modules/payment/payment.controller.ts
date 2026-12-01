import { RequestHandler } from "express";
import {
  createRazorpayOrder,
  processRazorpayWebhookEvent,
  verifyPayment,
  verifyRazorpayWebhookSignature,
} from "./payment.service.js";
import { env } from "../../Config/env.js";
import { razorpayWebhookEnvelopeSchema } from "./payment.validation.js";

export const createPaymentOrderController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const result = await createRazorpayOrder({
      orderId: req.params.orderId as string,
      userId: res.locals.auth.userId,
    });

    return res.status(200).json({
      success: true,
      message: "Payment order created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const verifyPaymentController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const result = await verifyPayment({
      userId: res.locals.auth.userId,
      body: req.body,
    });

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const razorpayWebhookController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET;

  // Never process webhooks without a configured secret.
  if (!webhookSecret) {
    return res.status(503).json({
      success: false,
      message: "Webhook signature verification is not configured",
    });
  }

  // The webhook route must receive the raw request body.
  if (!Buffer.isBuffer(req.body)) {
    return res.status(415).json({
      success: false,
      message: "Expected raw webhook request body",
    });
  }

  const signature = req.headers["x-razorpay-signature"];

  if (typeof signature !== "string") {
    return res.status(400).json({
      success: false,
      message: "Missing Razorpay webhook signature",
    });
  }

  // Verify signature before parsing or processing the payload.
  const isValid = verifyRazorpayWebhookSignature(
    req.body,
    signature,
    webhookSecret,
  );

  if (!isValid) {
    return res.status(400).json({
      success: false,
      message: "Invalid Razorpay webhook signature",
    });
  }

  const eventId = req.headers["x-razorpay-event-id"];

  if (typeof eventId !== "string" || eventId.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: "Missing Razorpay webhook event ID",
    });
  }

  let payload: unknown;

  try {
    payload = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.status(400).json({
      success: false,
      message: "Invalid webhook JSON payload",
    });
  }

  const parsedEnvelope = razorpayWebhookEnvelopeSchema.safeParse(payload);

  if (!parsedEnvelope.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid Razorpay webhook payload",
    });
  }

  try {
    const result = await processRazorpayWebhookEvent({
      eventId: eventId.trim(),
      event: parsedEnvelope.data.event,
      payload: parsedEnvelope.data.payload,
    });

    return res.status(200).json({
      success: true,
      message: "Webhook received",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
