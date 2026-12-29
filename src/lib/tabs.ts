export const TAB_IDS = ['ask', 'reports', 'explore', 'how'] as const;
// The collection page is for the team, so it has an address but no tab.
const PAGE_IDS = [...TAB_IDS, 'admin'] as const;
export type Tab = (typeof PAGE_IDS)[number];

// The page is named in the address, so Back works and a page can be shared. "#reports/<id>" is one report.
export const tabFromHash = (hash: string): Tab => PAGE_IDS.find((id) => `#${id}` === hash.split('/')[0]) ?? 'ask';
export const detailFromHash = (hash: string): string | null => hash.match(/^#\w+\/([\w-]{1,80})$/)?.[1] ?? null;
export const hashFor = (tab: Tab, detail: string | null = null) => (detail ? `${tab}/${detail}` : tab);
