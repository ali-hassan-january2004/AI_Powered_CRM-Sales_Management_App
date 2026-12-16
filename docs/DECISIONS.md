# Design Decisions

Decisions taken where the requirements leave room for interpretation.

| Topic | Decision |
|---|---|
| Archive vs delete | Soft delete via `archivedAt` on leads, deals, companies and contacts. Archived records are hidden from lists but keep history and dashboard accuracy. |
| Lead assignment | A lead may be unassigned (`ownerId` null) until an Admin assigns it. Deals and tasks always have an owner/assignee. |
| "Converted" lead | A status only. Creating a deal from a lead is an explicit user action. |
| Deal links | A deal requires a lead and at least one of company or contact (DB CHECK constraint). |
| Stage history | Every stage change writes a row to `deal_stage_history` in the same transaction as the deal update. |
| Won/lost date | `closedAt` is set when a deal reaches WON or LOST. Dashboard "won value" filters on `closedAt`. |
| Overdue tasks | Computed, not stored: `status = PENDING AND dueDate < now()`. |
| Task/activity links | DB CHECK constraints require at least one linked record. |
| Companies/contacts visibility | Shared directory readable by authenticated users. Edit/archive limited to Admin or the creator (`createdById`). Leads, deals and tasks are strictly owner-scoped. |
| Automation | A newly qualified lead creates a follow-up task due within 24 hours, assigned to its active owner or otherwise the user who qualified it. Duplicates are prevented by the unique `tasks.automationKey` (e.g. `lead-qualified:<leadId>`). |
| IDs | UUID strings, so IDs are not guessable. |
| Passwords | bcrypt hash (`bcryptjs`), configurable rounds. |
| Auth transport | JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production). JavaScript cannot read it. Logout clears the cookie server-side. |
| Token contents | Only the user id (`sub`). Role and `isActive` are loaded from the DB on every request, so deactivation and role changes apply immediately. |
| Login errors | One generic "Invalid email or password" for unknown email and wrong password, plus a dummy bcrypt comparison to even out timing. Deactivated accounts get a clear 403 only after a correct password. |
| Brute force | `express-rate-limit` on `/auth/login` (10 per 15 minutes in production). |
| Password policy | 8 to 72 characters (bcrypt limit), at least one letter and one number. |
| Mass assignment | Request schemas are `.strict()`. Unknown fields such as `role` are rejected with 400. |
| Authorization layers | `authenticate` (who), `requireRole` (what kind of user), `ownerScope`/`assigneeScope` for lists and `assertCanAccess` for single records (which records). All enforced in the backend. |
| Ownership denial | Returns 403. IDs are UUIDs, so existence cannot be guessed. Unassigned leads are admin-only. |
| User management rules | Admins can create sales reps only (never other admins), cannot deactivate themselves, and can edit name/email but not roles. |
| AI provider | Use the OpenAI Chat Completions API with `gpt-4o-mini`; credentials stay in local environment configuration and requests use a bounded timeout. |
| AI data and actions | Send only the lead facts needed for generation (not email/phone); generated email drafts stay editable and are never sent automatically. |
