import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { createWorkspaceService, getWorkspaceByIdService } from "./workspace.services.js";
import { sendSucces } from "../../shared/response/response.js";
import { ApiError } from "../../shared/errors/ApiError.js";
import { filterResponseData } from "../../shared/utils/common.utils.js";
import { generateAccessToken, generateRefreshToken, verifyToken } from "../../shared/utils/token.utils.js";
import { setAuthCookies, clearAuthCookies } from "../../config/cookies.js";
import { REFRESH_COOKIES } from "../../shared/constants/common.js";

export const createWorkSpace = asyncHandler(async (req, res, next) => {
    const ipAddress = req.body?.systemDetails?.ipAddress || 
                      req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
                      req.ip || 
                      req.socket?.remoteAddress || 
                      '127.0.0.1';

    const origin = req.body?.systemDetails?.origin || 
                   req.headers.origin || 
                   req.get('origin') || 
                   'http://localhost:5173';

    const systemDetails = {
        ipAddress: String(ipAddress).trim(),
        origin: String(origin).trim()
    };

    const workspace = await createWorkspaceService(systemDetails);

    const filteredData = filterResponseData(workspace.toObject());
    const tokenPayload = {
        wId: filteredData?.workspaceId,
        sys: systemDetails.ipAddress
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    setAuthCookies(res, accessToken, refreshToken);

    return sendSucces(res, {
        status: 201,
        data: filteredData,
        message: "Workspace created successfully"
    });
});

export const switchWorkspace = asyncHandler(async (req, res, next) => {
    const rawWorkspaceId = req.body?.workspaceId;

    if (!rawWorkspaceId || typeof rawWorkspaceId !== 'string' || !rawWorkspaceId.trim()) {
        throw new ApiError("Workspace ID is required", 400);
    }

    const targetWorkspaceId = rawWorkspaceId.trim();

    const workspace = await getWorkspaceByIdService(targetWorkspaceId);

    if (!workspace) {
        throw new ApiError("Workspace not found. Please verify the Workspace ID.", 404);
    }

    const ipAddress = req.body?.systemDetails?.ipAddress || 
                      req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
                      req.ip || 
                      req.socket?.remoteAddress || 
                      '127.0.0.1';

    const origin = req.body?.systemDetails?.origin || 
                   req.headers.origin || 
                   req.get('origin') || 
                   'http://localhost:5173';

    const systemDetails = {
        ipAddress: String(ipAddress).trim(),
        origin: String(origin).trim()
    };

    const tokenPayload = {
        wId: workspace.workspaceId,
        sys: systemDetails.ipAddress
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    setAuthCookies(res, accessToken, refreshToken);

    return sendSucces(res, {
        status: 200,
        data: filterResponseData(workspace),
        message: "Switched to workspace successfully"
    });
});

export const getWorkSpace = asyncHandler(async (req, res, next) => {
    const workspaceId = req.workspaceId || req.user?.workspaceId;

    if (!workspaceId) {
        throw new ApiError("Unauthorized: Workspace ID missing", 401);
    }

    const workspace = await getWorkspaceByIdService(workspaceId);

    if (!workspace) {
        throw new ApiError("Workspace not found", 404);
    }

    return sendSucces(res, {
        status: 200,
        data: filterResponseData(workspace),
        message: "Workspace retrieved successfully"
    });
});

export const refreshAccessToken = asyncHandler(async (req, res, next) => {
    const refreshToken = req?.cookies?.[REFRESH_COOKIES];

    if (!refreshToken) {
        throw new ApiError("Refresh token not found", 401);
    }

    let verifiedRefresh;
    try {
        verifiedRefresh = verifyToken(refreshToken);
    } catch (err) {
        clearAuthCookies(res);
        throw new ApiError("Refresh token has expired or is invalid", 401);
    }

    const workspaceId = verifiedRefresh.workspaceId || verifiedRefresh.wId;
    if (!workspaceId) {
        throw new ApiError("Invalid token payload: workspaceId missing", 401);
    }

    const workspace = await getWorkspaceByIdService(workspaceId);
    if (!workspace) {
        clearAuthCookies(res);
        throw new ApiError("Workspace not found", 404);
    }

    // Retain the OLD workspaceId in the refreshed access token
    const tokenPayload = {
        wId: workspaceId,
        sys: verifiedRefresh.sys
    };

    const newAccessToken = generateAccessToken(tokenPayload);
    // Rotate the refresh token too, so an active session keeps sliding forward
    // instead of hard-expiring REFRESH_EXPIRES_IN after the workspace was first opened.
    const newRefreshToken = generateRefreshToken(tokenPayload);

    setAuthCookies(res, newAccessToken, newRefreshToken);

    return sendSucces(res, {
        status: 200,
        data: filterResponseData(workspace),
        message: "Access token refreshed successfully"
    });
});
