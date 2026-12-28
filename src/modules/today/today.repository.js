import { TodayTask } from './today.model.js';

export const createTodayTaskRepo = async (data) => {
    return await TodayTask.create(data);
};

// The day's tasks, plus unfinished ones carried over from earlier days.
export const findTodayTasksRepo = async (workspaceId, date) => {
    return await TodayTask.find({
        workspaceId,
        isDelete: false,
        $or: [{ date }, { date: { $lt: date }, isDone: false }]
    }).sort({ date: 1, createdAt: 1 }).lean();
};

export const findFinishedBeforeRepo = async (workspaceId, date, { skip, limit }) => {
    return await TodayTask.find({ workspaceId, isDelete: false, isDone: true, date: { $lt: date } })
        .sort({ date: -1, createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean();
};

export const updateTodayTaskRepo = async (id, workspaceId, updateData) => {
    return await TodayTask.findOneAndUpdate(
        { _id: id, workspaceId, isDelete: false },
        { $set: updateData },
        { returnDocument: 'after' }
    ).lean();
};
