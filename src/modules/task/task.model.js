import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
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
        required: [true, "Task title is required"],
        trim: true,
        maxlength: [200, "Task title cannot exceed 200 characters"]
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium'
    },
    status: {
        type: String,
        enum: ['todo', 'in_progress', 'done'],
        default: 'todo'
    },
    dueDate: {
        type: Date,
        default: null
    },
    isDelete: {
        type: Boolean,
        default: false,
        index: true
    }
}, { timestamps: true });

taskSchema.index({ projectId: 1, isDelete: 1 });
taskSchema.index({ workspaceId: 1, isDelete: 1 });

const Task = mongoose.model('task', taskSchema);

export { Task };
