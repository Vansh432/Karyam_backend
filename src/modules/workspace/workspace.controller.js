import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { createWorkspaceService, getWorkspaceByIdService } from "./workspace.services.js";
import { sendSucces } from "../../shared/response/response.js";
import { ApiError } from "../../shared/errors/ApiError.js";
import { filterResponseData } from "../../shared/utils/common.utils.js";
import { generateAccessToken, generateRefreshToken } from "../../shared/utils/Token.utils.js";
import { setAuthCookies } from "../../config/cookies.js";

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
        workspaceId: filteredData?.workspaceId,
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
