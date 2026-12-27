import { Feedback } from './feedback.model.js';

export const createFeedbackRepo = async (feedbackData) => {
    return await Feedback.create(feedbackData);
};

export const findFeedbackRepo = async (filter, { skip, limit }) => {
    return await Feedback.find({ ...filter, isDelete: false })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean();
};

export const countFeedbackRepo = async (filter) => {
    return await Feedback.countDocuments({ ...filter, isDelete: false });
};

export const countFeedbackByRatingRepo = async () => {
    return await Feedback.aggregate([
        { $match: { isDelete: false } },
        { $group: { _id: '$rating', count: { $sum: 1 } } }
    ]);
};
