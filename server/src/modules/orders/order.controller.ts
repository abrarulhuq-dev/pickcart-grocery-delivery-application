import type { Request, Response, NextFunction, RequestHandler } from "express";
import {
  cancelCustomerOrder,
  createOrder,
  getAdminOrders,
  getCustomerOrderDetails,
  getCustomerOrders,
  updateOrderStatus,
} from "./order.service.js";
import type { CreateOrderInput, ListOrdersInput } from "./order.validation.js";
import { OrderStatus } from "../../../generated/prisma/enums.js";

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

export const getCustomerOrdersController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const userId = res.locals.auth.userId;

    const result = await getCustomerOrders(
      userId,
      req.query as unknown as ListOrdersInput,
    );

    return res.status(200).json({
      success: true,
      message: "Orders fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getCustomerOrderDetailsController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const userId = res.locals.auth.userId;
    const { orderId } = req.params;

    const order = await getCustomerOrderDetails(userId, orderId as string);

    return res.status(200).json({
      success: true,
      message: "Order fetched successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminOrdersController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const result = await getAdminOrders(
      req.query as unknown as ListOrdersInput,
    );

    return res.status(200).json({
      success: true,
      message: "Orders fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelCustomerOrderController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const userId = res.locals.auth.userId;
    const { orderId } = req.params as { orderId: string };
    const { reason } = req.body as { reason: string };

    const order = await cancelCustomerOrder(userId, orderId, reason);

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatusController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const adminId = res.locals.auth.userId;
    const { orderId } = req.params as { orderId: string };
    const { status, reason } = req.body as {
      status: OrderStatus;
      reason?: string;
    };

    const order = await updateOrderStatus(adminId, orderId, status, reason);

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};
