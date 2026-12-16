import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../../utils/schemas';
import * as activitiesController from './activities.controller';
import { createActivitySchema, listActivitiesQuerySchema } from './activities.schemas';

export const activitiesRouter = Router();

activitiesRouter.use(authenticate);

activitiesRouter.get('/', validate({ query: listActivitiesQuerySchema }), activitiesController.list);
activitiesRouter.post('/', validate({ body: createActivitySchema }), activitiesController.create);
activitiesRouter.delete('/:id', validate({ params: idParamSchema }), activitiesController.remove);
