import { identity } from './config/identity';
import { enterStaff } from './config/staffRoutes';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from './i18n/LanguageContext';
import './index.css';

const Editorial = lazy(() => import('./pages/Editorial'));
const GuestPortal = lazy(() => import('./components/guest/GuestPortal').then(({ GuestPortal }) => ({ default: GuestPortal })));
const AuthGate = lazy(() => import('./components/auth/AuthGate').then(({ AuthGate }) => ({ default: AuthGate })));
// Move preferences once. Do not duplicate tokens or create a session.
try {
  for (const store of [localStorage,sessionStorage]) for (const key of Object.keys(store)) {
    if (!/^luxora[-_:]/.test(key) || /token|password|secret/i.test(key)) continue;
    const next=key.replace(/^luxora/,'maisonan');
    if (store.getItem(next)===null) store.setItem(next, store.getItem(key)!);
    store.removeItem(key);
  }
} catch { /* storage may be disabled */ }
const pathname = window.location.pathname;
const prefix = import.meta.env.BASE_URL.replace(/\/$/, '');
const path = prefix && pathname.startsWith(prefix + '/') ? pathname.slice(prefix.length) : pathname;
// Only explicit staff entries and existing authenticated bookmarks load the PMS.
if (/^\/maisonan\/?$/.test(path) && !location.search && !location.hash)
  history.replaceState(history.state, '', '#trai-nghiem-3d');
const tour = /^\/maisonan\/?$/.test(path) && location.hash === '#trai-nghiem-3d';
const staff = !tour && enterStaff(path);
const guest = /^\/guest(?:\/|$)/.test(path);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<main aria-label={identity.product} />}>
      {guest || staff ? <LanguageProvider>{guest ? <GuestPortal /> : <AuthGate />}</LanguageProvider> : <Editorial />}
    </Suspense>
  </StrictMode>
);

