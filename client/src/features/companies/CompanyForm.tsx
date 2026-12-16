import { useState, type FormEvent } from 'react';
import type { CompanyPayload } from './companies.api';

interface CompanyFormProps {
  initial?: { name: string; website: string | null; industry: string | null };
  submitting: boolean;
  error: string | null;
  submitLabel: string;
  onCancel?: () => void;
  onSubmit: (payload: CompanyPayload) => void;
}

export default function CompanyForm({
  initial,
  submitting,
  error,
  submitLabel,
  onCancel,
  onSubmit,
}: CompanyFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [website, setWebsite] = useState(initial?.website ?? '');
  const [industry, setIndustry] = useState(initial?.industry ?? '');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit({
      name,
      website: website.trim() === '' ? null : website.trim(),
      industry: industry.trim() === '' ? null : industry.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Company name *</label>
          <input
            required
            placeholder="Acme Traders"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Website</label>
          <input
            type="url"
            placeholder="https://example.com"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Industry</label>
          <input
            placeholder="Software, Retail..."
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
