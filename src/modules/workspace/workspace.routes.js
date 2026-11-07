import { Router } from 'express';
import { createWorkSpace, getWorkSpace } from './workspace.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const workspace = Router();

workspace.post('/create', createWorkSpace);
workspace.get('/', authMiddleware, getWorkSpace);

export { workspace };
