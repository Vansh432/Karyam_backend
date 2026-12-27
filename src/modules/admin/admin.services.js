import { createHash, timingSafeEqual } from 'node:crypto';
import { dotenvConfig } from '../../config/env.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { generateAccessToken, verifyToken } from '../../shared/utils/token.utils.js';

const MIN_PASSWORD_LENGTH = 16;
export const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;

// Admin access stays off until a long password is configured. The length requirement is
// what makes guessing impractical, because the login endpoint has no rate limit.
const requireAdminPassword = () => {
    const password = dotenvConfig.adminPassword;
    if (!password || password.length < MIN_PASSWORD_LENGTH) {
        throw new ApiError(`Admin access is not configured. Set ADMIN_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters) on the server.`, 503);
    }
    return password;
};

// Including the password means workspace tokens can never pass as admin tokens, and
// changing the password signs every admin out.
const adminSecret = () => `${dotenvConfig.jwtSecret}:${requireAdminPassword()}`;

const digest = (value) => createHash('sha256').update(value).digest();

export const loginAdminService = (password) => {
    const expected = requireAdminPassword();
    if (typeof password !== 'string' || !timingSafeEqual(digest(password), digest(expected))) {
        throw new ApiError("Incorrect password", 401);
    }
    return generateAccessToken({ role: 'admin' }, { secret: adminSecret(), expiresIn: ADMIN_SESSION_MS / 1000 });
};

export const verifyAdminService = (token) => {
    const secret = adminSecret();
    if (!token || verifyToken(token, secret).role !== 'admin') {
        throw new ApiError("Admin login required", 401);
    }
};
