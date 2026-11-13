import { Router } from "express";
import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";
import { createProductController, getProductBySlugController, getProductsController, updateProductController } from "./products.controller.js";


const router = Router();


router.post('/', authenticate,authorizeRoles('ADMIN'), createProductController);
router.get("/:slug", getProductBySlugController);
router.get("/", getProductsController);
router.patch("/:id", authenticate, authorizeRoles("ADMIN"), updateProductController);



export default router;