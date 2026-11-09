import { Router } from 'express';
import {
    createProject,
    getProjects,
    getProjectById,
    updateProject,
    deleteProject
} from './project.controller.js';
import { pageRouter } from '../page/page.routes.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const project = Router();

// Protect all project routes with authMiddleware
project.use(authMiddleware);

// Sub-route for pages in a project
project.use('/:projectId/pages', pageRouter);

project.route('/')
    .post(createProject)
    .get(getProjects);



project.route('/:id')
    .get(getProjectById)
    .patch(updateProject)
    .put(updateProject)
    .delete(deleteProject);

export { project };
