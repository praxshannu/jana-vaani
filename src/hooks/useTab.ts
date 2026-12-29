import { useEffect, useState } from 'react';
import { Tab, detailFromHash, hashFor, tabFromHash } from '../lib/tabs';

export function useTab() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const read = () => setHash(window.location.hash);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const open = (next: Tab, detail: string | null = null) => {
    const to = `#${hashFor(next, detail)}`;
    setHash(to);
    if (window.location.hash !== to) window.location.hash = to;
  };
  return [tabFromHash(hash), open, detailFromHash(hash)] as const;
}
