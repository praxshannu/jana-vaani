// The shape of /api/sources (lib/admin.js) and the words the admin page uses for it.
export type Coverage = 'covered' | 'limited' | 'none';
export interface SourceStatus {
  name: string; url: string; owner: string; jurisdiction: string; manual: boolean; reason: string | null;
  lastSuccess: string | null; error: string | null; failures: number;
}
export interface DepartmentStatus {
  code: string; name: string; central: boolean; sources: SourceStatus[]; documents: number; usable: number; lastSuccess: string | null; coverage: Coverage;
}
interface Entry { id: string | null; title: string; department: string | null; url: string; version: number | null; checkedOn: string | null }
export interface AdminStatus {
  lastUpdated: string | null;
  summary: { departments: number; covered: number; sources: number; automatic: number; failing: number; documents: number; usable: number; review: number; outdated: number };
  departments: DepartmentStatus[];
  changes: { on: string; kind: 'new' | 'changed' | 'gone'; id: string; title: string; department: string; url: string; version: number; figuresChanged?: boolean }[];
  failures: { url: string; department: string; error: string; attempts: number; lastFailed: string | null }[];
  review: (Entry & { reason: string; blocking: boolean })[];
  outdated: (Entry & { why: string })[];
  candidates: { host: string; firstSeen: string; seenOn: string }[];
  runs: { at: string; sites: number; failed: number; added: number; changed: number; gone: number }[];
}

export const REASONS: Record<string, string> = {
  ocr: 'Read from a scan by a machine, so check the figures',
  figuresChanged: 'Its figures changed since the last version',
  formerScheme: 'Uses scheme names from before June 2024, so those passages are not used',
  gone: 'No longer online',
  ended: 'The scheme period it gives has ended',
  notCheckedLately: 'Not checked for 30 days',
  oldDate: 'More than 3 years old',
};

export const COVERAGE: Record<Coverage, { label: string; className: string }> = {
  covered: { label: 'Has text', className: 'bg-brand-soft text-brand' },
  limited: { label: 'Limited', className: 'bg-gold-soft' },
  none: { label: 'No text', className: 'bg-demo-soft text-demo' },
};

export async function apiSources(): Promise<AdminStatus> {
  const res = await fetch('/api/sources');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
