import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  CreateCompanyInput,
  ListCompaniesQuery,
  UpdateCompanyInput,
} from './companies.schemas';
import * as companiesService from './companies.service';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await companiesService.listCompanies(
    req.query as unknown as ListCompaniesQuery,
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req, res) => {
  const company = await companiesService.getCompany(getAuthUser(req), req.params.id);
  res.json({ success: true, data: company });
});

export const create = asyncHandler(async (req, res) => {
  const company = await companiesService.createCompany(
    getAuthUser(req),
    req.body as CreateCompanyInput,
  );
  res.status(201).json({ success: true, data: company });
});

export const update = asyncHandler(async (req, res) => {
  const company = await companiesService.updateCompany(
    getAuthUser(req),
    req.params.id,
    req.body as UpdateCompanyInput,
  );
  res.json({ success: true, data: company });
});

export const archive = asyncHandler(async (req, res) => {
  const result = await companiesService.archiveCompany(getAuthUser(req), req.params.id);
  res.json({ success: true, data: result });
});
