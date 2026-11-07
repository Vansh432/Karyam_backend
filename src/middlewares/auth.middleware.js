import jwt from 'jsonwebtoken'
import { ACCESS_COOKIE } from '../shared/constants/common.js'
import { verifyToken } from '../shared/utils/Token.utils.js';
import { asyncHandler } from '../shared/utils/asyncHandler.js';

export const authMiddleware=asyncHandler(async(req,res,next)=>{

    const accessToken=req?.cookies.get(ACCESS_COOKIE);
    
    if(!accessToken)return res.status(401).json({
        status:false,
        message:"Access Token not found"
    })
    
    const verifiedToken=await verifyToken(accessToken);
    if(!verifiedToken) return res.status(401).json({
        status:false,
        message:"Token Invalid"
    })
    req.user=verifiedToken?.workspaceId
   next();
})