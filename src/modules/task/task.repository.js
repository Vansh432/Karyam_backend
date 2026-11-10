import { Task } from './task.model.js';

export const createTaskRepo = async (taskData) => {
    return await Task.create(taskData);
};

export const findTasksByProjectRepo = async (projectId, workspaceId) => {
    return await Task.find({
        projectId,
        workspaceId,
        isDelete: false
    }).sort({ createdAt: -1 }).lean();
};

export const findTaskByIdRepo = async (id, workspaceId) => {
    return await Task.findOne({
        _id: id,
        workspaceId,
        isDelete: false
    }).lean();
};

export const updateTaskRepo = async (id, workspaceId, updateData) => {
    return await Task.findOneAndUpdate(
        { _id: id, workspaceId, isDelete: false },
        { $set: updateData },
        { returnDocument: 'after', runValidators: true }
    ).lean();
};

export const deleteTaskRepo = async (id, workspaceId) => {
    return await Task.findOneAndUpdate(
        { _id: id, workspaceId, isDelete: false },
        { $set: { isDelete: true } },
        { returnDocument: 'after' }
    ).lean();
};
