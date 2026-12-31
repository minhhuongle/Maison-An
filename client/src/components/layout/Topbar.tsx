import { useEffect, useRef, useState } from 'react';
import { Bell, Building2, ChevronDown, Eye, Layers, Lock, Search, Settings2, X } from 'lucide-react';
import { Language, term, translate, LocaleText } from '../../config/language';
import { LanguageSwitcher } from './LanguageSwitcher';
import { replayIntroLabel, replayManagementIntro } from '../cinematic-intro/shared/session';
import { maisonanApi } from '../../services/api';
import { ContextBootstrap, EnrichedAlert, ScopeParams } from '../../types/maisonan';
import { propertyDisplayName } from '../../data/hospitalityMedia';

interface TopbarProps {
  context: ContextBootstrap;
  scope: ScopeParams;
  onChangeScope: (next: Partial<ScopeParams>) => void;
  alerts: EnrichedAlert[];
  onNavigate: (pageId: string) => void;
  reduceEffects: boolean;
  onChangeEffects: (reduced: boolean) => void;
  onShowTour: () => void;
  language: Language;
  onChangeLanguage: (language: Language) => void;
}

type SearchResults = Awaited<ReturnType<typeof maisonanApi.search>>;
type Popover = 'search' | 'notifications' | 'settings';

function ScopeSelect({ id, label, options, value, enabled, icon: Icon, onChange }: {
  id: string;
  label: string;
  options: Array<{ id: string; label: string }>;
  value: string;
  enabled: boolean;
  icon: typeof Building2;
  onChange: (value: string) => void;
}) {
  const current = options.find((option) => option.id === value)?.label ?? label;
  return (
    <label htmlFor={id} className="maisonan-filter relative inline-flex min-w-fit items-center gap-2 whitespace-nowrap rounded-lg border border-maisonan-line bg-white px-2.5 py-2 text-xs font-semibold text-maisonan-navy focus-within:ring-2 focus-within:ring-maisonan-gold/60">
      <Icon size={15} className="shrink-0 text-maisonan-gold" />
      <span aria-hidden="true">{current}</span>
      {enabled ? <ChevronDown size={13} className="shrink-0 text-slate-500" /> : <Lock size={12} className="shrink-0 text-slate-500" />}
      <select id={id} aria-label={label} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default" value={value}
        disabled={!enabled} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    </label>
  );
}

export function Topbar({ context, scope, onChangeScope, alerts, onNavigate, reduceEffects, onChangeEffects, onShowTour, language, onChangeLanguage }: TopbarProps) {
  const { activeUser, hierarchy } = context;
  const t = translate(language);
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [popover, setPopover] = useState<Popover | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const openAlerts = alerts.filter((alert) => alert.status === 'OPEN');
  const canSelectBrand = activeUser.scopeLevel === 'GROUP';
  const canSelectProperty = activeUser.scopeLevel !== 'PROPERTY';
  const brandId = canSelectBrand ? scope.brandId ?? '' : activeUser.brandId ?? hierarchy.brands[0]?.id ?? '';
  const visibleProperties = hierarchy.properties.filter((property) => !brandId || property.brandId === brandId);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (![searchRef, notificationsRef, settingsRef].some((ref) => ref.current?.contains(target))) setPopover(null);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setPopover(null); };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) return;
    let active = true;
    const timer = window.setTimeout(() => {
      maisonanApi.search(scope, query).then((value) => {
        if (active) setResults(value);
      }).catch(() => { if (active) setResults(null); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [searchQuery, scope]);

  const resultCount = results ? results.properties.length + results.rooms.length + results.reservations.length : 0;
  const searchAction = (page: string, propertyId?: string) => {
    if (propertyId) onChangeScope({ propertyId });
    onNavigate(page);
    setPopover(null);
  };
  const switchPopover = (name: Popover) => setPopover((current) => current === name ? null : name);

  return <header className="maisonan-topbar relative z-20 shrink-0 border-b border-maisonan-line bg-white/90 backdrop-blur-md">
    <div className="maisonan-topbar-grid px-3 py-3 sm:px-5">
      <div className="topbar-filters flex flex-wrap items-center gap-2" aria-label={t('Bộ lọc cơ sở', 'Property filters')}>
        <ScopeSelect id="topbar-brand" label={t('Thương hiệu', 'Brand')} enabled={canSelectBrand} value={brandId} icon={Layers}
          options={[...(canSelectBrand ? [{ id: '', label: t('Tất cả thương hiệu', 'All Brands') }] : []), ...hierarchy.brands.map(({ id, name }) => ({ id, label: name }))]}
          onChange={(value) => onChangeScope({ brandId: value || null, propertyId: null })} />
        <ScopeSelect id="topbar-property" label={t('Cơ sở', 'Property')} enabled={canSelectProperty} value={canSelectProperty ? scope.propertyId ?? '' : activeUser.propertyId ?? ''}
          icon={Building2} options={[...(canSelectProperty ? [{ id: '', label: t('Tất cả cơ sở', 'All Properties') }] : []), ...visibleProperties.map(({ id, code, name }) => ({ id, label: propertyDisplayName(code, name) }))]}
          onChange={(value) => onChangeScope({ propertyId: value || null })} />
      </div>

      <div ref={searchRef} className="topbar-search relative flex-1 min-w-0 w-full max-w-md justify-self-center">
        <div className="flex h-10 items-center gap-2 rounded-lg border border-maisonan-line bg-maisonan-canvas/80 px-2.5 focus-within:ring-2 focus-within:ring-maisonan-gold/55">
          <Search size={16} className="shrink-0 text-maisonan-gold" />
          <input type="search" aria-label={t('Tìm kiếm toàn cục', 'Global search')} value={searchQuery}
            onFocus={() => setPopover('search')} onChange={(event) => {
              setSearchQuery(event.target.value);
              setResults(null);
              setPopover('search');
            }}
            placeholder={t('Tìm kiếm…', 'Search…')} className="min-w-0 w-full bg-transparent text-xs text-maisonan-navy placeholder:text-slate-500 focus:outline-none" />
          {searchQuery && <button type="button" aria-label={t('Xóa tìm kiếm', 'Clear search')} onClick={() => { setSearchQuery(''); setResults(null); }}><X size={14} /></button>}
        </div>
        {popover === 'search' && results && searchQuery.trim() && <section className="maisonan-popover absolute left-0 top-full mt-2 w-[min(24rem,calc(100vw-5rem))] max-h-[55dvh] overflow-y-auto p-3 text-xs" aria-label={t('Kết quả tìm kiếm', 'Search results')}>
          <div className="mb-2 flex justify-between gap-2 font-semibold text-maisonan-navy"><span><LocaleText vi={"Kết quả tìm kiếm"} en={"Search results"} /></span><span>{resultCount}<LocaleText vi={" mục"} en={" items"} /></span></div>
          {results.properties.map((item) => <button type="button" key={item.id} className="maisonan-search-row" onClick={() => searchAction('dashboard', item.id)}>
            <span>{propertyDisplayName(item.code, item.name)}</span><span>{item.city}</span></button>)}
          {results.rooms.map((item) => <button type="button" key={item.id} className="maisonan-search-row" onClick={() => searchAction('rooms', item.propertyId)}>
            <span><LocaleText vi={"Phòng "} en={"Room "} />{item.roomNumber}{item.guestName && ` · ${item.guestName}`}</span><span>{term(item.occupancyStatus, language)}</span></button>)}
          {results.reservations.map((item) => <button type="button" key={item.id} className="maisonan-search-row" onClick={() => searchAction('reservations')}>
            <span>{item.confirmationCode} · {item.guestName}</span><span>{item.propertyCode}</span></button>)}
          {!resultCount && <p className="py-2 text-slate-600"><LocaleText vi={"Không tìm thấy kết quả trong phạm vi hiện tại."} en={"No results in this scope."} /></p>}
        </section>}
      </div>

      <div className="topbar-actions flex shrink-0 items-center gap-2 sm:gap-3">
        <div ref={notificationsRef} className="relative">
          <button type="button" className="maisonan-icon-button relative" onClick={() => switchPopover('notifications')}
            aria-label={t('Thông báo vận hành', 'Operational notifications')} aria-expanded={popover === 'notifications'} aria-controls="topbar-notifications">
            <Bell size={17} />
            {openAlerts.length > 0 && <span className="maisonan-badge absolute -right-1 -top-1 rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-4 text-white">{openAlerts.length}</span>}
          </button>
          {popover === 'notifications' && <section id="topbar-notifications" className="maisonan-popover absolute -right-11 top-full mt-2 w-[min(21rem,calc(100vw-5rem))] p-3 text-xs">
            <div className="mb-2 flex justify-between gap-2"><h2 className="font-bold text-maisonan-navy"><LocaleText vi={"Thông báo vận hành"} en={"Operational notifications"} /></h2><span>{openAlerts.length}<LocaleText vi={" chưa xử lý"} en={" unresolved"} /></span></div>
            <div className="max-h-[50dvh] space-y-2 overflow-y-auto">
              {alerts.slice(0, 5).map((alert) => <article key={alert.id} className="rounded-lg border border-maisonan-line/75 bg-maisonan-canvas/70 p-2">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className={`maisonan-badge rounded-full px-2 py-0.5 font-semibold ${alert.severity === 'CRITICAL' ? 'bg-rose-100 text-rose-800' :
                    alert.severity === 'WARNING' ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-800'}`}>{term(alert.severity, language)}</span>
                  <span className="font-semibold text-slate-600">{alert.propertyCode}</span>
                </div>
                <div className="font-semibold text-maisonan-navy">{alert.title}</div>
              </article>)}
              {!alerts.length && <p className="text-slate-600"><LocaleText vi={"Chưa có thông báo trong phạm vi này."} en={"No notifications in this scope."} /></p>}
            </div>
          </section>}
        </div>
        {['GROUP_OWNER', 'BRAND_MANAGER', 'PROPERTY_GM', 'DEPARTMENT_MANAGER'].includes(activeUser.roleCode) && <a href="/guest?preview=1" target="_blank" rel="noreferrer"
          className="inline-flex h-10 min-w-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-maisonan-line bg-white px-2.5 text-maisonan-navy hover:border-maisonan-gold/70" aria-label={t('Xem thử giao diện Khách hàng', 'Preview guest experience')}
          title={t('Xem thử giao diện Khách hàng', 'Preview guest experience')}><Eye size={17} /><span className="hidden text-xs font-semibold 2xl:inline">{t('Xem thử giao diện Khách hàng', 'Preview guest experience')}</span></a>}
        <LanguageSwitcher language={language} onChange={onChangeLanguage} />
        <div ref={settingsRef} className="relative">
          <button type="button" className="maisonan-icon-button" onClick={() => switchPopover('settings')} aria-label={t('Cài đặt nhanh', 'Quick settings')}
            aria-expanded={popover === 'settings'} aria-controls="topbar-settings"><Settings2 size={17} /></button>
          {popover === 'settings' && <section id="topbar-settings" className="maisonan-popover absolute right-0 top-full mt-2 w-[min(16rem,calc(100vw-5rem))] p-3 text-sm">
            <h2 className="font-semibold text-maisonan-navy">{t('Cài đặt nhanh', 'Quick settings')}</h2>
            <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 text-xs">
              {t('Giảm hiệu ứng chuyển động', 'Reduce motion')}
              <input type="checkbox" checked={reduceEffects} onChange={(event) => onChangeEffects(event.target.checked)} className="h-4 w-4 accent-maisonan-gold" />
            </label>
            <div className="mt-3 border-t border-maisonan-line pt-2">
              <div className="text-xs font-semibold text-slate-600"><LocaleText vi={"Trợ giúp"} en={"Help"} /></div>
              <button type="button" onClick={() => { setPopover(null); onShowTour(); }}
                className="mt-1 rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-[#805d15] hover:bg-maisonan-canvas">{t('Xem lại hướng dẫn', 'Replay the tour')}</button>
              <button type="button" onClick={() => { setPopover(null); replayManagementIntro(); }}
                className="block rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-[#805d15] hover:bg-maisonan-canvas">{replayIntroLabel(language)}</button>
            </div>
          </section>}
        </div>
      </div>
    </div>
  </header>;
}

