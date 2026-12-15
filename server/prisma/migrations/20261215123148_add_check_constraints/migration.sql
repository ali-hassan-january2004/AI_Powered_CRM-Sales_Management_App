ALTER TABLE "deals"
ADD CONSTRAINT "deals_company_or_contact_check"
CHECK ("companyId" IS NOT NULL OR "contactId" IS NOT NULL);

ALTER TABLE "tasks"
ADD CONSTRAINT "tasks_at_least_one_link_check"
CHECK (
  "leadId" IS NOT NULL
  OR "contactId" IS NOT NULL
  OR "dealId" IS NOT NULL
);

ALTER TABLE "activities"
ADD CONSTRAINT "activities_at_least_one_link_check"
CHECK ("leadId" IS NOT NULL OR "dealId" IS NOT NULL);
