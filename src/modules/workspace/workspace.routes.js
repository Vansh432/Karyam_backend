import { Router } from 'express';
import { createWorkSpace, getWorkSpace, refreshAccessToken } from './workspace.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const workspace = Router();

workspace.post('/create', createWorkSpace)
workspace.post('/refresh-token', refreshAccessToken);
workspace.get('/', authMiddleware, getWorkSpace);

export { workspace };
