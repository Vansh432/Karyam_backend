import {
    createFeedbackRepo,
    findFeedbackRepo,
    countFeedbackRepo,
    countFeedbackByRatingRepo
} from './feedback.repository.js';
import { FEEDBACK_CATEGORIES, FEEDBACK_MESSAGE_MAX } from './feedback.model.js';
import { findWorkspaceByWorkspaceIdRepo } from '../workspace/workspace.repository.js';
import { ApiError } from '../../shared/errors/ApiError.js';

export const createFeedbackService = async ({ workspaceId, rating, category = 'general', message = '' }) => {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new ApiError("Rating must be a whole number from 1 to 5", 400);
    }
    if (!FEEDBACK_CATEGORIES.includes(category)) {
        throw new ApiError(`Category must be one of: ${FEEDBACK_CATEGORIES.join(', ')}`, 400);
    }
    if (typeof message !== 'string' || message.trim().length > FEEDBACK_MESSAGE_MAX) {
        throw new ApiError(`Message must be text of at most ${FEEDBACK_MESSAGE_MAX} characters`, 400);
    }

    const workspace = await findWorkspaceByWorkspaceIdRepo(workspaceId);
    if (!workspace) {
        throw new ApiError("Workspace not found", 404);
    }

    return await createFeedbackRepo({
        workspaceId: workspace._id,
        rating,
        category,
        message: message.trim()
    });
};

const FEEDBACK_PAGE_SIZE = 20;

// Not scoped to a workspace: only the admin routes may call this.
export const listFeedbackService = async ({ page = '1', rating, category } = {}) => {
    if (!/^[1-9]\d{0,5}$/.test(page)) {
        throw new ApiError("Page must be a positive whole number", 400);
    }
    const filter = {};
    if (rating) {
        if (!/^[1-5]$/.test(rating)) {
            throw new ApiError("Rating must be a whole number from 1 to 5", 400);
        }
        filter.rating = Number(rating);
    }
    if (category) {
        if (!FEEDBACK_CATEGORIES.includes(category)) {
            throw new ApiError(`Category must be one of: ${FEEDBACK_CATEGORIES.join(', ')}`, 400);
        }
        filter.category = category;
    }

    const [items, matching, groups] = await Promise.all([
        findFeedbackRepo(filter, { skip: (Number(page) - 1) * FEEDBACK_PAGE_SIZE, limit: FEEDBACK_PAGE_SIZE }),
        countFeedbackRepo(filter),
        countFeedbackByRatingRepo()
    ]);

    // The summary always covers all feedback, whatever the filters are.
    const byRating = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const { _id, count } of groups) byRating[_id] = count;
    const total = groups.reduce((sum, g) => sum + g.count, 0);
    const points = groups.reduce((sum, g) => sum + g._id * g.count, 0);

    return {
        items,
        page: Number(page),
        totalPages: Math.max(1, Math.ceil(matching / FEEDBACK_PAGE_SIZE)),
        matching,
        summary: { total, average: total ? points / total : null, byRating }
    };
};
