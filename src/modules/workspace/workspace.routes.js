import { Router } from 'express';
import { createWorkSpace, getWorkSpace, refreshAccessToken, switchWorkspace } from './workspace.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const workspace = Router();

workspace.post('/create', createWorkSpace);
workspace.post('/switch', switchWorkspace);
workspace.post('/join', switchWorkspace);
workspace.post('/refresh-token', refreshAccessToken);
workspace.post('/refresh', refreshAccessToken);
workspace.get('/', authMiddleware, getWorkSpace);

export { workspace };
