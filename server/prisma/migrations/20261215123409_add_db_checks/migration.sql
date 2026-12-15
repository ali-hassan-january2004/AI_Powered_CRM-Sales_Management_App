ALTER TABLE "deals"
DROP CONSTRAINT IF EXISTS "deals_company_or_contact_check";

ALTER TABLE "tasks"
DROP CONSTRAINT IF EXISTS "tasks_at_least_one_link_check";

ALTER TABLE "activities"
DROP CONSTRAINT IF EXISTS "activities_at_least_one_link_check";

-- A deal must reference at least one of company or contact
ALTER TABLE "deals" ADD CONSTRAINT "deals_company_or_contact_check"
  CHECK (num_nonnulls("companyId", "contactId") >= 1);

-- Deal value can never be negative
ALTER TABLE "deals" ADD CONSTRAINT "deals_value_non_negative_check"
  CHECK ("value" >= 0);

-- A task must be linked to a lead, contact or deal
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_linked_record_check"
  CHECK (num_nonnulls("leadId", "contactId", "dealId") >= 1);

-- An activity must be linked to a lead or deal
ALTER TABLE "activities" ADD CONSTRAINT "activities_linked_record_check"
  CHECK (num_nonnulls("leadId", "dealId") >= 1);
