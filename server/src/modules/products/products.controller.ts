import { RequestHandler } from "express";
import { createProductSchema, productListQuerySchema } from "./products.validation.js";
import { createProduct, getProductbySlug, getProducts } from "./products.service.js";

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
