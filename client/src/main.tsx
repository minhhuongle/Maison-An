import { identity } from './config/identity';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from './i18n/LanguageContext';
import './index.css';

const Editorial = lazy(() => import('./pages/Editorial'));
const GuestPortal = lazy(() => import('./components/guest/GuestPortal').then(({ GuestPortal }) => ({ default: GuestPortal })));
const AuthGate = lazy(() => import('./components/auth/AuthGate').then(({ AuthGate }) => ({ default: AuthGate })));
const pathname = window.location.pathname;
const prefix = import.meta.env.BASE_URL.replace(/\/$/, '');
const path = prefix && pathname.startsWith(prefix + '/') ? pathname.slice(prefix.length) : pathname;
const editorial = path === '/' || /^\/lobby-3d\/?$/.test(path);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<main aria-label={identity.product} />}>
      {editorial ? <Editorial /> : <LanguageProvider>{/^\/guest(?:\/|$)/.test(path) ? <GuestPortal /> : <AuthGate />}</LanguageProvider>}
    </Suspense>
  </StrictMode>
);

