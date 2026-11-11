import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./categories.validation.js";

export class CategoryServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "CategoryServiceError";
  }
}

export async function createCategory(input: CreateCategoryInput) {
  try {
    const category = await prisma.category.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        image: input.image,
      },
    });

    return category;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new CategoryServiceError("Category already exists", 409);
    }

    throw error;
  }
}

export async function getCategories(includeInactive = false) {
  const category = await prisma.category.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: {
      name: "asc",
    },
  });

  return category;
}

export async function updateCategory(id: string, input: UpdateCategoryInput) {
  try {
    const category = await prisma.category.update({
      where: {
        id,
      },
      data: input,
    });

    return category;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new CategoryServiceError(
        "A category with this slug already exists",
        409,
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new CategoryServiceError("Category not found", 404);
    }

    throw error;
  }
}

export async function archiveCategory(id: string) {
  try {
    const category = await prisma.category.update({
      where: {
        id,
      },
      data: {
        isActive: false,
      },
    });

    return category;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new CategoryServiceError("Category not found", 404);
    }

    throw error;
  }
}
