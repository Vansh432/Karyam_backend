import mongoose from 'mongoose';
import { STATUS } from '../../shared/constants/common.js';

const pageSchema = new mongoose.Schema({
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'project',
        required: [true, "Project ID is required"],
        index: true
    },
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'workspace',
        required: [true, "Workspace ID is required"],
        index: true
    },
    title: {
        type: String,
        required: [true, "Page title is required"],
        trim: true,
        maxlength: [150, "Page title cannot exceed 150 characters"]
    },
    content: {
        type: String,
        default: ""
    },
    type: {
        type: String,
        default: "docs"
    },
    order: {
        type: Number,
        default: 0
    },
    status: {
        type: String,
        enum: Object.values(STATUS),
        default: STATUS.active
    },
    isDelete: {
        type: Boolean,
        default: false,
        index: true
    }
}, { timestamps: true });

pageSchema.index({ projectId: 1, isDelete: 1 });
pageSchema.index({ workspaceId: 1, isDelete: 1 });

const Page = mongoose.model('page', pageSchema);

export { Page };
