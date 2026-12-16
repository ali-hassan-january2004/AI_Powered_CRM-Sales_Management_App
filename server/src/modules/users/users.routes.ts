import { Role } from '@prisma/client';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireRole } from '../../middleware/requireRole';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../../utils/schemas';
import * as usersController from './users.controller';
import {
  createUserSchema,
  listUsersQuerySchema,
  updateStatusSchema,
  updateUserSchema,
} from './users.schemas';

export const usersRouter = Router();

usersRouter.use(authenticate, requireRole(Role.ADMIN));

usersRouter.get('/', validate({ query: listUsersQuerySchema }), usersController.list);
usersRouter.post('/', validate({ body: createUserSchema }), usersController.create);
usersRouter.get('/:id', validate({ params: idParamSchema }), usersController.getById);
usersRouter.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateUserSchema }),
  usersController.update,
);
usersRouter.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: updateStatusSchema }),
  usersController.updateStatus,
);
