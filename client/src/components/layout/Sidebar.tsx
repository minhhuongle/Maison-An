import { identity } from '../../config/identity';
import { useEffect, useRef, useState } from 'react';
import { CircleHelp, ChevronDown, ChevronLeft, ChevronRight, Crown, LogOut, UserRound } from 'lucide-react';
import { Language, translate } from '../../config/language';
import { navigationFor } from '../../config/navigation';
import { ContextBootstrap } from '../../types/maisonan';

interface SidebarProps {
  activePage: string;
  onNavigate: (pageId: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  openAlertsCount: number;
  context: ContextBootstrap;
  onLogout: () => Promise<void>;
  language: Language;
  onShowTour: () => void;
}

export function Sidebar({ activePage, onNavigate, collapsed, onToggleCollapse, openAlertsCount, context, onLogout, language, onShowTour }: SidebarProps) {
  const { activeUser, activeRole } = context;
  const t = translate(language);
  const groups = navigationFor(activeUser.scopeLevel, activeRole.permissions, activeUser.roleCode, language);
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  const initials = activeUser.fullName.trim().split(/\s+/).slice(-2).map((word) => word[0]).join('').toUpperCase();

  useEffect(() => {
    if (!accountsOpen) return;
    const outside = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountsOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountsOpen(false);
        accountButton.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [accountsOpen]);

  return (
    <aside className={`maisonan-sidebar flex h-full min-h-0 flex-col border-r border-[#25304a] bg-[#111B33] text-[#E6C27A] ${collapsed ? 'w-16' : 'maisonan-sidebar-expanded w-[258px]'}`}>
      <header className={`flex shrink-0 items-center border-b border-white/10 ${collapsed ? 'flex-col gap-1.5 px-2 py-2.5' : 'h-[66px] justify-between gap-1 px-4'}`}>
        <button type="button" onClick={() => onNavigate('dashboard')} className="flex min-w-0 items-center gap-2.5 text-left" aria-label={t('Aurelia Grand Saigon · Bảng điều hành', 'Aurelia Grand Saigon · Executive Dashboard')}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#E6C27A]/45 bg-[#E6C27A]/10"><Crown size={19} /></span>
          {!collapsed && <span className="block text-sm font-extrabold leading-tight tracking-[0.04em]">{identity.product}</span>}
        </button>
        <button type="button" onClick={onToggleCollapse} aria-label={collapsed ? t('Mở rộng điều hướng', 'Open navigation') : t('Thu gọn điều hướng', 'Collapse navigation')}
          className="rounded-lg p-1.5 transition-colors hover:bg-white/10">
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </header>
      <nav aria-label={t('Điều hướng chính', 'Main navigation')} className={`min-h-0 flex-1 overflow-y-auto px-2 py-3 ${collapsed ? 'space-y-3' : 'space-y-4'}`}>
        {groups.map((group) => <div key={group.id}>
          {!collapsed && <div className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#E6C27A]/75">{group.label}</div>}
          <div className="space-y-0.5">
            {group.items.map(({ id, icon: Icon, label }) => {
              const current = activePage === id;
              return <button key={id} type="button" onClick={() => onNavigate(id)} title={label} aria-label={label} aria-current={current ? 'page' : undefined}
                className={`flex w-full items-center gap-2.5 rounded-lg py-2 text-left text-xs font-semibold transition-colors ${collapsed ? 'justify-center px-1.5' : 'px-2.5'} ${current ? 'maisonan-nav-active' : 'hover:bg-white/10'}`}>
                <Icon size={17} className="shrink-0" />
                {!collapsed && <span className="min-w-0 flex-1 leading-snug">{label}</span>}
                {!collapsed && id === 'dashboard' && openAlertsCount > 0 &&
                  <span className="rounded-full bg-[#111B33] px-1.5 text-[10px] leading-4 text-[#E6C27A] tabular-nums">{openAlertsCount}</span>}
              </button>;
            })}
          </div>
        </div>)}
      </nav>
      <footer className="shrink-0 border-t border-white/10">
        <div ref={accountRef} className="relative p-2">
          <button ref={accountButton} type="button" onClick={() => setAccountsOpen((open) => !open)} aria-label={t('Tài khoản', 'Account')}
            aria-expanded={accountsOpen} aria-controls="sidebar-accounts" title={`${activeUser.fullName} · ${activeUser.title}`}
            className={`flex w-full items-center gap-1.5 rounded-lg bg-white/5 p-1.5 text-left hover:bg-white/10 ${collapsed ? 'justify-center' : ''}`}>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#E6C27A] bg-[#E6C27A]/10 text-[10px] font-extrabold">{initials}</span>
            {!collapsed && <>
              <span className="min-w-0 truncate whitespace-nowrap text-[11px] font-bold text-white">{activeUser.fullName}</span>
              <span className="ml-auto min-w-0 max-w-[42%] truncate whitespace-nowrap text-[10px] font-semibold">{activeUser.title}</span>
              <ChevronDown size={12} className="shrink-0" />
            </>}
          </button>
          {accountsOpen && <section id="sidebar-accounts" aria-label={t('Menu tài khoản', 'Account menu')}
            className={`maisonan-popover absolute bottom-full z-50 max-h-[50dvh] w-[min(16rem,calc(100vw-5rem))] overflow-y-auto p-2 text-xs text-maisonan-navy ${collapsed ? 'left-2' : 'left-2 right-2 w-auto'}`}>
            <h2 className="px-2 pb-1.5 font-bold">{activeUser.fullName}</h2>
            <button type="button" onClick={() => { setAccountsOpen(false); onNavigate('profile'); }}
              className="flex w-full items-center gap-2 rounded-lg p-2 hover:bg-maisonan-canvas"><UserRound size={15} /> {t('Hồ sơ cá nhân', 'My profile')}</button>
            <button type="button" onClick={() => { setAccountsOpen(false); onShowTour(); }}
              className="flex w-full items-center gap-2 rounded-lg p-2 hover:bg-maisonan-canvas"><CircleHelp size={15} /> {t('Xem lại hướng dẫn', 'Replay the tour')}</button>
            <button type="button" disabled={signingOut} onClick={async () => {
              setSigningOut(true); setLogoutError('');
              try { await onLogout(); } catch (err) { setLogoutError((err as Error).message); }
              finally { setSigningOut(false); }
            }} className="flex w-full items-center gap-2 rounded-lg p-2 text-rose-800 hover:bg-rose-50">
              <LogOut size={15} /> {signingOut ? t('Đang đăng xuất…', 'Signing out…') : t('Đăng xuất', 'Sign out')}
            </button>
            {logoutError && <p role="alert" className="p-2 text-rose-800">{logoutError}</p>}
          </section>}
        </div>
        {!collapsed && <p className="border-t border-white/10 px-3 pb-3 pt-2 text-[10px] font-medium text-[#E6C27A]/75">{t('Phiên bản doanh nghiệp', 'Enterprise Edition')} v1.0</p>}
      </footer>
    </aside>
  );
}

