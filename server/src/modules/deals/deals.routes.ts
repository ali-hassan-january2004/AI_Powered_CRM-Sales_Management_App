import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../../utils/schemas';
import * as dealsController from './deals.controller';
import {
  changeDealStageSchema,
  createDealSchema,
  listDealsQuerySchema,
  updateDealSchema,
} from './deals.schemas';

export const dealsRouter = Router();

dealsRouter.use(authenticate);

dealsRouter.get('/', validate({ query: listDealsQuerySchema }), dealsController.list);
dealsRouter.post('/', validate({ body: createDealSchema }), dealsController.create);
dealsRouter.get('/:id', validate({ params: idParamSchema }), dealsController.getById);
dealsRouter.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateDealSchema }),
  dealsController.update,
);
dealsRouter.patch(
  '/:id/stage',
  validate({ params: idParamSchema, body: changeDealStageSchema }),
  dealsController.changeStage,
);
dealsRouter.delete('/:id', validate({ params: idParamSchema }), dealsController.archive);
