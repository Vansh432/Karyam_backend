import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { sendSucces } from "../../shared/response/response.js";
import {
    createTodayTaskService,
    getTodayTasksService,
    getTodayHistoryService,
    setTodayTaskDoneService,
    deleteTodayTaskService
} from "./today.services.js";

export const formatTodayTask = (doc) => {
    if (!doc) return null;
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        title: obj.title,
        date: obj.date,
        isDone: obj.isDone,
        createdAt: obj.createdAt
    };
};

export const createTodayTask = asyncHandler(async (req, res) => {
    const task = await createTodayTaskService(req.workspaceId, req.body ?? {});
    return sendSucces(res, { status: 201, data: formatTodayTask(task), message: "Task added for today" });
});

export const getTodayTasks = asyncHandler(async (req, res) => {
    const tasks = await getTodayTasksService(req.workspaceId, req.query.date);
    return sendSucces(res, { status: 200, data: tasks.map(formatTodayTask), message: "Today's tasks retrieved successfully" });
});

export const getTodayHistory = asyncHandler(async (req, res) => {
    const { items, hasMore } = await getTodayHistoryService(req.workspaceId, req.query);
    return sendSucces(res, { status: 200, data: { items: items.map(formatTodayTask), hasMore }, message: "Previous days retrieved successfully" });
});

export const updateTodayTask = asyncHandler(async (req, res) => {
    const task = await setTodayTaskDoneService(req.params.id, req.workspaceId, req.body ?? {});
    return sendSucces(res, { status: 200, data: formatTodayTask(task), message: "Task updated successfully" });
});

export const deleteTodayTask = asyncHandler(async (req, res) => {
    const task = await deleteTodayTaskService(req.params.id, req.workspaceId);
    return sendSucces(res, { status: 200, data: formatTodayTask(task), message: "Task deleted successfully" });
});
