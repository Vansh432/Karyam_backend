import mongoose from 'mongoose';
import {
    createTaskRepo,
    findTasksByProjectRepo,
    findTaskByIdRepo,
    updateTaskRepo,
    deleteTaskRepo
} from './task.repository.js';
import { findWorkspaceByWorkspaceIdRepo } from '../workspace/workspace.repository.js';
import { findProjectByIdRepo } from '../project/project.repository.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { isMongooseObjectId } from '../../shared/utils/common.utils.js';

const resolveWorkspaceObjectId = async (workspaceId) => {
    if (!workspaceId) {
        throw new ApiError("Workspace ID is required", 400);
    }

    if (mongoose.Types.ObjectId.isValid(workspaceId) && !String(workspaceId).startsWith('ws_')) {
        return new mongoose.Types.ObjectId(workspaceId);
    }

    const ws = await findWorkspaceByWorkspaceIdRepo(workspaceId);
    if (!ws) {
        throw new ApiError("Workspace not found", 404);
    }
    return ws._id;
};

export const createTaskService = async ({ projectId, workspaceId, title, priority, status, dueDate }) => {
    if (!title || typeof title !== 'string' || !title.trim()) {
        throw new ApiError("Task title is required", 400);
    }
    if (!projectId || !isMongooseObjectId(projectId)) {
        throw new ApiError("Valid Project ID is required", 400);
    }

    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);

    const project = await findProjectByIdRepo(projectId, targetWorkspaceId);
    if (!project) {
        throw new ApiError("Project not found in this workspace", 404);
    }

    return await createTaskRepo({
        projectId: new mongoose.Types.ObjectId(projectId),
        workspaceId: targetWorkspaceId,
        title: title.trim(),
        priority: priority || 'medium',
        status: status || 'todo',
        dueDate: dueDate || null
    });
};

export const getTasksByProjectService = async (projectId, workspaceId) => {
    if (!projectId || !isMongooseObjectId(projectId)) {
        throw new ApiError("Valid Project ID is required", 400);
    }

    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);

    const project = await findProjectByIdRepo(projectId, targetWorkspaceId);
    if (!project) {
        throw new ApiError("Project not found in this workspace", 404);
    }

    return await findTasksByProjectRepo(projectId, targetWorkspaceId);
};

export const getTaskByIdService = async (id, workspaceId) => {
    if (!id || !isMongooseObjectId(id)) {
        throw new ApiError("Invalid Task ID", 400);
    }

    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    const task = await findTaskByIdRepo(id, targetWorkspaceId);
    if (!task) {
        throw new ApiError("Task not found", 404);
    }
    return task;
};

export const updateTaskService = async (id, workspaceId, updateData) => {
    if (!id || !isMongooseObjectId(id)) {
        throw new ApiError("Invalid Task ID", 400);
    }

    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);

    const allowedUpdates = ['title', 'priority', 'status', 'dueDate'];
    const filteredUpdate = {};
    for (const key of allowedUpdates) {
        if (updateData[key] !== undefined) {
            filteredUpdate[key] = updateData[key];
        }
    }

    const updatedTask = await updateTaskRepo(id, targetWorkspaceId, filteredUpdate);
    if (!updatedTask) {
        throw new ApiError("Task not found", 404);
    }
    return updatedTask;
};

export const deleteTaskService = async (id, workspaceId) => {
    if (!id || !isMongooseObjectId(id)) {
        throw new ApiError("Invalid Task ID", 400);
    }

    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    const deleted = await deleteTaskRepo(id, targetWorkspaceId);
    if (!deleted) {
        throw new ApiError("Task not found", 404);
    }
    return deleted;
};
