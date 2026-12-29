import { useEffect, useState } from 'react';
import { Tab, tabFromHash } from '../lib/tabs';

export function useTab() {
  const [tab, setTab] = useState<Tab>(() => tabFromHash(window.location.hash));
  useEffect(() => {
    const read = () => setTab(tabFromHash(window.location.hash));
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const open = (next: Tab) => {
    setTab(next);
    if (tabFromHash(window.location.hash) !== next) window.location.hash = next;
  };
  return [tab, open] as const;
}
