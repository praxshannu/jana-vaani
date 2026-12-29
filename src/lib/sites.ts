// The watch list can hold several pages of one website.
export const siteCount = (watchlist: (string | { url: string })[]) =>
  new Set(watchlist.map((entry) => new URL(typeof entry === 'string' ? entry : entry.url).hostname)).size;
