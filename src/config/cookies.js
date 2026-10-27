import Cookies from 'cookies';
import { dotenvConfig } from './env.js';

/**
 * Default secure cookie configurations
 */
export const DEFAULT_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: dotenvConfig.cookieSecure,
    sameSite: dotenvConfig.cookieSameSite || 'lax',
    path: '/',
};

/**
 * Calculates maxAge in milliseconds from string or number
 * (e.g. '15m' -> 900000ms, '7d' -> 604800000ms)
 */
const parseExpiresToMs = (val, defaultMs = 7 * 24 * 60 * 60 * 1000) => {
    if (typeof val === 'number') return val;
    if (!val || typeof val !== 'string') return defaultMs;

    const unit = val.slice(-1).toLowerCase();
    const amount = parseInt(val.slice(0, -1), 10);

    if (isNaN(amount)) return defaultMs;

    switch (unit) {
        case 's': return amount * 1000;
        case 'm': return amount * 60 * 1000;
        case 'h': return amount * 60 * 60 * 1000;
        case 'd': return amount * 24 * 60 * 60 * 1000;
        default: return defaultMs;
    }
};

/**
 * Set an HTTP cookie on the response
 * 
 * Supports both signatures:
 * 1. setCookies(res, cookiesName, payload, options)
 * 2. setCookies(cookiesName, payload, options) -> returns a function (res) => void
 * 
 * @param {Object|string} resOrName - Express response object OR cookie name
 * @param {string} nameOrPayload - Cookie name OR payload/value
 * @param {*} [payloadOrOptions] - Payload/value OR options
 * @param {Object} [customOptions] - Custom cookie options
 */
export const setCookies = (resOrName, nameOrPayload, payloadOrOptions, customOptions = {}) => {
    // If called with res as the first argument: setCookies(res, name, payload, options)
    if (resOrName && (typeof resOrName.cookie === 'function' || typeof resOrName.setHeader === 'function')) {
        const res = resOrName;
        const cookieName = nameOrPayload;
        const payload = payloadOrOptions;
        const options = customOptions || {};

        let defaultMaxAge = parseExpiresToMs(dotenvConfig.refreshExpiresIn);
        if (typeof cookieName === 'string' && cookieName.toLowerCase().includes('access')) {
            defaultMaxAge = parseExpiresToMs(dotenvConfig.accessExpiresIn, 15 * 60 * 1000);
        }

        const cookieOptions = {
            ...DEFAULT_COOKIE_OPTIONS,
            maxAge: options.maxAge ?? defaultMaxAge,
            ...options,
        };

        const stringValue = typeof payload === 'object' ? JSON.stringify(payload) : String(payload);

        // 1. Prefer Express native res.cookie
        if (typeof res.cookie === 'function') {
            res.cookie(cookieName, stringValue, cookieOptions);
            return;
        }

        // 2. Fallback to 'cookies' library if native res.cookie not present
        const req = res.req || {};
        const cookiesInstance = new Cookies(req, res, { secure: cookieOptions.secure });
        cookiesInstance.set(cookieName, stringValue, cookieOptions);
        return;
    }

    // If called without res: setCookies(cookieName, payload, options) -> curried setter (res) => void
    const cookieName = resOrName;
    const payload = nameOrPayload;
    const options = payloadOrOptions || {};

    return (res) => setCookies(res, cookieName, payload, options);
};

/**
 * Clear a cookie from the response
 * @param {Object} res - Express response object
 * @param {string} cookieName - Cookie name to clear
 * @param {Object} [options] - Cookie options
 */
export const clearCookie = (res, cookieName, options = {}) => {
    const clearOptions = {
        ...DEFAULT_COOKIE_OPTIONS,
        ...options,
        maxAge: 0,
        expires: new Date(0),
    };

    if (typeof res.clearCookie === 'function') {
        res.clearCookie(cookieName, clearOptions);
        return;
    }

    const req = res.req || {};
    const cookiesInstance = new Cookies(req, res);
    cookiesInstance.set(cookieName, '', clearOptions);
};

/**
 * Retrieve a cookie value from the request
 * @param {Object} req - Express request object
 * @param {string} cookieName - Cookie name to retrieve
 * @returns {string|null} Cookie value
 */
export const getCookie = (req, cookieName) => {
    if (!req) return null;

    // Check parsed req.cookies
    if (req.cookies && req.cookies[cookieName]) {
        return req.cookies[cookieName];
    }

    // Check raw Cookie header
    if (req.headers && req.headers.cookie) {
        const cookiesInstance = new Cookies(req, null);
        return cookiesInstance.get(cookieName) || null;
    }

    return null;
};
