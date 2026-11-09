import { Project } from './project.model.js';

export const createProjectRepo = async (projectData) => {
    return await Project.create(projectData);
};

export const findProjectsByWorkspaceRepo = async (workspaceId) => {
    return await Project.find({ workspaceId, isDelete: false })
        .sort({ createdAt: -1 })
        .lean();
};

export const findProjectByIdRepo = async (projectId, workspaceId) => {
    const query = { _id: projectId, isDelete: false };
    if (workspaceId) query.workspaceId = workspaceId;
    return await Project.findOne(query).lean();
};

export const updateProjectRepo = async (projectId, updateData, workspaceId) => {
    const query = { _id: projectId, isDelete: false };
    if (workspaceId) query.workspaceId = workspaceId;
    return await Project.findOneAndUpdate(
        query,
        { $set: updateData },
        { returnDocument: 'after' }
    ).lean();
};

export const deleteProjectRepo = async (projectId, workspaceId) => {
    const query = { _id: projectId, isDelete: false };
    if (workspaceId) query.workspaceId = workspaceId;
    return await Project.findOneAndUpdate(
        query,
        { $set: { isDelete: true } },
        { returnDocument: 'after' }
    ).lean();
};
