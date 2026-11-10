import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import {
    createTaskService,
    getTasksByProjectService,
    getTaskByIdService,
    updateTaskService,
    deleteTaskService
} from "./task.services.js";
import { sendSucces } from "../../shared/response/response.js";
import { ApiError } from "../../shared/errors/ApiError.js";

export const formatTask = (doc) => {
    if (!doc) return null;
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        _id: obj._id.toString(),
        projectId: obj.projectId ? obj.projectId.toString() : "",
        title: obj.title,
        priority: obj.priority || "medium",
        status: obj.status || "todo",
        dueDate: obj.dueDate || null,
        createdAt: obj.createdAt,
        updatedAt: obj.updatedAt
    };
};

export const createTask = asyncHandler(async (req, res) => {
    const workspaceId = req.workspaceId || req.user?.workspaceId || req.body?.workspaceId;
    const projectId = req.params?.projectId || req.body?.projectId;

    if (!workspaceId) {
        throw new ApiError("Unauthorized: Workspace ID missing", 401);
    }

    if (!projectId) {
        throw new ApiError("Project ID is required to create a task", 400);
    }

    const task = await createTaskService({
        projectId,
        workspaceId,
        title: req.body?.title,
        priority: req.body?.priority,
        status: req.body?.status,
        dueDate: req.body?.dueDate
    });

    return sendSucces(res, {
        status: 201,
        data: formatTask(task),
        message: "Task created successfully"
    });
});

export const getTasks = asyncHandler(async (req, res) => {
    const workspaceId = req.workspaceId || req.user?.workspaceId || req.query?.workspaceId;
    const projectId = req.params?.projectId || req.query?.projectId;

    if (!workspaceId) {
        throw new ApiError("Unauthorized: Workspace ID missing", 401);
    }

    if (!projectId) {
        throw new ApiError("Project ID is required", 400);
    }

    const tasks = await getTasksByProjectService(projectId, workspaceId);

    return sendSucces(res, {
        status: 200,
        data: tasks.map(t => formatTask(t)),
        message: "Tasks retrieved successfully"
    });
});

export const getTaskById = asyncHandler(async (req, res) => {
    const workspaceId = req.workspaceId || req.user?.workspaceId;
    const { id } = req.params;

    if (!workspaceId) {
        throw new ApiError("Unauthorized: Workspace ID missing", 401);
    }

    const task = await getTaskByIdService(id, workspaceId);

    return sendSucces(res, {
        status: 200,
        data: formatTask(task),
        message: "Task retrieved successfully"
    });
});

export const updateTask = asyncHandler(async (req, res) => {
    const workspaceId = req.workspaceId || req.user?.workspaceId;
    const { id } = req.params;

    if (!workspaceId) {
        throw new ApiError("Unauthorized: Workspace ID missing", 401);
    }

    const updated = await updateTaskService(id, workspaceId, req.body);

    return sendSucces(res, {
        status: 200,
        data: formatTask(updated),
        message: "Task updated successfully"
    });
});

export const deleteTask = asyncHandler(async (req, res) => {
    const workspaceId = req.workspaceId || req.user?.workspaceId;
    const { id } = req.params;

    if (!workspaceId) {
        throw new ApiError("Unauthorized: Workspace ID missing", 401);
    }

    const deleted = await deleteTaskService(id, workspaceId);

    return sendSucces(res, {
        status: 200,
        data: formatTask(deleted),
        message: "Task deleted successfully"
    });
});
