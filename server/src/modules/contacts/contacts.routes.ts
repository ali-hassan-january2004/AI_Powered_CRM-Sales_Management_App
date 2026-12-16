import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../../utils/schemas';
import * as contactsController from './contacts.controller';
import {
  createContactSchema,
  listContactsQuerySchema,
  updateContactSchema,
} from './contacts.schemas';

export const contactsRouter = Router();

contactsRouter.use(authenticate);

contactsRouter.get('/', validate({ query: listContactsQuerySchema }), contactsController.list);
contactsRouter.post('/', validate({ body: createContactSchema }), contactsController.create);
contactsRouter.get('/:id', validate({ params: idParamSchema }), contactsController.getById);
contactsRouter.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateContactSchema }),
  contactsController.update,
);
contactsRouter.delete('/:id', validate({ params: idParamSchema }), contactsController.archive);
