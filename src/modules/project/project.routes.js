import { Router } from 'express';
import {
    createProject,
    getProjects,
    getProjectById,
    updateProject,
    deleteProject
} from './project.controller.js';
import { pageRouter } from '../page/page.routes.js';
import { taskRouter } from '../task/task.routes.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const project = Router();

// Protect all project routes with authMiddleware
project.use(authMiddleware);

// Sub-routes for pages and tasks in a project
project.use('/:projectId/pages', pageRouter);
project.use('/:projectId/tasks', taskRouter);

project.route('/')
    .post(createProject)
    .get(getProjects);



project.route('/:id')
    .get(getProjectById)
    .patch(updateProject)
    .put(updateProject)
    .delete(deleteProject);

export { project };
