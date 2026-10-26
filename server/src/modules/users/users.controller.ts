import type { RequestHandler } from "express";
import { prisma } from "../../lib/prisma.js";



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

    const user = await prisma.user.findUnique({
        where: {
            id: auth.userId
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            avatar: true,
            emailVerified: true,
            createdAt: true
        }
    })

    if(!user){
        return res.status(404).json({
            success: false,
            message: "User account no longer exists",
        })
    }

    return res.status(200).json({
        success: true,
        data: user
    })

    
   } catch (error) {

    return next(error);
    
   }


}