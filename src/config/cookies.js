import { ACCESS_COOKIE, REFRESH_COOKIES } from "../shared/constants/common.js";
import { dotenvConfig } from "./env.js";

const sameSite = dotenvConfig.cookieSameSite || dotenvConfig.sameSite || "lax";
const secure = typeof dotenvConfig.cookieSecure === 'boolean' 
    ? dotenvConfig.cookieSecure 
    : dotenvConfig.secure === true;

export const setCookies = {
    accessCookie: {
        httpOnly: true,
        sameSite,
        secure,
        path: "/",
        maxAge: Number(dotenvConfig.accessMaxAge) || 900000,
    },
    referseCookie: {
        httpOnly: true,
        sameSite,
        secure,
        path: "/",
        maxAge: Number(dotenvConfig.referseMaxAge) || 604800000,
    }
};

export const setAuthCookies = (res, accessToken, refreshToken) => {
    res.cookie(ACCESS_COOKIE, accessToken, setCookies.accessCookie);
    res.cookie(REFRESH_COOKIES, refreshToken, setCookies.referseCookie);
};

export const setAccessCookie = (res, accessToken) => {
    res.cookie(ACCESS_COOKIE, accessToken, setCookies.accessCookie);
};

export const clearAuthCookies = (res) => {
    res.clearCookie(ACCESS_COOKIE, { ...setCookies.accessCookie, maxAge: 0 });
    res.clearCookie(REFRESH_COOKIES, { ...setCookies.referseCookie, maxAge: 0 });
};
