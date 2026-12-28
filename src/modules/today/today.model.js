import mongoose from 'mongoose';

export const TODAY_TITLE_MAX = 200;

const todayTaskSchema = new mongoose.Schema({
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'workspace',
        required: [true, "Workspace ID is required"]
    },
    title: {
        type: String,
        required: [true, "Task title is required"],
        trim: true,
        maxlength: TODAY_TITLE_MAX
    },
    // The user's local calendar day as YYYY-MM-DD. A string, because "today" depends on
    // the user's time zone; this format also sorts correctly.
    date: {
        type: String,
        required: [true, "Date is required"]
    },
    isDone: {
        type: Boolean,
        default: false
    },
    isDelete: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

todayTaskSchema.index({ workspaceId: 1, isDelete: 1, date: 1 });

const TodayTask = mongoose.model('todaytask', todayTaskSchema);

export { TodayTask };
