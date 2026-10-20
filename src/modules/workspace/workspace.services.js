import { generateWorkspaceId } from '../../shared/utils/workspaceId.js';
import { createWorkspaceRepo, findWorkspaceByWorkspaceIdRepo } from './workspace.repository.js';

export const createWorkspaceService = async (systemDetails) => {
    const workspaceId = generateWorkspaceId();

    const workspace = await createWorkspaceRepo({
        workspaceId,
        systemDetails
    });

    return workspace;
};

export const getWorkspaceByIdService = async (workspaceId) => {
    return await findWorkspaceByWorkspaceIdRepo(workspaceId);
};

