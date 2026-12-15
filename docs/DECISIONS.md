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
| Automation | Qualified lead creates a follow-up task. Duplicates prevented by a unique `tasks.automationKey` (e.g. `lead-qualified:<leadId>`). |
| IDs | UUID strings, so IDs are not guessable. |
| Passwords | bcrypt hash (`bcryptjs`), configurable rounds. |
