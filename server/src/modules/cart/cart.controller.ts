
import { RequestHandler } from "express";
import { getCart } from "./cart.service.js";





export const getCartController : RequestHandler = async (req, res, next) => {
  try {
    const userId = res.locals.auth.userId;

    const cart = await getCart(userId);

    return res.status(200).json({
      success: true,
      message: "Cart retrieved successfully",
      data: {
        cart: cart ?? { items: [] },
      },
    });
  } catch (error) {
    next(error);
  }
}