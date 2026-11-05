import { Router } from "express";
import { authenticate, authorizeRoles } from "../auth/auth.middleware.js";
import { createProductController } from "./products.controller.js";


const router = Router();


router.post('/', authenticate,authorizeRoles('ADMIN'), createProductController);



export default router;