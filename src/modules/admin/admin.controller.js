import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { sendSucces } from "../../shared/response/response.js";
import { ADMIN_COOKIE } from "../../shared/constants/common.js";
import { setCookies } from "../../config/cookies.js";
import { formatFeedback } from "../feedback/feedback.controller.js";
import { listFeedbackService } from "../feedback/feedback.services.js";
import { ADMIN_SESSION_MS, loginAdminService, verifyAdminService } from "./admin.services.js";

const adminCookie = { ...setCookies.accessCookie, sameSite: 'strict', path: '/api/v1/admin', maxAge: ADMIN_SESSION_MS };

export const requireAdmin = asyncHandler(async (req, res, next) => {
    verifyAdminService(req.cookies?.[ADMIN_COOKIE]);
    next();
});

export const loginAdmin = asyncHandler(async (req, res) => {
    res.cookie(ADMIN_COOKIE, loginAdminService(req.body?.password), adminCookie);
    return sendSucces(res, { status: 200, message: "Signed in" });
});

export const logoutAdmin = asyncHandler(async (req, res) => {
    res.clearCookie(ADMIN_COOKIE, { ...adminCookie, maxAge: 0 });
    return sendSucces(res, { status: 200, message: "Signed out" });
});

export const getFeedback = asyncHandler(async (req, res) => {
    const { items, ...rest } = await listFeedbackService(req.query);
    res.set('Cache-Control', 'no-store');
    return sendSucces(res, {
        status: 200,
        data: { items: items.map(formatFeedback), ...rest },
        message: "Feedback retrieved successfully"
    });
});
