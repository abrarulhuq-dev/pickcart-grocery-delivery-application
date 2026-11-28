import { RequestHandler } from "express";
import { createRazorpayOrder, verifyPayment } from "./payment.service.js";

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
    if (!Buffer.isBuffer(req.body)) {
      return res.status(415).json({
        success: false,
        message: "Expected a raw webhook request body",
      });
    }

    // Webhook secret is not configured yet.
    // Never process an unverified webhook.
    return res.status(503).json({
      success: false,
      message: "Webhook signature verification is not configured",
    });
  } catch (error) {
    next(error);
  }
};
