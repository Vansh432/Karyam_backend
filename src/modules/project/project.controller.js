import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import {
    createProjectService,
    getProjectsByWorkspaceService,
    getProjectByIdService,
    updateProjectService,
    deleteProjectService
} from "./project.services.js";
import { sendSucces } from "../../shared/response/response.js";
import { ApiError } from "../../shared/errors/ApiError.js";

export const formatProject = (doc) => {
    if (!doc) return null;
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        _id: obj._id.toString(),
        name: obj.name,
        description: obj.description || "",
        icon: obj.icon || "",
        color: obj.color || "#4263eb",
        isStarred: Boolean(obj.isStarred),
        starred: Boolean(obj.isStarred),
        isArchived: Boolean(obj.isArchived),
        status: obj.status,
        createdAt: obj.createdAt,
        updatedAt: obj.updatedAt
    };
};

export const createProject = asyncHandler(async (req, res, next) => {
    const workspaceId = req.workspaceId || req.body?.workspaceId || req.user?.workspaceId;
    const { name, description, color, icon } = req.body;

    if (!workspaceId) {
        throw new ApiError("Workspace ID is required to create a project", 400);
    }

    if (!name || !name.trim()) {
        throw new ApiError("Project name is required", 400);
    }

    const project = await createProjectService({
        workspaceId,
        name,
        description,
        color,
        icon
    });

    return sendSucces(res, {
        status: 201,
        data: formatProject(project),
        message: "Project created successfully"
    });
});

export const getProjects = asyncHandler(async (req, res, next) => {
    const workspaceId = req.workspaceId || req.query?.workspaceId || req.user?.workspaceId;

    if (!workspaceId) {
        throw new ApiError("Workspace ID is required", 400);
    }

    const projects = await getProjectsByWorkspaceService(workspaceId);

    return sendSucces(res, {
        status: 200,
        data: projects.map(formatProject),
        message: "Projects retrieved successfully"
    });
});

export const getProjectById = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const workspaceId = req.workspaceId || req.query?.workspaceId || req.user?.workspaceId;

    const project = await getProjectByIdService(id, workspaceId);

    return sendSucces(res, {
        status: 200,
        data: formatProject(project),
        message: "Project retrieved successfully"
    });
});

export const updateProject = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const workspaceId = req.workspaceId || req.body?.workspaceId || req.user?.workspaceId;
    const { name, description, color, icon, isStarred, starred, isArchived, status } = req.body;

    const updatePayload = {};
    if (name !== undefined) updatePayload.name = name;
    if (description !== undefined) updatePayload.description = description;
    if (color !== undefined) updatePayload.color = color;
    if (icon !== undefined) updatePayload.icon = icon;
    if (isStarred !== undefined) updatePayload.isStarred = isStarred;
    if (starred !== undefined) updatePayload.isStarred = starred;
    if (isArchived !== undefined) updatePayload.isArchived = isArchived;
    if (status !== undefined) updatePayload.status = status;

    const updated = await updateProjectService(id, workspaceId, updatePayload);

    return sendSucces(res, {
        status: 200,
        data: formatProject(updated),
        message: "Project updated successfully"
    });
});

export const deleteProject = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const workspaceId = req.workspaceId || req.body?.workspaceId || req.user?.workspaceId;

    await deleteProjectService(id, workspaceId);

    return sendSucces(res, {
        status: 200,
        data: { id },
        message: "Project deleted successfully"
    });
});
