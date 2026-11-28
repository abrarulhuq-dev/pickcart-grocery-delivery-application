import { RequestHandler } from "express";
import { createRazorpayOrder, verifyPayment, verifyRazorpayWebhookSignature } from "./payment.service.js";
import { env } from "../../Config/env.js";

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
  try {
    const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET;

    // Do not accept unverified webhooks.
    if (!webhookSecret) {
      return res.status(503).json({
        success: false,
        message: "Webhook signature verification is not configured",
      });
    }

    if (!Buffer.isBuffer(req.body)) {
      return res.status(415).json({
        success: false,
        message: "Expected a raw webhook request body",
      });
    }

    const signature = req.headers["x-razorpay-signature"];

    if (typeof signature !== "string") {
      return res.status(400).json({
        success: false,
        message: "Missing webhook signature",
      });
    }

    const isValid = verifyRazorpayWebhookSignature(
      req.body,
      signature,
      webhookSecret,
    );

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature",
      });
    }

    // Signature is valid, but event processing is not implemented yet.
    return res.status(501).json({
      success: false,
      message: "Webhook event processing is not implemented",
    });
  } catch (error) {
    next(error);
  }
};
