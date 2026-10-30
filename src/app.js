import express from 'express';
import corsConfig from './config/cors.js';
import helmet from 'helmet';
import { notFound } from './middlewares/notFound.middleware.js';
import { errorHandler } from './middlewares/errorHandler.middleware.js';
import { workspace } from './modules/workspace/workspace.routes.js';
import cookieParser  from 'cookie-parser'

const app = express();

app.use(corsConfig);
app.use(helmet());
app.use(express.json());
app.use(cookieParser());

app.get('/health', (req, res) => {
    return res.status(200).json({ status: true, message: "Server is runing" });
});

app.use('/api/v1/workspace', workspace);

app.use(notFound);
app.use(errorHandler);

export default app;
