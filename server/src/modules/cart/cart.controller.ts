import { RequestHandler } from "express";
import {
  addToCart,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItemQuantity,
} from "./cart.service.js";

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

export const updateCartItemQuantityController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const userId = res.locals.auth.userId;
    const { productId } = req.params;
    const { quantity } = req.body;

    const cart = await updateCartItemQuantity(
      userId,
      productId as string,
      quantity,
    );

    return res.status(200).json({
      success: true,
      message: "Cart item quantity updated successfully",
      data: {
        cart,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const removeCartItemController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const userId = res.locals.auth.userId;
    const { productId } = req.params;

    const cart = await removeCartItem(userId, productId as string);

    return res.status(200).json({
      success: true,
      message: "Cart item removed successfully",
      data: {
        cart,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const clearCartController: RequestHandler = async (req, res, next) => {
  try {
    const userId = res.locals.auth.userId;

    const cart = await clearCart(userId);

    return res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
      data: {
        cart,
      },
    });
  } catch (error) {
    next(error);
  }
};
