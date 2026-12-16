import { Router } from 'express';
import { activitiesRouter } from '../modules/activities/activities.routes';
import { authRouter } from '../modules/auth/auth.routes';
import { companiesRouter } from '../modules/companies/companies.routes';
import { contactsRouter } from '../modules/contacts/contacts.routes';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes';
import { dealsRouter } from '../modules/deals/deals.routes';
import { leadsRouter } from '../modules/leads/leads.routes';
import { tasksRouter } from '../modules/tasks/tasks.routes';
import { usersRouter } from '../modules/users/users.routes';
import { healthRouter } from './health.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/leads', leadsRouter);
apiRouter.use('/companies', companiesRouter);
apiRouter.use('/contacts', contactsRouter);
apiRouter.use('/deals', dealsRouter);
apiRouter.use('/tasks', tasksRouter);
apiRouter.use('/activities', activitiesRouter);
apiRouter.use('/dashboard', dashboardRouter);