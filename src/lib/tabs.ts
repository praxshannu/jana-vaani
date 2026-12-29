export const TAB_IDS = ['ask', 'explore', 'how'] as const;
export type Tab = (typeof TAB_IDS)[number];

// The page is named in the address, so Back works and a page can be shared.
export const tabFromHash = (hash: string): Tab => TAB_IDS.find((id) => `#${id}` === hash) ?? 'ask';
