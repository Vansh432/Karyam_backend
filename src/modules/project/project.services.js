import mongoose from 'mongoose';
import { findWorkspaceByWorkspaceIdRepo } from '../workspace/workspace.repository.js';
import {
    createProjectRepo,
    findProjectsByWorkspaceRepo,
    findProjectByIdRepo,
    updateProjectRepo,
    deleteProjectRepo
} from './project.repository.js';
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

export const createProjectService = async ({ workspaceId, name, description, color, icon }) => {
    if (!name || !name.trim()) {
        throw new ApiError("Project name is required", 400);
    }

    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);

    const project = await createProjectRepo({
        workspaceId: targetWorkspaceId,
        name: name.trim(),
        description: description ? description.trim() : "",
        color: color || "#4263eb",
        icon: icon ? icon.trim() : ""
    });

    return project;
};

export const getProjectsByWorkspaceService = async (workspaceId) => {
    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    return await findProjectsByWorkspaceRepo(targetWorkspaceId);
};

export const getProjectByIdService = async (projectId, workspaceId = null) => {
    if (!isMongooseObjectId(projectId)) {
        throw new ApiError("Invalid Project ID format", 400);
    }
    let targetWorkspaceId = null;
    if (workspaceId) {
        targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    }

    const project = await findProjectByIdRepo(projectId, targetWorkspaceId);
    if (!project) {
        throw new ApiError("Project not found", 404);
    }
    return project;
};

export const updateProjectService = async (projectId, workspaceId, updateData) => {
    if (!isMongooseObjectId(projectId)) {
        throw new ApiError("Invalid Project ID format", 400);
    }

    let targetWorkspaceId = null;
    if (workspaceId) {
        targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    }

    const project = await updateProjectRepo(projectId, updateData, targetWorkspaceId);
    if (!project) {
        throw new ApiError("Project not found or unauthorized", 404);
    }
    return project;
};

export const deleteProjectService = async (projectId, workspaceId) => {
    if (!isMongooseObjectId(projectId)) {
        throw new ApiError("Invalid Project ID format", 400);
    }

    let targetWorkspaceId = null;
    if (workspaceId) {
        targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    }

    const project = await deleteProjectRepo(projectId, targetWorkspaceId);
    if (!project) {
        throw new ApiError("Project not found or unauthorized", 404);
    }
    return project;
};
