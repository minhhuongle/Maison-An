import { identity as appIdentity } from './config/identity';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { ProductTour } from './components/onboarding/ProductTour';
import { LumiPanel } from './components/copilot/CopilotPanel';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { isBusinessPage } from './types/business';
import { AuthenticatedUser } from './services/auth';
import { Language, locales, term, translate, translatedText, useLanguage } from './config/language';
import { navigationFor } from './config/navigation';
import { propertyDisplayName } from './data/hospitalityMedia';
import { maisonanApi } from './services/api';
import {
  ContextBootstrap,
  ExecutiveDashboardPayload,
  HousekeepingStatus,
  OperationalStatus,
  ScopeParams,
} from './types/maisonan';

const AutomationCenter = lazy(() => import('./components/automation/AutomationViews').then(({ AutomationCenter }) => ({ default: AutomationCenter })));
const WorkforceView = lazy(() => import('./components/automation/AutomationViews').then(({ WorkforceView }) => ({ default: WorkforceView })));
const AccountsView = lazy(() => import('./components/admin/AccountsView').then(({ AccountsView }) => ({ default: AccountsView })));
const IntelligenceCenter = lazy(() => import('./components/intelligence/IntelligenceCenter').then(({ IntelligenceCenter }) => ({ default: IntelligenceCenter })));
const ExecutiveDashboard = lazy(() => import('./components/dashboard/ExecutiveDashboard').then(({ ExecutiveDashboard }) => ({ default: ExecutiveDashboard })));
const FrontDeskView = lazy(() => import('./components/operations/FrontDeskView').then(({ FrontDeskView }) => ({ default: FrontDeskView })));
const HousekeepingEngineeringView = lazy(() => import('./components/operations/HousekeepingEngineeringView').then(({ HousekeepingEngineeringView }) => ({ default: HousekeepingEngineeringView })));
const ReservationsView = lazy(() => import('./components/operations/ReservationsView').then(({ ReservationsView }) => ({ default: ReservationsView })));
const RoomsAndRatesView = lazy(() => import('./components/operations/RoomsAndRatesView').then(({ RoomsAndRatesView }) => ({ default: RoomsAndRatesView })));
const OrganizationView = lazy(() => import('./components/views/OrganizationView').then(({ OrganizationView }) => ({ default: OrganizationView })));
const SecondaryViews = lazy(() => import('./components/views/SecondaryViews').then(({ SecondaryViews }) => ({ default: SecondaryViews })));
const BusinessWorkspace = lazy(() => import('./components/business/BusinessWorkspace').then(({ BusinessWorkspace }) => ({ default: BusinessWorkspace })));

export function WorkspaceApp({ user, onLogout, onTourComplete, onChangeLanguage }: { user: AuthenticatedUser; onLogout: () => Promise<void>; onTourComplete: () => Promise<void>; onChangeLanguage: (language: Language) => void }) {
  const { language } = useLanguage();
  const t = translate(language);
  const [context, setContext] = useState<ContextBootstrap | null>(null);
  const identity = { ...user, ...context?.activeUser, permissions: context?.activeRole.permissions ?? user.permissions };
  const allowedPages = navigationFor(identity.scopeLevel, identity.permissions, identity.roleCode).flatMap((group) => group.items.map((item) => item.id));
  allowedPages.push('profile');
  const readPage = () => {
    const route = window.location.pathname.split('/').filter(Boolean)[0];
    return !route || route === 'app' ? 'dashboard' : route;
  };
  const [requestedPage, setActivePage] = useState(readPage);
  const activePage = allowedPages.includes(requestedPage) ? requestedPage : allowedPages[0];
  useEffect(() => {
    const pop = () => setActivePage(readPage());
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);
  useEffect(() => {
    if (activePage !== requestedPage) window.history.replaceState({}, '', activePage === 'dashboard' ? '/app' : '/' + activePage);
  }, [activePage, requestedPage]);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia('(max-width: 1023px)').matches);
  const [lumiOpen, setLumiOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [onboardingAnswered, setOnboardingAnswered] = useState(false);
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [onboardingError, setOnboardingError] = useState(false);
  const [reduceEffects, setReduceEffects] = useState(() => localStorage.getItem('maisonan-reduce-effects') === 'true');
  const lumiButton = useRef<HTMLButtonElement>(null);
  const mainView = useRef<HTMLElement>(null);
  const sidebarCollapsed = isNarrow ? !mobileNavOpen : desktopCollapsed;

  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 1023px)');
    const update = () => {
      setIsNarrow(viewport.matches);
      setMobileNavOpen(false);
    };
    viewport.addEventListener('change', update);
    return () => viewport.removeEventListener('change', update);
  }, []);

  const navigate = (pageId: string) => {
    if (!allowedPages.includes(pageId)) return;
    if (activePage !== pageId) {
      mainView.current?.scrollTo({ top: 0, left: 0 });
      window.history.pushState({}, '', pageId === 'dashboard' ? '/app' : '/' + pageId);
    }
    setActivePage(pageId);
    setMobileNavOpen(false);
  };

  const closeLumi = () => {
    setLumiOpen(false);
    lumiButton.current?.focus({ preventScroll: true });
  };

  const changeEffects = (reduced: boolean) => {
    setReduceEffects(reduced);
    localStorage.setItem('maisonan-reduce-effects', String(reduced));
  };
  const [intelligenceRevision, setIntelligenceRevision] = useState(0);
  const refreshIntelligence = () => setIntelligenceRevision((value) => value + 1);

  const [scope, setScope] = useState<ScopeParams>({ groupId: user.hotelGroupId });
  const requestVersion = useRef(0);

  const [dashboard, setDashboard] = useState<ExecutiveDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const onboardingKey = `maisonan-onboarding/${user.id}/${user.loginCount}`;
  const showOnboarding = Boolean(dashboard && !onboardingAnswered &&
    (!user.hasCompletedTour || (user.loginCount === 1 && !sessionStorage.getItem(onboardingKey))));
  const openTour = () => { navigate('dashboard'); setLumiOpen(false); setOnboardingAnswered(true); setTourOpen(true); };

  const loadWorkspaceData = useCallback(async (targetScope: ScopeParams) => {
    const request = ++requestVersion.current;
    setLoading(true);
    setError(null);
    try {
      const ctx = await maisonanApi.getContext(targetScope);
      const dash = ctx.activeRole.permissions.includes('dashboard:read') ? await maisonanApi.getExecutiveDashboard(targetScope) : null;
      if (request !== requestVersion.current) return;
      setContext(ctx);
      setDashboard(dash);
    } catch (err) {
      if (request !== requestVersion.current) return;
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối máy chủ Aurelia Grand Saigon Backend.'
      );
    } finally {
      if (request === requestVersion.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspaceData(scope);
  }, [scope, loadWorkspaceData]);

  const handleChangeScope = (patch: Partial<ScopeParams>) => {
    setScope((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  const handleUpdateRoomStatus = async (
    roomId: string,
    patch: { occupancyStatus?: OperationalStatus; housekeepingStatus?: HousekeepingStatus }
  ) => {
    await maisonanApi.updateRoomStatus(scope, roomId, patch);
    const updatedDash = await maisonanApi.getExecutiveDashboard(scope);
    setDashboard(updatedDash);
  };

  const refreshDashboard = useCallback(async () => {
    const updatedDash = await maisonanApi.getExecutiveDashboard(scope);
    setDashboard(updatedDash);
  }, [scope]);

  const canWatchServiceEvents = Boolean(context?.activeRole.permissions.includes('operations:read')
    && context.activeRole.permissions.includes('dashboard:read'));
  useEffect(() => {
    if (!canWatchServiceEvents) return;
    const events = maisonanApi.serviceEvents(scope);
    let revision = 0;
    events.onmessage = () => {
      const received = ++revision;
      void maisonanApi.getExecutiveDashboard(scope).then((updated) => {
        if (received === revision) setDashboard(updated);
      }).catch(() => { /* Leave the current dashboard visible if a refresh fails. */ });
    };
    return () => { revision++; events.close(); };
  }, [canWatchServiceEvents, scope]);

  const handleAcknowledgeAlert = async (alertId: string) => {
    await maisonanApi.acknowledgeAlert(scope, alertId);
    const updatedDash = await maisonanApi.getExecutiveDashboard(scope);
    setDashboard(updatedDash);
  };

  if (loading && !context) {
    return (
      <div className="min-h-screen bg-maisonan-canvas flex flex-col items-center justify-center gap-3 text-[#14213D]">
        <Loader2 className="w-8 h-8 animate-spin text-[#B8860B]" />
        <div className="text-sm font-bold tracking-[0.2em]">{appIdentity.product}</div>
        <div className="text-xs text-slate-500">
          {t('Đang khởi tạo không gian quản trị khách sạn...', 'Initializing the hotel workspace…')}
        </div>
      </div>
    );
  }

  if (error && !context) {
    return (
      <div className="min-h-screen bg-maisonan-canvas flex items-center justify-center p-6">
        <div className="bg-white border border-rose-200 rounded-xl p-6 max-w-md text-center space-y-3 shadow-sm">
          <div className="text-base font-bold text-[#14213D]">
            {t('Lỗi kết nối Aurelia Grand Saigon', 'Cannot connect to Aurelia Grand Saigon.')}
          </div>
          <p className="text-xs text-slate-600">{translatedText(error, language)}</p>
          <button
            onClick={() => void loadWorkspaceData(scope)}
            className="px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold hover:bg-[#1E2F54]"
          >
            {t('Thử lại', 'Try again')}
          </button>
        </div>
      </div>
    );
  }

  if (!context) return null;

  const visibleProperties = context.hierarchy.properties.filter((property) =>
    (!scope.brandId || property.brandId === scope.brandId) && (!scope.propertyId || property.id === scope.propertyId));
  const scopedProperty = visibleProperties.length === 1 ? visibleProperties[0] : undefined;
  const canWriteOperations =
    context.activeRole.permissions.includes('operations:write');
  const alerts = dashboard?.alerts ?? [];
  const openAlertsCount = alerts.filter((a) => a.status === 'OPEN').length;

  return (
    <div className={`maisonan-shell flex h-dvh w-full overflow-hidden text-[#1E293B] ${reduceEffects ? 'maisonan-reduced-motion' : ''}`}>
      {isNarrow && mobileNavOpen && <button type="button" className="fixed inset-0 z-30 bg-[#111B33]/55" aria-label={t('Đóng điều hướng', 'Close navigation')} onClick={() => setMobileNavOpen(false)} />}
      <div inert={showOnboarding || tourOpen} className="relative w-16 shrink-0 lg:w-auto">
        <Sidebar
          activePage={activePage}
          onNavigate={navigate}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => isNarrow ? setMobileNavOpen((open) => !open) : setDesktopCollapsed((collapsed) => !collapsed)}
          openAlertsCount={openAlertsCount}
          context={context}
          onLogout={onLogout}
          language={language}
          onShowTour={openTour}
        />
      </div>

      <div inert={showOnboarding || tourOpen} className="flex min-w-0 flex-1 flex-col">
        <Topbar
          key={JSON.stringify(scope)}
          context={context}
          scope={scope}
          onChangeScope={handleChangeScope}
          alerts={alerts}
          onNavigate={navigate}
          reduceEffects={reduceEffects}
          onChangeEffects={changeEffects}
          onShowTour={openTour}
          language={language}
          onChangeLanguage={onChangeLanguage}
        />

        <div className="flex-1 flex min-h-0 overflow-hidden">
          <main ref={mainView} className="maisonan-workspace min-w-0 flex-1 overflow-y-auto p-3 pb-24 sm:p-5 sm:pb-24 lg:px-6">
            <div className="max-w-[1440px] mx-auto">
              <Suspense fallback={<p role="status" className="p-4 text-sm">{t('Đang mở phân hệ…', 'Loading workspace…')}</p>}>
              {activePage === 'organization' ? (
                <OrganizationView user={identity} showDashboard={(propertyId) => { handleChangeScope({ brandId: null, propertyId }); navigate('dashboard'); }} />
              ) : activePage === 'accounts' ? (
                <AccountsView />
              ) : activePage === 'profile' ? (
                <section className="maisonan-surface space-y-2 p-5">
                  <h1 className="text-xl font-bold text-[#111B33]">{t('Hồ sơ cá nhân', 'My profile')}</h1>
                  <p className="font-semibold">{context.activeUser.fullName}</p>
                  <p className="text-sm">{context.activeUser.title} · {context.activeUser.department}</p>
                  <p className="text-sm">{context.activeUser.email}</p>
                  <p className="text-sm">{term(context.activeUser.roleCode, language)}</p>
                  <p className="text-sm">{t('Ngôn ngữ', 'Language')} · <span lang={language}>{locales[language].name}</span></p>
                </section>
              ) : activePage === 'dashboard' && dashboard ? (
                <ExecutiveDashboard
                  language={language}
                  data={dashboard}
                  canWriteOperations={canWriteOperations}
                  onUpdateRoomStatus={handleUpdateRoomStatus}
                  onAcknowledgeAlert={handleAcknowledgeAlert}
                  onSelectProperty={(propertyId) => handleChangeScope({ propertyId })}
                />
              ) : activePage === 'rooms' ? (
                <RoomsAndRatesView
                  context={context}
                  scope={scope}
                  canWrite={canWriteOperations}
                  onDataMutated={refreshDashboard}
                />
              ) : activePage === 'reservations' ? (
                <ReservationsView
                  context={context}
                  scope={scope}
                  canWrite={canWriteOperations}
                  onDataMutated={refreshDashboard}
                />
              ) : activePage === 'front-desk' ? (
                <FrontDeskView
                  scope={scope}
                  canWrite={canWriteOperations}
                  onDataMutated={refreshDashboard}
                  onOpenExperiences={() => navigate('experiences')}
                />
              ) : activePage === 'housekeeping' ? (
                <HousekeepingEngineeringView
                  context={context}
                  scope={scope}
                  canWrite={canWriteOperations}
                  onDataMutated={refreshDashboard}
                />
              ) : activePage === 'automation' ? (
                <AutomationCenter key={JSON.stringify(scope)} scope={scope} language={language} onRecommendations={() => navigate('intelligence')} />
              ) : activePage === 'workforce' ? (
                <WorkforceView key={JSON.stringify(scope)} scope={scope} language={language} />
              ) : activePage === 'intelligence' ? (
                <IntelligenceCenter key={JSON.stringify(scope)} scope={scope} context={context} revision={intelligenceRevision} onDecision={refreshIntelligence} />
              ) : isBusinessPage(activePage) ? (
                <BusinessWorkspace
                  key={JSON.stringify([activePage, scope])}
                  page={activePage}
                  scope={scope}
                  context={context}
                  canWrite={canWriteOperations}
                />
              ) : dashboard ? (
                <SecondaryViews
                  pageId={activePage}
                  context={context}
                  scope={scope}
                  dashboard={dashboard}
                  onChangeScope={handleChangeScope}
                  onNavigate={navigate}
                />
              ) : null}
              </Suspense>
            </div>
          </main>

        </div>
      </div>
      {context.activeRole.permissions.includes('intelligence:read') && <><LumiPanel
        key={JSON.stringify([activePage, scope, language])}
        language={language}
        onDecision={refreshIntelligence}
        isOpen={lumiOpen}
        onClose={closeLumi}
        currentPage={activePage}
        scope={scope}
        propertyName={scopedProperty && propertyDisplayName(scopedProperty.code, scopedProperty.name)}
      />
      <button ref={lumiButton} type="button" inert={showOnboarding || tourOpen} aria-expanded={lumiOpen} aria-controls="lumi-assistant"
        className="maisonan-lumi-button fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-[#B8860B] via-[#D4AF37] to-[#996515] px-4 py-3 text-sm font-extrabold text-[#171107]"
        onClick={() => setLumiOpen((open) => !open)}>
        <span aria-hidden="true" className="maisonan-lumi-ring" />
        <Sparkles size={18} /> {t('Hỏi Lumi', 'Ask Lumi')}
      </button></>}
      {showOnboarding && <div className="fixed inset-0 z-[70] grid place-items-center bg-[#111B33]/55 p-4" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
        <section className="w-full max-w-lg space-y-4 rounded-2xl border border-maisonan-gold/55 bg-maisonan-canvas p-6 shadow-xl">
          <h2 id="onboarding-title" className="text-2xl font-bold text-maisonan-navy">{t('Chào mừng bạn đến với Aurelia Grand Saigon!', 'Welcome to Aurelia Grand Saigon!')}</h2>
          <p>{t('Bạn đã từng sử dụng hệ thống này trước đây chưa?', 'Have you used this system before?')}</p>
          <div className="flex flex-wrap gap-2">
            <button autoFocus type="button" disabled={onboardingSaving} className="maisonan-primary rounded-lg px-3 py-2 text-sm" onClick={openTour}>{t('Chưa, xem hướng dẫn', 'No, start the tour')}</button>
            <button type="button" disabled={onboardingSaving} className="rounded-lg border border-maisonan-line px-3 py-2 text-sm" onClick={async () => {
              setOnboardingSaving(true);
              setOnboardingError(false);
              try {
                if (!user.hasCompletedTour) await onTourComplete();
                sessionStorage.setItem(onboardingKey, 'complete');
                setOnboardingAnswered(true);
              }
              catch { setOnboardingError(true); }
              finally { setOnboardingSaving(false); }
            }}>{t('Rồi, bỏ qua hướng dẫn', 'Yes, skip the tour')}</button>
          </div>
          {onboardingError && <p role="alert" className="text-sm text-rose-800">{t('Chưa lưu được lựa chọn. Vui lòng thử lại.', 'Your choice could not be saved. Please try again.')}</p>}
        </section>
      </div>}
      {tourOpen && activePage === 'dashboard' && dashboard && <ProductTour language={language} identity={identity.scopeLevel} canUseOperations={identity.permissions.includes('operations:read')} onFinish={async () => {
        if (!user.hasCompletedTour) await onTourComplete();
        sessionStorage.setItem(onboardingKey, 'complete');
        setTourOpen(false);
      }} />}
    </div>
  );
}

