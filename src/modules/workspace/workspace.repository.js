import { Workspace } from './workspace.model.js';

export const createWorkspaceRepo = async (workspaceData) => {
    return await Workspace.create(workspaceData);
};

export const findWorkspaceByWorkspaceIdRepo = async (workspaceId) => {

    return await Workspace.findOne({ workspaceId, isDelete: false }).lean();
};

