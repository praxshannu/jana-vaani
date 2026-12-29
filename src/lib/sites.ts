type Entry = string | { url: string; type?: string };

// Sources marked manual are listed but not read by the job.
const isRead = (entry: Entry) => typeof entry === 'string' || entry.type !== 'manual';

// The watch list can hold several pages of one website.
export const siteCount = (watchlist: Entry[]) =>
  new Set(watchlist.filter(isRead).map((entry) => new URL(typeof entry === 'string' ? entry : entry.url).hostname)).size;
