import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { createWorkspaceService } from "./workspace.services.js";
import { sendSucces } from "../../shared/response/response.js";
import { ApiError } from "../../shared/errors/ApiError.js";
import { filterResponseData } from "../../shared/utils/common.utils.js";
export const createWorkSpace = asyncHandler(async (req, res, next) => {
    const ipAddress = req.body?.systemDetails?.ipAddress || req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress;
    const origin = req.body?.systemDetails?.origin || req.headers.origin || req.get('origin') || 'unknown';

    if (!ipAddress || !origin) {
        throw new ApiError("System IP Address and origin are required", 400);
    }

    const systemDetails = {
        ipAddress: String(ipAddress).trim(),
        origin: String(origin).trim()
    };

    const workspace = await createWorkspaceService(systemDetails);
 
    const filteredData=filterResponseData(workspace.toObject())
  
    return sendSucces(res, {
        status: 201,
        data: filteredData,
        message: "Workspace created successfully"
    });
});
