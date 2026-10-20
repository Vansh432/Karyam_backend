import { Router } from 'express';
import { createWorkSpace } from './workspace.controller.js';

const workspace = Router();

workspace.post('/create', createWorkSpace);

export { workspace };
