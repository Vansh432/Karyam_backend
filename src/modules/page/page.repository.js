import { Page } from './page.model.js';

export const createPageRepo = async (pageData) => {
    return await Page.create(pageData);
};

export const countPagesInProjectRepo = async (projectId) => {
    return await Page.countDocuments({ projectId, isDelete: false });
};

export const findPagesByProjectRepo = async (projectId, workspaceId) => {
    const query = { projectId, isDelete: false };
    if (workspaceId) query.workspaceId = workspaceId;
    return await Page.find(query)
        .sort({ order: 1, createdAt: 1 })
        .lean();
};

export const findPageByIdRepo = async (pageId, workspaceId) => {
    const query = { _id: pageId, isDelete: false };
    if (workspaceId) query.workspaceId = workspaceId;
    return await Page.findOne(query).lean();
};

export const updatePageRepo = async (pageId, updateData, workspaceId) => {
    const query = { _id: pageId, isDelete: false };
    if (workspaceId) query.workspaceId = workspaceId;
    return await Page.findOneAndUpdate(
        query,
        { $set: updateData },
        { returnDocument: 'after' }
    ).lean();
};

export const deletePageRepo = async (pageId, workspaceId) => {
    const query = { _id: pageId, isDelete: false };
    if (workspaceId) query.workspaceId = workspaceId;
    return await Page.findOneAndUpdate(
        query,
        { $set: { isDelete: true } },
        { returnDocument: 'after' }
    ).lean();
};
