import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { LanguageSwitcher } from '../layout/LanguageSwitcher';
import { Language, readLanguage, useLocale } from '../../config/language';
import { useLanguage } from '../../i18n/LanguageContext';
import { AuthenticatedUser, AuthError, authApi, sessionExpired } from '../../services/auth';
import { AuthScreen } from './AuthScreen';
import { SetupWizard } from './SetupWizard';
import { Welcome } from './Welcome';
import { ManagementIntroEntry } from '../cinematic-intro/management/ManagementIntroEntry';
import { replayIntroLabel, replayManagementIntro } from '../cinematic-intro/shared/session';

const workspaceDestinations = new Set(['/front-desk', '/experiences', '/housekeeping', '/app']);
const WorkspaceApp = lazy(() => import('../../App').then(({ WorkspaceApp }) => ({ default: WorkspaceApp })));
function afterLogin() {
  const next = new URLSearchParams(window.location.search).get('next') ?? '/app';
  return workspaceDestinations.has(next) ? next : '/app';
}

export function AuthGate() {
  return <><ManagementIntroEntry /><SessionGate /></>;
}

function SessionGate() {
  const { language, setLanguage } = useLanguage();
  const { t, text } = useLocale();
  const saveQueue = useRef(Promise.resolve());
  const latestChoice = useRef(0);
  const [languageError, setLanguageError] = useState(false);
  const [user, setUser] = useState<AuthenticatedUser | null>();
  const [path, setPath] = useState(() => window.location.pathname.replace(/\/+$/, '') || '/');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const [signup, setSignup] = useState<Awaited<ReturnType<typeof authApi.status>>>();
  const [signupError, setSignupError] = useState('');
  const [signupRetry, setSignupRetry] = useState(0);

  const navigate = useCallback((next: string, message = '', replace = false) => {
    if (window.location.pathname !== next) window.history[replace ? 'replaceState' : 'pushState']({}, '', next);
    setPath(next);
    setNotice(message);
  }, []);
  const saveProfileLanguage = useCallback((userId: string, choice: Language) => {
    const revision = ++latestChoice.current;
    setLanguageError(false);
    saveQueue.current = saveQueue.current.then(async () => {
      if (latestChoice.current !== revision) return;
      try {
        await authApi.saveLanguage(choice);
        if (latestChoice.current === revision) setUser((identity) =>
          identity?.id === userId ? { ...identity, preferredLanguage: choice } : identity);
      } catch {
        if (latestChoice.current === revision) setLanguageError(true);
      }
    });
  }, []);

  const receiveIdentity = useCallback((identity: AuthenticatedUser) => {
    setUser(identity);
    if (identity.preferredLanguage) setLanguage(identity.preferredLanguage);
    else if (readLanguage() !== 'vi') saveProfileLanguage(identity.id, readLanguage());
  }, [setLanguage, saveProfileLanguage]);

  const finishLogin = (identity: AuthenticatedUser) => {
    receiveIdentity(identity);
    navigate(afterLogin(), '', true);
  };

  const changeLanguage = (choice: Language) => {
    setLanguage(choice);
    if (user) saveProfileLanguage(user.id, choice);
  };

  useEffect(() => {
    let active = true;
    authApi.me().then(({ user }) => { if (active) receiveIdentity(user); }).catch((err: Error) => {
      if (!active) return;
      if (err instanceof AuthError && err.status === 401) {
        setUser(null);
        if (err.code === 'SESSION_REVOKED') navigate('/welcome', err.message, true);
      } else setError(err.message);
    });
    return () => { active = false; };
  }, [navigate, receiveIdentity, retry]);

  useEffect(() => {
    const pop = () => { setPath(window.location.pathname.replace(/\/+$/, '') || '/'); setNotice(''); };
    const expire = () => { latestChoice.current++; setLanguageError(false); setUser(null); navigate('/welcome', 'Phiên đăng nhập đã kết thúc.', true); };
    window.addEventListener('popstate', pop);
    window.addEventListener(sessionExpired, expire);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener(sessionExpired, expire);
    };
  }, [navigate]);

  const isSignup = path === '/register' || path === '/setup';
  const publicPage = isSignup || path === '/welcome' || path === '/login';
  useEffect(() => {
    if (user && publicPage) navigate(afterLogin(), '', true);
    if (user === null && !publicPage) navigate(path === '/' ? '/welcome' : '/login', '', true);
  }, [user, path, publicPage, navigate]);

  useEffect(() => {
    if (user !== null || !isSignup) { setSignup(undefined); setSignupError(''); return; }
    let active = true;
    setSignup(undefined);
    setSignupError('');
    authApi.status().then((status) => {
      if (!active) return;
      const target = status.requiresSetup ? '/setup' : '/register';
      setSignup(status);
      if (path !== target) navigate(target, '', true);
    }).catch((err: Error) => { if (active) setSignupError(err.message); });
    return () => { active = false; };
  }, [user, isSignup, path, navigate, signupRetry]);

  if (user === undefined || (user && publicPage) || (!user && isSignup && !signup)) {
    const message = signupError || error;
    return <main className="grid min-h-dvh place-items-center bg-luxora-canvas p-4">
      {message ? <div className="luxora-surface space-y-2 p-5 text-sm"><p role="alert">{text(message)}</p><button className="underline" onClick={() => {
        setError('');
        if (signupError) setSignupRetry((value) => value + 1);
        else setRetry((value) => value + 1);
      }}>{t('Thử lại', 'Try again')}</button></div>
        : <Loader2 className="animate-spin text-luxora-gold" aria-label={t('Đang kiểm tra hệ thống', 'Checking the system')} />}
    </main>;
  }

  if (!user) return <>
    <div className="fixed right-3 top-3 z-30 flex items-center gap-2 sm:right-6 sm:top-5">
      {path === '/login' && <button type="button" onClick={replayManagementIntro}
        className="rounded-lg border border-luxora-line bg-white px-2.5 py-2 text-xs font-semibold text-luxora-navy">{replayIntroLabel(language)}</button>}
      <LanguageSwitcher language={language} onChange={changeLanguage} />
    </div>
    {notice && <p role="status" className="mx-auto max-w-lg px-5 pt-3 text-center text-sm text-slate-700">{text(notice)}</p>}
    {path === '/' || path === '/welcome' ? <Welcome navigate={navigate} />
      : signup?.requiresSetup && isSignup ? <SetupWizard requiresCode={signup.requiresSetupCode} navigate={navigate} onLogin={finishLogin} />
      : <AuthScreen key={path} register={isSignup} navigate={navigate} onLogin={finishLogin} />}
  </>;

  return <>
    {languageError && <div role="status" className="fixed bottom-5 left-20 z-[55] max-w-[calc(100vw-6rem)] rounded-lg border border-luxora-line bg-white p-3 text-sm shadow-sm">
      {t('Chưa đồng bộ được ngôn ngữ vào hồ sơ.', 'The language could not be saved to your profile.')}
      <button type="button" className="ml-2 font-semibold underline" onClick={() => saveProfileLanguage(user.id, language)}>{t('Thử lại', 'Try again')}</button>
    </div>}
    <Suspense fallback={<main className="grid min-h-dvh place-items-center bg-luxora-canvas"><Loader2 className="animate-spin text-luxora-gold" aria-label={t('Đang mở không gian quản trị', 'Loading workspace')} /></main>}>
    <WorkspaceApp key={user.id} user={user} onChangeLanguage={changeLanguage} onTourComplete={async () => {
    await authApi.completeTour();
    setUser((identity) => identity && { ...identity, hasCompletedTour: true });
  }} onLogout={async () => {
    await saveQueue.current;
    latestChoice.current++;
    try { await authApi.logout(); }
    catch (err) { if (!(err instanceof AuthError && err.status === 401)) throw err; }
    setLanguageError(false);
    setUser(null);
    navigate('/welcome', '', true);
  }} /></Suspense></>;
}

