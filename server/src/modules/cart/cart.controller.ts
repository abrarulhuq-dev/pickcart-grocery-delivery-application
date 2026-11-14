import { RequestHandler } from "express";
import { addToCart, getCart } from "./cart.service.js";

export const addToCartController: RequestHandler = async (req, res, next) => {
  try {
    const userId = res.locals.auth.userId;
    const { productId, quantity } = req.body;

    const cart = await addToCart(userId, productId, quantity);

    return res.status(200).json({
      success: true,
      message: "Product added to cart successfully",
      data: {
        cart,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getCartController: RequestHandler = async (req, res, next) => {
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
};

