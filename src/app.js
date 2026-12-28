import express from 'express';
import corsConfig from './config/cors.js';
import helmet from 'helmet';
import { notFound } from './middlewares/notFound.middleware.js';
import { errorHandler } from './middlewares/errorHandler.middleware.js';
import { workspace } from './modules/workspace/workspace.routes.js';
import { project } from './modules/project/project.routes.js';
import { pageRouter } from './modules/page/page.routes.js';
import { taskRouter } from './modules/task/task.routes.js';
import { feedbackRouter } from './modules/feedback/feedback.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { todayRouter } from './modules/today/today.routes.js';
import cookieParser from 'cookie-parser';

const app = express();

app.use(corsConfig);
app.use(helmet());
app.use(express.json());
app.use(cookieParser());

app.get('/health', (req, res) => {
    return res.status(200).json({ status: true, message: "Server is runing" });
});

app.use('/api/v1/workspace', workspace);
app.use('/api/v1/projects', project);
app.use('/api/v1/project', project);
app.use('/api/v1/pages', pageRouter);
app.use('/api/v1/page', pageRouter);
app.use('/api/v1/tasks', taskRouter);
app.use('/api/v1/task', taskRouter);
app.use('/api/v1/today', todayRouter);
app.use('/api/v1/feedback', feedbackRouter);
app.use('/api/v1/admin', adminRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
