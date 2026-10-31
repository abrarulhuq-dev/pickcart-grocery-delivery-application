import type { RequestHandler } from "express";
import { prisma } from "../../lib/prisma.js";
import { getUser } from "./users.service.js";



export const getCurrentUserController: RequestHandler = async (
    req,
    res,
    next
) => {

   try {

     const auth = res.locals.auth as | { userId: string; role: "CUSTOMER" | "ADMIN" } | undefined;

    if(!auth){
        return res.status(401).json({
            success: false,
            message: "Authentication required",
        })
    }

   const user = getUser(auth.userId);

    return res.status(200).json({
        success: true,
        data: user
    })

    
   } catch (error) {

    return next(error);
    
   }


}