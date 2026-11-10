import { Router } from 'express';
import {
    createTask,
    getTasks,
    getTaskById,
    updateTask,
    deleteTask
} from './task.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const taskRouter = Router({ mergeParams: true });

taskRouter.use(authMiddleware);

taskRouter.route('/')
    .post(createTask)
    .get(getTasks);

taskRouter.route('/:id')
    .get(getTaskById)
    .patch(updateTask)
    .put(updateTask)
    .delete(deleteTask);

export { taskRouter };
