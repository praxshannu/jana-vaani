export const TAB_IDS = ['ask', 'explore', 'how'] as const;
// The collection page is for the team, so it has an address but no tab.
const PAGE_IDS = [...TAB_IDS, 'admin'] as const;
export type Tab = (typeof PAGE_IDS)[number];

// The page is named in the address, so Back works and a page can be shared.
export const tabFromHash = (hash: string): Tab => PAGE_IDS.find((id) => `#${id}` === hash) ?? 'ask';
