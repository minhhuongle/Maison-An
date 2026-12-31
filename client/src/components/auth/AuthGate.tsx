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

import { authPath, workspacePaths } from '../../config/staffRoutes';

const workspaceDestinations = new Set(workspacePaths);
const WorkspaceApp = lazy(() => import('../../App').then(({ WorkspaceApp }) => ({ default: WorkspaceApp })));
const OfflineWorkspace = lazy(() => import('./OfflineWorkspace'));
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
  const [path, setPath] = useState(authPath);
  const [error, setError] = useState('');
  const [offline,setOffline] = useState(false);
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
    const pop = () => { setPath(authPath()); setNotice(''); };
    const expire = () => { latestChoice.current++; setLanguageError(false); setUser(null); navigate('/welcome', 'Phiên đăng nhập đã kết thúc.', true); };
    window.addEventListener('popstate', pop);
    window.addEventListener(sessionExpired, expire);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener(sessionExpired, expire);
    };
  }, [navigate]);

  const isSignup = path === '/register' || path === '/setup';
  const publicPage = isSignup || path === '/welcome' || path === '/login' || path === '/maisonan' || path === '/maison_an';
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

  if (offline) return <OfflineWorkspace exit={() => {
    setOffline(false); setError(''); setUser(undefined); setRetry(value=>value+1);
  }} />;
  if (user === undefined || (user && publicPage) || (!user && isSignup && !signup)) {
    const message = signupError || error;
    return <main className="grid min-h-dvh place-items-center bg-maisonan-canvas p-4">
      {message ? <div className="maisonan-surface max-w-md space-y-5 p-7 text-sm">
        <h1 className="text-xl font-bold">Aurelia Grand Saigon · {t('Quản trị','Management')}</h1>
        <p role="alert">{text(message)}</p>
        <button className="block w-full rounded-lg bg-[#111B33] p-3 font-semibold text-white" onClick={()=>setOffline(true)}>
          {t('Đăng nhập Demo ngoại tuyến','Open offline demo')}
        </button>
        <div className="flex justify-between gap-4">
        <a href="/#trai-nghiem-3d">{t('Về sa bàn 3D','3D experience')}</a>
        <button className="underline" onClick={() => {
        setError('');
        if (signupError) setSignupRetry((value) => value + 1);
        else setRetry((value) => value + 1);
      }}>{t('Thử lại', 'Try again')}</button></div></div>
        : <Loader2 className="animate-spin text-maisonan-gold" aria-label={t('Đang kiểm tra hệ thống', 'Checking the system')} />}
    </main>;
  }

  if (!user) return <>
    <div className="fixed right-3 top-3 z-30 flex items-center gap-2 sm:right-6 sm:top-5">
      {(path === '/login' || path === '/maisonan') && <button type="button" onClick={replayManagementIntro}
        className="rounded-lg border border-maisonan-line bg-white px-2.5 py-2 text-xs font-semibold text-maisonan-navy">{replayIntroLabel(language)}</button>}
      <LanguageSwitcher language={language} onChange={changeLanguage} />
    </div>
    {notice && <p role="status" className="mx-auto max-w-lg px-5 pt-3 text-center text-sm text-slate-700">{text(notice)}</p>}
    {path === '/' || path === '/welcome' ? <Welcome navigate={navigate} />
      : signup?.requiresSetup && isSignup ? <SetupWizard requiresCode={signup.requiresSetupCode} navigate={navigate} onLogin={finishLogin} />
      : <AuthScreen key={path} register={isSignup} navigate={navigate} onLogin={finishLogin} onUnavailable={message=>{
          setError(message); setUser(undefined);
        }} />}
  </>;

  return <>
    {languageError && <div role="status" className="fixed bottom-5 left-20 z-[55] max-w-[calc(100vw-6rem)] rounded-lg border border-maisonan-line bg-white p-3 text-sm shadow-sm">
      {t('Chưa đồng bộ được ngôn ngữ vào hồ sơ.', 'The language could not be saved to your profile.')}
      <button type="button" className="ml-2 font-semibold underline" onClick={() => saveProfileLanguage(user.id, language)}>{t('Thử lại', 'Try again')}</button>
    </div>}
    <Suspense fallback={<main className="grid min-h-dvh place-items-center bg-maisonan-canvas"><Loader2 className="animate-spin text-maisonan-gold" aria-label={t('Đang mở không gian quản trị', 'Loading workspace')} /></main>}>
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

