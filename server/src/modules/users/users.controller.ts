import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import { CreateUserInput, ListUsersQuery, UpdateUserInput } from './users.schemas';
import * as usersService from './users.service';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await usersService.listUsers(req.query as unknown as ListUsersQuery);
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req, res) => {
  const user = await usersService.getUser(req.params.id);
  res.json({ success: true, data: user });
});

export const create = asyncHandler(async (req, res) => {
  const user = await usersService.createUser(req.body as CreateUserInput);
  res.status(201).json({ success: true, data: user });
});

export const update = asyncHandler(async (req, res) => {
  const user = await usersService.updateUser(req.params.id, req.body as UpdateUserInput);
  res.json({ success: true, data: user });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body as { isActive: boolean };
  const user = await usersService.setUserStatus(getAuthUser(req), req.params.id, isActive);
  res.json({ success: true, data: user });
});
