import { ACCESS_COOKIE, REFRESH_COOKIES } from "../shared/constants/common.js"
import { dotenvConfig } from "./env.js"

export const setCookies={
    accessCookie:{
        httpOnly:true,
        sameSite:dotenvConfig.sameSite,
        secure:dotenvConfig.secure,
        path:"/",
        maxAge:dotenvConfig.accessMaxAge,
    },
    referseCookie:{
        httpOnly:true,
        sameSite:dotenvConfig.sameSite,
        secure:dotenvConfig.secure,
        path:"/api/v1/genereate-access-token",
        maxAge:dotenvConfig.referseMaxAge
    }
}

export const setAuthCookies=async(res,accessToken,referseToken)=>{
    res.cookie(ACCESS_COOKIE,accessToken,setCookies.accessCookie)
    res.cookie(REFRESH_COOKIES,referseToken,setCookies.referseCookie)
}

export const clearCookies=async(res,accessToken,referseToken)=>{
    
}