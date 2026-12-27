import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { sendSucces } from "../../shared/response/response.js";
import { createFeedbackService } from "./feedback.services.js";

export const formatFeedback = (doc) => {
    if (!doc) return null;
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        rating: obj.rating,
        category: obj.category,
        message: obj.message,
        createdAt: obj.createdAt
    };
};

export const createFeedback = asyncHandler(async (req, res) => {
    const feedback = await createFeedbackService({
        workspaceId: req.workspaceId,
        rating: req.body?.rating,
        category: req.body?.category,
        message: req.body?.message
    });

    return sendSucces(res, {
        status: 201,
        data: formatFeedback(feedback),
        message: "Feedback submitted successfully"
    });
});
