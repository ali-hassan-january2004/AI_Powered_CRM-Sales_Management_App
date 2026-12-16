export interface LeadSummaryFacts {
  name: string;
  status: string;
  source: string;
  priority: string;
  notes: string | null;
  company: { name: string; industry: string | null } | null;
}

export function buildLeadSummaryPrompts(facts: LeadSummaryFacts) {
  return {
    systemPrompt:
      'Write a concise CRM lead summary using only the facts provided. Do not invent missing facts or infer details that are not stated. If information is missing, say so plainly.',
    userPrompt: `Summarize this lead:\n${JSON.stringify(facts, null, 2)}`,
  };
}
