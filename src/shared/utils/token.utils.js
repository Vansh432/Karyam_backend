import jwt from 'jsonwebtoken';
import { dotenvConfig } from '../../config/env.js';
import { ApiError } from '../errors/ApiError.js';

/**
 * Generate a signed JWT token
 * @param {Object} payload - Data to be encoded into the token
 * @param {Object} [options] - JWT sign options (expiresIn, secret, etc.)
 * @returns {string} - Signed JWT token
 */
export const generateAccessToken = (payload, options = {}) => {
    const { secret = dotenvConfig.jwtSecret, expiresIn = dotenvConfig.accessExpiresIn, ...signOptions } = options;
    
    if (!secret) {
        throw new ApiError("JWT Secret is not defined in environment variables", 500);
    }

    return jwt.sign(payload, secret, {
        expiresIn: expiresIn || '7d',
        ...signOptions
    });
};

export const generateRefreshToken = (payload, options = {}) => {
    const { secret = dotenvConfig.jwtSecret, expiresIn = dotenvConfig.refreshExpiresIn, ...signOptions } = options;
    
    if (!secret) {
        throw new ApiError("JWT Secret is not defined in environment variables", 500);
    }

    return jwt.sign(payload, secret, {
        expiresIn: expiresIn || '7d',
        ...signOptions
    });
};

export const generateJwtToken = generateAccessToken;

/**
 * Verify and decode a JWT token
 * @param {string} token - JWT token string
 * @param {string} [secret] - Secret key (defaults to config secret)
 * @returns {Object} - Decoded payload
 */
export const verifyToken = (token, secret = dotenvConfig.jwtSecret) => {
    try {
        return jwt.verify(token, secret);
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new ApiError("Token has expired", 401);
        }
        if (error.name === 'JsonWebTokenError') {
            throw new ApiError("Invalid token", 401);
        }
        throw new ApiError("Authentication failed: invalid token", 401);
    }
};

/**
 * Decode token without verification
 * @param {string} token - JWT token string
 * @returns {Object|null} - Decoded payload
 */
export const decodeToken = (token) => {
    return jwt.decode(token);
};

