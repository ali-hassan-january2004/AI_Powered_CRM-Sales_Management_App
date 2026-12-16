import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import { DashboardQuery } from './dashboard.schemas';
import * as dashboardService from './dashboard.service';

export const getSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary(
    getAuthUser(req),
    req.query as unknown as DashboardQuery,
  );
  res.json({ success: true, data: summary });
});
