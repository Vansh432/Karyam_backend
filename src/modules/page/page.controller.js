import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import {
    createPageService,
    getPagesByProjectService,
    getPageByIdService,
    updatePageService,
    deletePageService
} from "./page.services.js";
import { sendSucces } from "../../shared/response/response.js";
import { ApiError } from "../../shared/errors/ApiError.js";

export const formatPage = (doc) => {
    if (!doc) return null;
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        _id: obj._id.toString(),
        projectId: obj.projectId ? obj.projectId.toString() : "",
        title: obj.title,
        content: obj.content || "",
        type: obj.type || "docs",
        order: obj.order ?? 0,
        status: obj.status,
        createdAt: obj.createdAt,
        updatedAt: obj.updatedAt
    };
};

export const createPage = asyncHandler(async (req, res, next) => {
    const workspaceId = req.workspaceId || req.body?.workspaceId || req.user?.workspaceId;
    const projectId = req.params?.projectId || req.body?.projectId;
    const { title, content, type } = req.body;

    if (!workspaceId) {
        throw new ApiError("Workspace ID is required", 400);
    }

    if (!projectId) {
        throw new ApiError("Project ID is required to create a page", 400);
    }

    if (!title || !title.trim()) {
        throw new ApiError("Page title is required", 400);
    }

    const page = await createPageService({
        workspaceId,
        projectId,
        title,
        content,
        type
    });

    return sendSucces(res, {
        status: 201,
        data: formatPage(page),
        message: "Page created successfully"
    });
});

export const getPages = asyncHandler(async (req, res, next) => {
    const workspaceId = req.workspaceId || req.query?.workspaceId || req.user?.workspaceId;
    const projectId = req.params?.projectId || req.query?.projectId;

    if (!workspaceId) {
        throw new ApiError("Workspace ID is required", 400);
    }

    if (!projectId) {
        throw new ApiError("Project ID is required", 400);
    }

    const pages = await getPagesByProjectService(projectId, workspaceId);

    return sendSucces(res, {
        status: 200,
        data: pages.map(formatPage),
        message: "Pages retrieved successfully"
    });
});

export const getPageById = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const workspaceId = req.workspaceId || req.query?.workspaceId || req.user?.workspaceId;

    const page = await getPageByIdService(id, workspaceId);

    return sendSucces(res, {
        status: 200,
        data: formatPage(page),
        message: "Page retrieved successfully"
    });
});

export const updatePage = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const workspaceId = req.workspaceId || req.body?.workspaceId || req.user?.workspaceId;
    const { title, content, type, order } = req.body;

    const updatePayload = {};
    if (title !== undefined) updatePayload.title = title.trim();
    if (content !== undefined) updatePayload.content = content;
    if (type !== undefined) updatePayload.type = type;
    if (order !== undefined) updatePayload.order = order;

    const updated = await updatePageService(id, workspaceId, updatePayload);

    return sendSucces(res, {
        status: 200,
        data: formatPage(updated),
        message: "Page updated successfully"
    });
});

export const deletePage = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const workspaceId = req.workspaceId || req.body?.workspaceId || req.user?.workspaceId;

    await deletePageService(id, workspaceId);

    return sendSucces(res, {
        status: 200,
        data: { id },
        message: "Page deleted successfully"
    });
});
