import { dotenvConfig } from "./env.js"
export const setCookies={
    accessCookie:{
        httpOnly:true,
        sameSite:dotenvConfig.sameSite,
        secure:dotenvConfig.secure,
        maxAge:dotenvConfig.accessMaxAge,
    },
    referseCookie:{
        httpOnly:true,
        sameSite:dotenvConfig.sameSite,
        secure:dotenvConfig.secure,
        maxAge:dotenvConfig.referseMaxAge
    }
}