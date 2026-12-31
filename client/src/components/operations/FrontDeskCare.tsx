import { useEffect, useState } from 'react';
import { Gift } from 'lucide-react';
import { useLocale } from '../../config/language';
import { maisonanApi } from '../../services/api';
import type { GuestCareSuggestion } from '../../types/experienceOps';
import type { ScopeParams } from '../../types/maisonan';

export function FrontDeskCare({ scope }: { scope: ScopeParams }) {
  const { t } = useLocale();
  const [rows, setRows] = useState<GuestCareSuggestion[]>([]);
  useEffect(() => {
    let active = true;
    setRows([]);
    const load = () => void maisonanApi.frontDeskCare(scope).then((result) => { if (active) setRows(result); })
      .catch(() => { if (active) setRows([]); });
    load();
    const timer = window.setInterval(load, 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [scope]);
  if (!rows.length) return null;
  return <section className="maisonan-surface space-y-3 p-4" aria-label={t('Gợi ý chăm sóc khách', 'Guest care suggestions')}>
    <h2 className="flex items-center gap-2 font-semibold text-maisonan-navy"><Gift className="text-maisonan-gold" size={17} />{t('Gợi ý chăm sóc khách', 'Guest care suggestions')}</h2>
    <div className="grid gap-3 lg:grid-cols-2">
      {rows.map((row) => <article key={row.propertyId + '/' + row.guestId + '/' + row.kind} className="rounded-lg border border-maisonan-line bg-white p-3 text-sm">
        <strong>{row.guestName}</strong><p className="text-xs text-slate-600">{row.propertyName}</p>
        {row.kind === 'ANNIVERSARY' ? <p className="mt-2">{t('Combo Kỷ niệm Riêng tư · Trang trí phòng, Trà chiều Hoàng gia và Cabana.',
          'Private Celebration Package · Room decoration, Royal Afternoon Tea and a poolside cabana.')}</p>
          : <p className="mt-2">{t('Hỏi thăm trải nghiệm Trà chiều và gợi ý đặt bàn tối hoặc dịch vụ thư giãn.', 'Ask about afternoon tea and offer dinner or an evening relaxation service.')}</p>}
      </article>)}
    </div>
  </section>;
}

