import mongoose from 'mongoose';
import { findWorkspaceByWorkspaceIdRepo } from '../workspace/workspace.repository.js';
import { findProjectByIdRepo } from '../project/project.repository.js';
import {
    createPageRepo,
    findPagesByProjectRepo,
    findPageByIdRepo,
    updatePageRepo,
    deletePageRepo,
    countPagesInProjectRepo
} from './page.repository.js';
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

export const createPageService = async ({ workspaceId, projectId, title, content = '', type = 'docs' }) => {
    if (!title || !title.trim()) {
        throw new ApiError("Page title is required", 400);
    }

    if (!projectId || !isMongooseObjectId(projectId)) {
        throw new ApiError("Valid Project ID is required", 400);
    }

    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);

    // Verify project exists and belongs to this workspace
    const project = await findProjectByIdRepo(projectId, targetWorkspaceId);
    if (!project) {
        throw new ApiError("Project not found in this workspace", 404);
    }

    const currentCount = await countPagesInProjectRepo(projectId);

    const page = await createPageRepo({
        workspaceId: targetWorkspaceId,
        projectId: new mongoose.Types.ObjectId(projectId),
        title: title.trim(),
        content: content || "",
        type: type || "docs",
        order: currentCount
    });

    return page;
};

export const getPagesByProjectService = async (projectId, workspaceId) => {
    if (!projectId || !isMongooseObjectId(projectId)) {
        throw new ApiError("Valid Project ID is required", 400);
    }

    const targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);

    // Verify project exists and belongs to this workspace
    const project = await findProjectByIdRepo(projectId, targetWorkspaceId);
    if (!project) {
        throw new ApiError("Project not found in this workspace", 404);
    }

    return await findPagesByProjectRepo(projectId, targetWorkspaceId);
};

export const getPageByIdService = async (pageId, workspaceId) => {
    if (!isMongooseObjectId(pageId)) {
        throw new ApiError("Invalid Page ID format", 400);
    }

    let targetWorkspaceId = null;
    if (workspaceId) {
        targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    }

    const page = await findPageByIdRepo(pageId, targetWorkspaceId);
    if (!page) {
        throw new ApiError("Page not found or unauthorized", 404);
    }

    return page;
};

export const updatePageService = async (pageId, workspaceId, updateData) => {
    if (!isMongooseObjectId(pageId)) {
        throw new ApiError("Invalid Page ID format", 400);
    }

    let targetWorkspaceId = null;
    if (workspaceId) {
        targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    }

    const page = await updatePageRepo(pageId, updateData, targetWorkspaceId);
    if (!page) {
        throw new ApiError("Page not found or unauthorized", 404);
    }

    return page;
};

export const deletePageService = async (pageId, workspaceId) => {
    if (!isMongooseObjectId(pageId)) {
        throw new ApiError("Invalid Page ID format", 400);
    }

    let targetWorkspaceId = null;
    if (workspaceId) {
        targetWorkspaceId = await resolveWorkspaceObjectId(workspaceId);
    }

    const page = await deletePageRepo(pageId, targetWorkspaceId);
    if (!page) {
        throw new ApiError("Page not found or unauthorized", 404);
    }

    return page;
};
