import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  CreateContactInput,
  ListContactsQuery,
  UpdateContactInput,
} from './contacts.schemas';
import * as contactsService from './contacts.service';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await contactsService.listContacts(
    req.query as unknown as ListContactsQuery,
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req, res) => {
  const contact = await contactsService.getContact(getAuthUser(req), req.params.id);
  res.json({ success: true, data: contact });
});

export const create = asyncHandler(async (req, res) => {
  const contact = await contactsService.createContact(
    getAuthUser(req),
    req.body as CreateContactInput,
  );
  res.status(201).json({ success: true, data: contact });
});

export const update = asyncHandler(async (req, res) => {
  const contact = await contactsService.updateContact(
    getAuthUser(req),
    req.params.id,
    req.body as UpdateContactInput,
  );
  res.json({ success: true, data: contact });
});

export const archive = asyncHandler(async (req, res) => {
  const result = await contactsService.archiveContact(getAuthUser(req), req.params.id);
  res.json({ success: true, data: result });
});
