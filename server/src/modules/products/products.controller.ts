import { RequestHandler } from "express";

import {
  createProduct,
  getProductbySlug,
  getProducts,
  updateProduct,
} from "./products.service.js";
import z from "zod";
import { ProductListQuery } from "./products.validation.js";

export const createProductController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const product = await createProduct(req.body);

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

export const getProductBySlugController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { slug } = req.params as { slug: string };

    const product = await getProductbySlug(slug);

    return res.status(200).json({
      success: true,
      message: "Product retrieved successfully",
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

export const getProductsController: RequestHandler = async (req, res, next) => {
  try {
    const result = await getProducts(req.query as unknown as ProductListQuery);

    return res.status(200).json({
      success: true,
      message: "Products retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProductController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { id } = req.params as { id: string };

    const product = await updateProduct(id, req.body);

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};
