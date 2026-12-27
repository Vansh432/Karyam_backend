import { Router } from 'express';
import { getFeedback, loginAdmin, logoutAdmin, requireAdmin } from './admin.controller.js';

const adminRouter = Router();

adminRouter.post('/login', loginAdmin);
adminRouter.post('/logout', logoutAdmin);
adminRouter.get('/feedback', requireAdmin, getFeedback);

export { adminRouter };
