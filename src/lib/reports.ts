// The shape of /api/reports (lib/reports/view.js) and what the report page does with it.
import { type AppLanguage, giveUpAfter } from './janaVaani.ts';

export interface ReportEntry { id: string; title: string; family: string; department: string; period: string | null; publishedOn: string | null; checkedOn: string; geography: string; issuer: string; url: string }
export interface ReportList {
  families: Record<string, Record<'te' | 'en' | 'hi', string>>;
  reports: ReportEntry[];
  departments: { code: string; name: string; nameTe: string; reports: string[] }[];
  gaps: { name: string; department: string; owner: string; url: string; reason: string }[];
}
export type Stage = 'budget' | 'revised' | 'actual' | 'released' | 'paid' | 'lent';
export interface ReportNumber { label: string; stage: Stage | null; stageLabel: string | null; year: string | null; until?: string | null; people?: number | null; amount: string; meaning: string; page: number; url: string }
export interface Report {
  id: string; title: string; family: string; familyName: string; department: { code: string; name: string }; geography: string; period: string | null;
  subject: string | null; publishedOn: string | null; effectiveOn: string | null; checkedOn: string; version: number; kept: { pages: number; of: number } | null;
  says: string[]; matters: string[]; numbers: ReportNumber[]; changes: string[]; uncertain: string[]; steps: { text: string; url: string | null }[];
  quotes: { page: number; text: string }[]; source: { url: string; issuer: string; title: string; pages: number[]; language: string | null };
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: giveUpAfter(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
export const apiReports = () => get<ReportList>('/api/reports');
export const apiReport = (id: string, language: AppLanguage, district: string) =>
  get<Report>(`/api/reports?${new URLSearchParams({ id, language, ...(district && { district }) })}`);

export function byDepartment(list: ReportList, { department, family, query }: { department: string; family: string; query: string }): ReportEntry[] {
  const own = department ? new Set(list.departments.find((d) => d.code === department)?.reports) : null;
  const q = query.trim().toLowerCase();
  return list.reports.filter((r) => (!own || own.has(r.id)) && (!family || r.family === family) && (!q || `${r.title} ${r.issuer} ${r.period ?? ''}`.toLowerCase().includes(q)));
}

const MOST_SPOKEN = 2400; // letters the voice takes at once
export function spokenReport({ says, matters, changes, uncertain }: Pick<Report, 'says' | 'matters' | 'changes' | 'uncertain'>): string {
  let text = '';
  for (const part of [...says, ...matters, ...changes, ...uncertain]) {
    if (text.length + part.length + 1 > MOST_SPOKEN) continue;
    text = `${text} ${part}`.trim();
  }
  return text;
}
