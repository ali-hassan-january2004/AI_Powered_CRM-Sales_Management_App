import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import * as dashboardController from './dashboard.controller';
import { dashboardQuerySchema } from './dashboard.schemas';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);

dashboardRouter.get('/', validate({ query: dashboardQuerySchema }), dashboardController.getSummary);
