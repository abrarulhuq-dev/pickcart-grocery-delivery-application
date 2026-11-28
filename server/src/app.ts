import express, { NextFunction, Request, Response } from "express";
import cors from "cors";  
import helmet from "helmet";  
import { env } from "./Config/env.js";
import cookieParser from "cookie-parser";


import healthRoutes from "./routes/health.routes.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from "./modules/users/users.routes.js";
import productRoutes from "./modules/products/products.routes.js";
import categoryRoutes from "./modules/categories/categories.routes.js";
import inventoryRoutes from "./modules/inventory/inventory.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";
import addressRoutes from "./modules/address/address.routes.js";
import checkoutroutes from "./modules/checkout/checkout.routes.js";
import orderRoutes from "./modules/orders/order.routes.js";
import paymentRoutes from "./modules/payment/payment.routes.js";
 

const app = express();

// security and request-parsing handling
app.disable("x-powered-by"); // Disable the "X-Powered-By" header for security reasons
app.use(helmet()); // Use helmet middleware to enhance security by setting various HTTP headers

app.use(cookieParser()); // Parse cookies

app.use(cors({
    origin: env.FRONTEND_URL, // Allow requests only from the specified frontend URL
    credentials: true
}));

// Razorpay webhook must receive the raw request body first.
app.use("/api/payment/webhook", express.raw({
  type: "application/json",
  limit: "1mb"
}))

app.use(express.json( {limit : "50mb" } )); 

// application routes
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes)
app.use("/api/users", userRoutes)
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/address", addressRoutes);
app.use("/api/checkout", checkoutroutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payment", paymentRoutes);


// 404 error handler
app.use((_req : Request, res : Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found"
  });
});

// centralized error handler
app.use(errorHandler);



export default app;