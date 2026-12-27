import { Router } from 'express';
import { createFeedback } from './feedback.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const feedbackRouter = Router();

feedbackRouter.post('/', authMiddleware, createFeedback);

export { feedbackRouter };
