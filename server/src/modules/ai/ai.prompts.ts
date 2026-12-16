export interface LeadAiFacts {
  name: string;
  status: string;
  source: string;
  priority: string;
  notes: string | null;
  company: { name: string; industry: string | null } | null;
}

export function buildLeadSummaryPrompts(facts: LeadAiFacts) {
  return {
    systemPrompt:
      'Write a concise CRM lead summary using only the facts provided. Do not invent missing facts or infer details that are not stated. If information is missing, say so plainly.',
    userPrompt: `Summarize this lead:\n${JSON.stringify(facts, null, 2)}`,
  };
}

export function buildLeadEmailDraftPrompts(facts: LeadAiFacts) {
  return {
    systemPrompt:
      'Draft a concise, professional follow-up email using only the facts provided. Do not invent missing facts or imply commitments that are not stated. Return only a valid JSON object with non-empty string fields "subject" and "body". This is an editable draft and must not be sent.',
    userPrompt: `Create an email draft for this lead:\n${JSON.stringify(facts, null, 2)}`,
  };
}
