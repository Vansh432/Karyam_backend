import { ACCESS_COOKIE } from '../shared/constants/common.js';
import { verifyToken } from '../shared/utils/Token.utils.js';
import { asyncHandler } from '../shared/utils/asyncHandler.js';
import { ApiError } from '../shared/errors/ApiError.js';

export const authMiddleware = asyncHandler(async (req, res, next) => {
    // 1. Read token from cookie-parser (req.cookies is an object) or Authorization Bearer header
    const accessToken = req?.cookies?.[ACCESS_COOKIE] || 
        (req.headers?.authorization?.startsWith('Bearer ') ? req.headers.authorization.split(' ')[1] : null);

    if (!accessToken) {
        throw new ApiError("Access Token not found", 401);
    }

    // 2. Verify token (verifyToken throws ApiError on invalid/expired token)
    const verifiedToken = verifyToken(accessToken);
    if (!verifiedToken) {
        throw new ApiError("Token Invalid", 401);
    }

    // 3. Extract workspace ID (support both workspaceId and wId)
    const workspaceId = verifiedToken.wId;
    if (!workspaceId) {
        throw new ApiError("Invalid token payload: workspaceId missing", 401);
    }

    // 4. Attach authenticated details to request
    req.workspaceId = workspaceId;
    req.user = {
        workspaceId,
        ipAddress: verifiedToken.sys
    };

    next();
});
