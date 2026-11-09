import { Router } from 'express';
import {
    createPage,
    getPages,
    getPageById,
    updatePage,
    deletePage
} from './page.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

const pageRouter = Router({ mergeParams: true });

// Protect all page routes with authMiddleware
pageRouter.use(authMiddleware);

pageRouter.route('/')
    .post(createPage)
    .get(getPages);

pageRouter.route('/:id')
    .get(getPageById)
    .patch(updatePage)
    .put(updatePage)
    .delete(deletePage);

export { pageRouter };
