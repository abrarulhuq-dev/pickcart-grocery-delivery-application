import { Router } from "express";
import { authenticate } from "../auth/auth.middleware.js";
import { getCurrentUserController, updateUserProfileController } from "./users.controller.js";



const router = Router();


router.get("/me", authenticate, getCurrentUserController);
router.patch("/me", authenticate, updateUserProfileController);

export default router;