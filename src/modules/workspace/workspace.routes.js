import { Router } from 'express';
import { createWorkSpace } from './workspace.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const workspace = Router();

workspace.post('/create', createWorkSpace)
.get('/',authMiddleware,createWorkSpace)

export { workspace };
