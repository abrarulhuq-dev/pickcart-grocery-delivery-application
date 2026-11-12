import { RequestHandler } from "express";
import { createProductSchema, productListQuerySchema, updateProductSchema } from "./products.validation.js";
import { createProduct, getProductbySlug, getProducts, updateProduct } from "./products.service.js";
import z from "zod";

export const createProductController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const validation = createProductSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product data",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }


    const product = await createProduct(validation.data);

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

export const getProductsController : RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    // 1. Validate query parameters
    const validation = productListQuerySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    // 2. Call service with validated data
    const result = await getProducts(validation.data);

    // 3. Return response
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
    // 1. Get the product ID from the URL.
    const { id } = req.params as { id: string };

    // 2. Validate the product ID.
    const idValidation = z.string().uuid().safeParse(id);

    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    // 3. Validate the request body.
    const validation = updateProductSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product data",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // 4. Update the product.
    const product = await updateProduct(id, validation.data);

    // 5. Return the updated product.
    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

