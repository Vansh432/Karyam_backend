import mongoose from 'mongoose';
import { STATUS } from '../../shared/constants/common.js';

const projectSchema = new mongoose.Schema({
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'workspace',
        required: [true, "workspaceId is required"],
        index: true
    },
    name: {
        type: String,
        required: [true, "Project name is required"],
        trim: true,
        maxlength: [100, "Project name cannot exceed 100 characters"]
    },
    description: {
        type: String,
        trim: true,
        default: "",
        maxlength: [500, "Project description cannot exceed 500 characters"]
    },
    icon: {
        type: String,
        trim: true,
        default: ""
    },
    color: {
        type: String,
        trim: true,
        default: "#4263eb"
    },
    isStarred: {
        type: Boolean,
        default: false
    },
    isArchived: {
        type: Boolean,
        default: false
    },
    status: {
        type: String,
        enum: Object.values(STATUS),
        default: STATUS.active
    },
    isDelete: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

// Compound index for fast queries of active projects within a workspace
projectSchema.index({ workspaceId: 1, isDelete: 1 });

const Project = mongoose.model('project', projectSchema);

export { Project };
