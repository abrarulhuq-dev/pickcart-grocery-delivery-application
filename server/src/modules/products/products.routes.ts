import { Router } from "express";
import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";
import { createProductController, getProductBySlugController, getProductsController } from "./products.controller.js";


const router = Router();


router.post('/', authenticate,authorizeRoles('ADMIN'), createProductController);
router.get("/:slug", getProductBySlugController);
router.get("/", getProductsController);



export default router;