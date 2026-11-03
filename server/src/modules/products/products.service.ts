import { AppError } from "../../utils/AppError.js";



export class ProductServiceError extends AppError {
  constructor(
    message: string,
    statusCode: number,
  ) {
    super(message, statusCode);
    this.name = "ProductServiceError";
  }
}