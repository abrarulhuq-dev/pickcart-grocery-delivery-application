import { Router } from "express";
import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";
import { createProductController, getProductBySlugController } from "./products.controller.js";


const router = Router();


router.post('/', authenticate,authorizeRoles('ADMIN'), createProductController);
router.get("/:slug", getProductBySlugController);



export default router;