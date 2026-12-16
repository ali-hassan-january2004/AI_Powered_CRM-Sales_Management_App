import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../../utils/schemas';
import * as companiesController from './companies.controller';
import {
  createCompanySchema,
  listCompaniesQuerySchema,
  updateCompanySchema,
} from './companies.schemas';

export const companiesRouter = Router();

companiesRouter.use(authenticate);

companiesRouter.get('/', validate({ query: listCompaniesQuerySchema }), companiesController.list);
companiesRouter.post('/', validate({ body: createCompanySchema }), companiesController.create);
companiesRouter.get('/:id', validate({ params: idParamSchema }), companiesController.getById);
companiesRouter.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateCompanySchema }),
  companiesController.update,
);
companiesRouter.delete('/:id', validate({ params: idParamSchema }), companiesController.archive);
