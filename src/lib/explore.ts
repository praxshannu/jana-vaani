// What the Explore page shows. It reads the same data files as the backend and adds nothing.
import records from '../../data/records.json' with { type: 'json' };
import updates from '../../data/updates.json' with { type: 'json' };
import departmentData from '../../data/departments.json' with { type: 'json' };

export type WorkStatus = 'inProgress' | 'notStarted' | 'completed' | null;

export interface Work {
  id: string;
  title: string;
  titleTe: string | null;
  sector: string;
  planned: number | null;
  spent: number | null;
  status: WorkStatus;
  isDemo: boolean;
  url: string;
  checkedOn: string;
}

export const WORKS: Work[] = records.flatMap((r) =>
  r.type === 'work'
    ? [{
        id: r.id,
        title: r.title.en,
        titleTe: r.title.te,
        sector: r.sector ?? 'Other',
        planned: r.planned,
        spent: r.spent,
        status: r.status as WorkStatus,
        isDemo: r.source.isDemo,
        url: r.source.url,
        checkedOn: r.source.checkedOn,
      }]
    : []
);

// null, not 0, when nothing is recorded.
export const total = (values: (number | null)[]): number | null => {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

export interface Sector {
  name: string;
  count: number;
  planned: number | null;
  spent: number | null;
}

export const SECTORS: Sector[] = [...new Set(WORKS.map((w) => w.sector))]
  .map((name) => {
    const own = WORKS.filter((w) => w.sector === name);
    return { name, count: own.length, planned: total(own.map((w) => w.planned)), spent: total(own.map((w) => w.spent)) };
  })
  .sort((a, b) => (b.planned ?? 0) - (a.planned ?? 0));

export const DEPARTMENTS = departmentData.departments.map((d) => ({
  code: d.code,
  name: d.name,
  nameTe: d.name_te,
  examples: d.handles.split(',').map((h) => h.trim()).filter(Boolean),
}));

export const RELEASES = [...updates.releases]
  .sort((a, b) => (b.publishedOn ?? b.source.checkedOn).localeCompare(a.publishedOn ?? a.source.checkedOn))
  .map((r) => ({ id: r.id, title: r.title.en, url: r.source.url, issuer: r.source.issuer, date: r.publishedOn }));
