import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import { CreateActivityInput, ListActivitiesQuery } from './activities.schemas';
import * as activitiesService from './activities.service';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await activitiesService.listActivities(
    getAuthUser(req),
    req.query as unknown as ListActivitiesQuery,
  );
  res.json({ success: true, data: items, meta });
});

export const create = asyncHandler(async (req, res) => {
  const activity = await activitiesService.createActivity(
    getAuthUser(req),
    req.body as CreateActivityInput,
  );
  res.status(201).json({ success: true, data: activity });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await activitiesService.deleteActivity(getAuthUser(req), req.params.id);
  res.json({ success: true, data: result });
});
