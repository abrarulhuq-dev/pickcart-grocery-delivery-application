import type { Request, Response, NextFunction } from "express";
import { getCheckoutQuote } from "./checkout.service.js";
import type { CheckoutQuoteInput } from "./checkout.validation.js";

export async function getCheckoutQuoteController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = res.locals.auth.userId;

    const result = await getCheckoutQuote(
      userId,
      req.body as CheckoutQuoteInput,
    );

    res.status(200).json({
      success: true,
      message: "Checkout quote retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}