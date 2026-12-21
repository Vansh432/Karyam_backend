import { ACCESS_COOKIE, REFRESH_COOKIES } from '../shared/constants/common.js';
import { verifyToken, generateAccessToken, generateRefreshToken } from '../shared/utils/token.utils.js';
import { asyncHandler } from '../shared/utils/asyncHandler.js';
import { ApiError } from '../shared/errors/ApiError.js';
import { setAuthCookies, clearAuthCookies } from '../config/cookies.js';

export const authMiddleware = asyncHandler(async (req, res, next) => {
    // 1. Read access token from cookie-parser (req.cookies is an object) or Authorization Bearer header
    const accessToken = req?.cookies?.[ACCESS_COOKIE] ||
        (req.headers?.authorization?.startsWith('Bearer ') ? req.headers.authorization.split(' ')[1] : null);

    const refreshToken = req?.cookies?.[REFRESH_COOKIES];

    // 2. Try verifying accessToken first
    if (accessToken) {
        try {
            const verifiedToken = verifyToken(accessToken);
            const workspaceId = verifiedToken.workspaceId || verifiedToken.wId;
            if (workspaceId) {
                req.workspaceId = workspaceId;
                req.user = {
                    workspaceId,
                    ipAddress: verifiedToken.sys
                };
                return next();
            }
        } catch (err) {
            // Access token is expired or invalid -> fall through to check refresh token
        }
    }

    // 3. If access token is expired or missing, check if valid refresh token exists
    if (refreshToken) {
        try {
            const verifiedRefresh = verifyToken(refreshToken);
            const workspaceId = verifiedRefresh.workspaceId || verifiedRefresh.wId;

            if (workspaceId) {
                // Generate a fresh access token retaining the OLD workspaceId
                const tokenPayload = {

                    wId: workspaceId,
                    sys: verifiedRefresh.sys
                };

                const newAccessToken = generateAccessToken(tokenPayload);
                // Rotate the refresh token as well (sliding session)
                const newRefreshToken = generateRefreshToken(tokenPayload);

                setAuthCookies(res, newAccessToken, newRefreshToken);

                // Attach authenticated details to request
                req.workspaceId = workspaceId;
                req.user = {
                    workspaceId,
                    ipAddress: verifiedRefresh.sys
                };

                return next();
            }
        } catch (refreshErr) {
            // Both access and refresh tokens failed
            clearAuthCookies(res);
            throw new ApiError("Session expired. Please re-authenticate.", 401);
        }
    }

    // Neither valid access token nor refresh token found
    throw new ApiError("Access Token not found", 401);
});
