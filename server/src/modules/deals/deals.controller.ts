import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  ChangeDealStageInput,
  CreateDealInput,
  ListDealsQuery,
  UpdateDealInput,
} from './deals.schemas';
import * as dealsService from './deals.service';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await dealsService.listDeals(
    getAuthUser(req),
    req.query as unknown as ListDealsQuery,
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req, res) => {
  const deal = await dealsService.getDeal(getAuthUser(req), req.params.id);
  res.json({ success: true, data: deal });
});

export const create = asyncHandler(async (req, res) => {
  const deal = await dealsService.createDeal(getAuthUser(req), req.body as CreateDealInput);
  res.status(201).json({ success: true, data: deal });
});

export const update = asyncHandler(async (req, res) => {
  const deal = await dealsService.updateDeal(
    getAuthUser(req),
    req.params.id,
    req.body as UpdateDealInput,
  );
  res.json({ success: true, data: deal });
});

export const changeStage = asyncHandler(async (req, res) => {
  const { stage } = req.body as ChangeDealStageInput;
  const deal = await dealsService.changeDealStage(getAuthUser(req), req.params.id, stage);
  res.json({ success: true, data: deal });
});

export const archive = asyncHandler(async (req, res) => {
  const result = await dealsService.archiveDeal(getAuthUser(req), req.params.id);
  res.json({ success: true, data: result });
});
