// An address with no page in it shows the home page; "#ask", "#reports" and the rest open the app.
import { Suspense, lazy, useEffect, useState } from 'react';
import App from './App';

const Landing = lazy(() => import('./components/landing/Landing'));
const isHome = () => ['', '#', '#home'].includes(window.location.hash);

export default function Root() {
  const [home, setHome] = useState(isHome);
  // Once opened, the app stays mounted, so going Back to the home page does not lose the chat.
  const [opened, setOpened] = useState(() => !isHome());
  useEffect(() => {
    const read = () => {
      setHome(isHome());
      if (!isHome()) setOpened(true);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  return (
    <>
      {home && (
        <Suspense fallback={null}>
          <Landing />
        </Suspense>
      )}
      {opened && (
        <div hidden={home}>
          <App />
        </div>
      )}
    </>
  );
}
