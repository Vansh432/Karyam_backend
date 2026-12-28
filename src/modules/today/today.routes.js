import { Router } from 'express';
import { createTodayTask, getTodayTasks, getTodayHistory, updateTodayTask, deleteTodayTask } from './today.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const todayRouter = Router();

todayRouter.use(authMiddleware);

todayRouter.route('/')
    .post(createTodayTask)
    .get(getTodayTasks);

todayRouter.get('/history', getTodayHistory);

todayRouter.route('/:id')
    .patch(updateTodayTask)
    .delete(deleteTodayTask);

export { todayRouter };
