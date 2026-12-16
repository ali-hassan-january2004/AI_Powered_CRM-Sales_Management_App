import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  CreateTaskInput,
  ListTasksQuery,
  UpdateTaskInput,
  UpdateTaskStatusInput,
} from './tasks.schemas';
import * as tasksService from './tasks.service';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await tasksService.listTasks(
    getAuthUser(req),
    req.query as unknown as ListTasksQuery,
  );
  res.json({ success: true, data: items, meta });
});

export const listUpcoming = asyncHandler(async (req, res) => {
  const query = req.query as unknown as ListTasksQuery;
  const { items, meta } = await tasksService.listTasks(getAuthUser(req), {
    ...query,
    view: 'upcoming',
    sortBy: 'dueDate',
    sortOrder: 'asc',
  });
  res.json({ success: true, data: items, meta });
});

export const listOverdue = asyncHandler(async (req, res) => {
  const query = req.query as unknown as ListTasksQuery;
  const { items, meta } = await tasksService.listTasks(getAuthUser(req), {
    ...query,
    view: 'overdue',
    sortBy: 'dueDate',
    sortOrder: 'asc',
  });
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req, res) => {
  const task = await tasksService.getTask(getAuthUser(req), req.params.id);
  res.json({ success: true, data: task });
});

export const create = asyncHandler(async (req, res) => {
  const task = await tasksService.createTask(getAuthUser(req), req.body as CreateTaskInput);
  res.status(201).json({ success: true, data: task });
});

export const update = asyncHandler(async (req, res) => {
  const task = await tasksService.updateTask(
    getAuthUser(req),
    req.params.id,
    req.body as UpdateTaskInput,
  );
  res.json({ success: true, data: task });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body as UpdateTaskStatusInput;
  const task = await tasksService.setTaskStatus(getAuthUser(req), req.params.id, status);
  res.json({ success: true, data: task });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await tasksService.deleteTask(getAuthUser(req), req.params.id);
  res.json({ success: true, data: result });
});
