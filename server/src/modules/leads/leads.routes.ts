import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../../utils/schemas';
import * as leadsController from './leads.controller';
import { createLeadSchema, listLeadsQuerySchema, updateLeadSchema } from './leads.schemas';

export const leadsRouter = Router();

leadsRouter.use(authenticate);

leadsRouter.get('/', validate({ query: listLeadsQuerySchema }), leadsController.list);
leadsRouter.post('/', validate({ body: createLeadSchema }), leadsController.create);
leadsRouter.post(
  '/:id/ai-summary',
  validate({ params: idParamSchema }),
  leadsController.generateSummary,
);
leadsRouter.post(
  '/:id/ai-email-draft',
  validate({ params: idParamSchema }),
  leadsController.generateEmailDraft,
);
leadsRouter.get('/:id', validate({ params: idParamSchema }), leadsController.getById);
leadsRouter.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateLeadSchema }),
  leadsController.update,
);
leadsRouter.delete('/:id', validate({ params: idParamSchema }), leadsController.archive);
