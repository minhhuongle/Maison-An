import { useEffect, useState } from 'react';
import { BellRing, CheckCircle2 } from 'lucide-react';
import { useLocale } from '../../config/language';
import { guestApi } from '../../services/guestApi';
import type { PublicTouchpoint, ServiceAction } from '../../types/experienceOps';
import { Panel } from '../business/BusinessControls';
import { serviceActionLabel, serviceLocationLabel } from '../business/TouchpointsView';

export function GuestTouchpoint({ preview, token }: { preview: boolean; token: string }) {
  const { t } = useLocale();
  const [point, setPoint] = useState<PublicTouchpoint>();
  const [notFound, setNotFound] = useState(false);
  const [sending, setSending] = useState<ServiceAction>();
  const [receipt, setReceipt] = useState<{ action: ServiceAction; reference: string }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void guestApi.touchpoint(token).then((result) => { if (active) setPoint(result); })
      .catch(() => { if (active) setNotFound(true); });
    return () => { active = false; };
  }, [token]);
  const send = async (action: ServiceAction) => {
    setSending(action);
    setFailed(false);
    setReceipt(undefined);
    try {
      const result = preview ? { reference: '' } : await guestApi.requestTouchpoint(token, action);
      setReceipt({ action, reference: result.reference });
    } catch { setFailed(true); }
    finally { setSending(undefined); }
  };
  if (!point) return <p role={notFound ? 'alert' : 'status'} className="rounded-xl bg-white p-4 text-sm">
    {notFound ? t('Điểm phục vụ không còn khả dụng. Vui lòng liên hệ đội ngũ tại cơ sở.', 'This service point is unavailable. Please contact the property team.')
      : t('Đang mở menu phục vụ…', 'Opening the service menu…')}
  </p>;
  return <div className="mx-auto max-w-sm space-y-4">
    {preview && <p className="rounded-lg bg-amber-50 p-3 text-sm">{t('Bản xem thử trên điện thoại', 'Mobile preview')}</p>}
    <Panel title={serviceLocationLabel(point.zone, point.label, t)}>
      <p className="mb-4 text-sm text-slate-600">{point.property}</p>
      <div className="grid gap-2">
        {point.actions.map((action) => <button key={action} type="button" disabled={Boolean(sending)}
          className="flex min-h-12 items-center gap-3 rounded-xl border border-maisonan-line bg-white p-3 text-left text-sm font-semibold text-maisonan-navy hover:border-maisonan-gold disabled:opacity-60"
          onClick={() => void send(action)}><BellRing size={17} className="text-maisonan-gold" />{serviceActionLabel(action, t)}</button>)}
      </div>
    </Panel>
    {sending && <p role="status" className="text-sm">{t('Đang gửi yêu cầu…', 'Sending your request…')}</p>}
    {receipt && <div role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
      <CheckCircle2 size={18} className="shrink-0" /><div>
        <strong>{serviceActionLabel(receipt.action, t)}</strong>
        <p>{preview ? t('Đã gửi yêu cầu trong bản xem trước.', 'Preview request sent.') : t('Đội ngũ đã nhận yêu cầu và sẽ hỗ trợ trong vòng 10 phút.', 'The team has received your request and will assist within 10 minutes.')}</p>
        {receipt.reference && <p>{t('Mã yêu cầu', 'Request reference')} {receipt.reference}</p>}
      </div>
    </div>}
    {failed && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{t('Chưa gửi được yêu cầu. Vui lòng thử lại.', 'Could not send your request. Please try again.')}</p>}
  </div>;
}

