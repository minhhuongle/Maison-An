import { useLocale } from '../../config/language';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Boxes, Coffee, MessageCircle, ConciergeBell, GitBranch, Loader2, Receipt, RefreshCw, Users } from 'lucide-react';
import { maisonanApi } from '../../services/api';
import { BusinessPage, PropertyOption, Workspaces } from '../../types/business';
import { ContextBootstrap, ScopeParams } from '../../types/maisonan';
import { Action, secondaryClass } from './BusinessControls';
import { TouchpointsView } from './TouchpointsView';
import { ExperiencesView } from './ExperiencesView';
import { PulseView } from './PulseView';
import { GuestsView } from './GuestsView';
import { ServicesView } from './ServicesView';
import { BillingView } from './BillingView';
import { InventoryView } from './InventoryView';
import { ChannelsView } from './ChannelsView';

const pages = {
  touchpoints: { icon: ConciergeBell, title: ['Điểm chạm QR Dịch vụ', 'QR Service Touchpoints'] as const },
  experiences: { icon: Coffee, title: ['Dịch vụ & Tiện ích', 'Experiences & Amenities'] as const },
  pulse: { icon: MessageCircle, title: ['Phản hồi & SEO Google', 'Feedback & Google SEO'] as const },
  guests: { icon: Users, title: ['Khách hàng & Loyalty', 'Guests & Loyalty'] as const },
  services: { icon: ConciergeBell, title: ['Dịch vụ & Sự kiện MICE', 'Services & MICE'] as const },
  billing: { icon: Receipt, title: ['Hóa đơn & Thanh toán', 'Billing & Payments'] as const },
  inventory: { icon: Boxes, title: ['Quản lý Kho', 'Inventory'] as const },
  channels: { icon: GitBranch, title: ['Kết nối Kênh bán (OTA)', 'Channel & Integration Hub'] as const },
};

export interface ViewProps<T> {
  data: T;
  scope: ScopeParams;
  properties: PropertyOption[];
  canWrite: boolean;
  busy: boolean;
  act: Action;
}

export function BusinessWorkspace({ page, scope, context, canWrite }: {
  page: BusinessPage; scope: ScopeParams; context: ContextBootstrap; canWrite: boolean;
}) {
  const { t } = useLocale();
  const [workspace, setWorkspace] = useState<Workspaces[BusinessPage]>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const generation = useRef(0);

  const load = useCallback(async () => {
    const current = ++generation.current;
    try {
      const result = await maisonanApi.getBusiness(scope, page);
      if (generation.current === current) {
        setWorkspace(result);
      }
    } catch (err) {
      if (generation.current === current) setError((err as Error).message);
    }
  }, [page, scope]);

  useEffect(() => {
    void load();
    const timer = ['channels', 'experiences', 'pulse', 'touchpoints'].includes(page) ? window.setInterval(() => { if (!pending.current) void load(); }, 5000) : undefined;
    const events = page === 'touchpoints' || page === 'pulse' ? maisonanApi.serviceEvents(scope) : undefined;
    if (events) events.onmessage = () => { if (!pending.current) void load(); };
    return () => {
      generation.current++;
      window.clearInterval(timer);
      events?.close();
    };
  }, [load, page, scope]);

  const act: Action = async (action, payload, onResult) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await maisonanApi.businessAction(scope, page, action, payload);
      onResult?.(result);
      setNotice(action === 'sync' ? 'sync' : 'done');
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const { title, icon: Icon } = pages[page];
  const properties = context.hierarchy.properties;
  const props = { scope, properties, canWrite, busy, act };

  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
      <h1 className="flex items-center gap-3 text-xl font-bold text-[#14213D]"><Icon className="h-6 w-6 text-[#B8860B]" />{t(title[0], title[1])}</h1>
      <button className={secondaryClass + ' inline-flex items-center gap-2'} disabled={busy} onClick={() => { setError(''); void load(); }}><RefreshCw size={15} /> {t('Làm mới', 'Refresh')}</button>
    </header>
    {error && <div role="alert" className="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle size={16} />{error}</div>}
    {notice && <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice === 'sync' ? t('Đã cập nhật nhật ký kết nối.', 'Connection history updated.') : t('Đã hoàn tất thao tác.', 'Action completed.')}</div>}
    {!workspace && !error && <Loader2 aria-label="Đang tải" className="animate-spin text-[#B8860B]" />}
    {workspace && page === 'touchpoints' && <TouchpointsView {...props} data={workspace as Workspaces['touchpoints']} />}
    {workspace && page === 'experiences' && <ExperiencesView {...props} data={workspace as Workspaces['experiences']} />}
    {workspace && page === 'pulse' && <PulseView {...props} data={workspace as Workspaces['pulse']} />}
    {workspace && page === 'guests' && <GuestsView {...props} data={workspace as Workspaces['guests']} />}
    {workspace && page === 'services' && <ServicesView {...props} data={workspace as Workspaces['services']} />}
    {workspace && page === 'billing' && <BillingView {...props} data={workspace as Workspaces['billing']} refresh={() => void load()} />}
    {workspace && page === 'inventory' && <InventoryView {...props} data={workspace as Workspaces['inventory']} />}
    {workspace && page === 'channels' && <ChannelsView {...props} data={workspace as Workspaces['channels']} />}
  </div>;
}

