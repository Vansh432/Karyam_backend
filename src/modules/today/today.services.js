import { createTodayTaskRepo, findFinishedBeforeRepo, findTodayTasksRepo, updateTodayTaskRepo } from './today.repository.js';
import { TODAY_TITLE_MAX } from './today.model.js';
import { findWorkspaceByWorkspaceIdRepo } from '../workspace/workspace.repository.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { isMongooseObjectId } from '../../shared/utils/common.utils.js';

const HISTORY_PAGE_SIZE = 50;

const resolveWorkspace = async (workspaceId) => {
    const workspace = await findWorkspaceByWorkspaceIdRepo(workspaceId);
    if (!workspace) {
        throw new ApiError("Workspace not found", 404);
    }
    return workspace._id;
};

const requireDate = (date) => {
    const parsed = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    // The round trip rejects days that do not exist, such as 2026-02-30.
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
        throw new ApiError("Date must be a valid day in YYYY-MM-DD format", 400);
    }
    return date;
};

const requireUpdated = (task) => {
    if (!task) {
        throw new ApiError("Task not found", 404);
    }
    return task;
};

const requireId = (id) => {
    if (!isMongooseObjectId(id)) {
        throw new ApiError("Invalid Task ID", 400);
    }
    return id;
};

export const createTodayTaskService = async (workspaceId, { title, date }) => {
    if (typeof title !== 'string' || !title.trim()) {
        throw new ApiError("Task title is required", 400);
    }
    if (title.trim().length > TODAY_TITLE_MAX) {
        throw new ApiError(`Task title cannot exceed ${TODAY_TITLE_MAX} characters`, 400);
    }
    requireDate(date);
    return await createTodayTaskRepo({ workspaceId: await resolveWorkspace(workspaceId), title: title.trim(), date });
};

export const getTodayTasksService = async (workspaceId, date) => {
    requireDate(date);
    return await findTodayTasksRepo(await resolveWorkspace(workspaceId), date);
};

// Finished tasks from days before `before`, newest day first. Unfinished ones are not
// history: they carry over into the current day.
export const getTodayHistoryService = async (workspaceId, { before, page = '1' }) => {
    requireDate(before);
    if (!/^[1-9]\d{0,5}$/.test(page)) {
        throw new ApiError("Page must be a positive whole number", 400);
    }
    const tasks = await findFinishedBeforeRepo(await resolveWorkspace(workspaceId), before, {
        skip: (Number(page) - 1) * HISTORY_PAGE_SIZE,
        limit: HISTORY_PAGE_SIZE + 1 // one extra shows whether there is another page
    });
    return { items: tasks.slice(0, HISTORY_PAGE_SIZE), hasMore: tasks.length > HISTORY_PAGE_SIZE };
};

// `date` is the user's current day, so a carried-over task counts for the day it was ticked.
export const setTodayTaskDoneService = async (id, workspaceId, { isDone, date }) => {
    requireId(id);
    if (typeof isDone !== 'boolean') {
        throw new ApiError("isDone must be true or false", 400);
    }
    requireDate(date);
    return requireUpdated(await updateTodayTaskRepo(id, await resolveWorkspace(workspaceId), { isDone, date }));
};

export const deleteTodayTaskService = async (id, workspaceId) => {
    requireId(id);
    return requireUpdated(await updateTodayTaskRepo(id, await resolveWorkspace(workspaceId), { isDelete: true }));
};
