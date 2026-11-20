import type { Request, Response, NextFunction, RequestHandler } from "express";
import { createOrder } from "./order.service.js";
import type { CreateOrderInput } from "./order.validation.js";

export const createOrderController: RequestHandler = async (req, res, next) => {
  try {
    const userId = res.locals.auth.userId;

    const order = await createOrder(userId, req.body as CreateOrderInput);

    res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};
