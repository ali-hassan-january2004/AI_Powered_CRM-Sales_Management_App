import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../../utils/schemas';
import * as tasksController from './tasks.controller';
import {
  createTaskSchema,
  listTasksQuerySchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from './tasks.schemas';

export const tasksRouter = Router();

tasksRouter.use(authenticate);

tasksRouter.get('/', validate({ query: listTasksQuerySchema }), tasksController.list);
tasksRouter.get('/upcoming', validate({ query: listTasksQuerySchema }), tasksController.listUpcoming);
tasksRouter.get('/overdue', validate({ query: listTasksQuerySchema }), tasksController.listOverdue);
tasksRouter.post('/', validate({ body: createTaskSchema }), tasksController.create);
tasksRouter.get('/:id', validate({ params: idParamSchema }), tasksController.getById);
tasksRouter.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateTaskSchema }),
  tasksController.update,
);
tasksRouter.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: updateTaskStatusSchema }),
  tasksController.updateStatus,
);
tasksRouter.delete('/:id', validate({ params: idParamSchema }), tasksController.remove);
