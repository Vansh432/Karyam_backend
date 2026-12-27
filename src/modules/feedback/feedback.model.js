import mongoose from 'mongoose';

export const FEEDBACK_CATEGORIES = ['general', 'idea', 'bug'];
export const FEEDBACK_MESSAGE_MAX = 1000;

const feedbackSchema = new mongoose.Schema({
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'workspace',
        required: [true, "Workspace ID is required"],
        index: true
    },
    rating: {
        type: Number,
        required: [true, "Rating is required"],
        min: 1,
        max: 5
    },
    category: {
        type: String,
        enum: FEEDBACK_CATEGORIES,
        default: 'general'
    },
    message: {
        type: String,
        trim: true,
        maxlength: FEEDBACK_MESSAGE_MAX,
        default: ""
    },
    isDelete: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

const Feedback = mongoose.model('feedback', feedbackSchema);

export { Feedback };
