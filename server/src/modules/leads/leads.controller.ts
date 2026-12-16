import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import { CreateLeadInput, ListLeadsQuery, UpdateLeadInput } from './leads.schemas';
import * as leadsService from './leads.service';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await leadsService.listLeads(
    getAuthUser(req),
    req.query as unknown as ListLeadsQuery,
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req, res) => {
  const lead = await leadsService.getLead(getAuthUser(req), req.params.id);
  res.json({ success: true, data: lead });
});

export const generateSummary = asyncHandler(async (req, res) => {
  const summary = await leadsService.generateLeadSummary(getAuthUser(req), req.params.id);
  res.json({ success: true, data: { summary } });
});

export const generateEmailDraft = asyncHandler(async (req, res) => {
  const draft = await leadsService.generateLeadEmailDraft(getAuthUser(req), req.params.id);
  res.json({ success: true, data: draft });
});

export const create = asyncHandler(async (req, res) => {
  const lead = await leadsService.createLead(getAuthUser(req), req.body as CreateLeadInput);
  res.status(201).json({ success: true, data: lead });
});

export const update = asyncHandler(async (req, res) => {
  const lead = await leadsService.updateLead(
    getAuthUser(req),
    req.params.id,
    req.body as UpdateLeadInput,
  );
  res.json({ success: true, data: lead });
});

export const archive = asyncHandler(async (req, res) => {
  const result = await leadsService.archiveLead(getAuthUser(req), req.params.id);
  res.json({ success: true, data: result });
});
