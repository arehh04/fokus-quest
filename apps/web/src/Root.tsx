import { useEffect, useState } from 'react';
import App from './App';
import ReportPage from './components/ReportPage';
import { reportTokenFromHash } from './lib/reportApi';

/** The game, or the read-only report page when the address is `#/report/<token>`. */
export default function Root() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const token = reportTokenFromHash(hash);
  return token ? <ReportPage token={token} /> : <App />;
}
