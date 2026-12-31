import { useEffect, useState } from 'react';
import { BellRing, Download, Smartphone } from 'lucide-react';
import { useLocale } from '../../config/language';
import type { ServiceAction, ServiceZone, TouchpointWorkspace } from '../../types/experienceOps';
import type { ViewProps } from './BusinessWorkspace';
import { Panel, Select, Tabs, secondaryClass, useBusinessFormat } from './BusinessControls';

type Translate = ReturnType<typeof useLocale>['t'];
const zones = {
  ROOM: ['Phòng ngủ', 'Guest rooms'],
  TEA: ['Trà chiều', 'Afternoon Tea'],
  POOL: ['Hồ bơi & Cabana', 'Pool & Cabanas'],
} satisfies Record<ServiceZone, [string, string]>;
const actions = {
  TOWELS: ['Thêm khăn tắm', 'Extra towels'],
  DRINKS: ['Gọi đồ uống', 'Order drinks'],
  TEA_REFILL: ['Bổ sung trà hoặc bánh', 'Refill tea or pastries'],
  CLEAR_TABLE: ['Dọn bàn', 'Clear the table'],
  ASSIST: ['Gọi nhân viên hỗ trợ', 'Call an attendant'],
  PAYMENT: ['Yêu cầu thanh toán', 'Request the bill'],
} satisfies Record<ServiceAction, [string, string]>;

export const serviceActionLabel = (action: ServiceAction, t: Translate) => t(...actions[action]);
export function serviceLocationLabel(zone: ServiceZone, label: string, t: Translate) {
  if (zone === 'ROOM') return t('Phòng', 'Room') + ' ' + label;
  const [area, number] = label.split('-');
  const prefix = zone === 'POOL' ? 'Cabana' : area === 'LOUNGE' ? 'Lounge' : area === 'GARDEN' ? t('Khu vườn', 'Garden') : t('Sân thượng', 'Rooftop');
  return prefix + ' #' + (number ?? label).padStart(2, '0');
}

function slaLabel(dueAt: string, now: number) {
  const remaining = Math.ceil((Date.parse(dueAt) - now) / 1000);
  const seconds = Math.abs(remaining);
  return { late: remaining <= 0, time: String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0') };
}

export function TouchpointsView({ data, busy, canWrite, act }: ViewProps<TouchpointWorkspace>) {
  const { t } = useLocale();
  const { when } = useBusinessFormat();
  const [property, setProperty] = useState('');
  const [zone, setZone] = useState<ServiceZone>('ROOM');
  const [selection, setSelection] = useState('');
  const [now, setNow] = useState(Date.now);
  const [qr, setQr] = useState<{ url: string; png: string }>();
  const [qrError, setQrError] = useState(false);
  const propertyId = data.properties.some((row) => row.id === property) ? property : data.properties[0]?.id ?? '';
  const propertyLocations = data.locations.filter((row) => row.propertyId === propertyId);
  const enabledZones = (Object.keys(zones) as ServiceZone[]).filter((item) => propertyLocations.some((row) => row.zone === item));
  const currentZone = enabledZones.includes(zone) ? zone : enabledZones[0];
  const locations = propertyLocations.filter((row) => row.zone === currentZone);
  const point = locations.find((row) => row.id === selection) ?? locations[0];
  const link = point ? (data.origin || window.location.origin) + '/guest/service?' + new URLSearchParams({ token: point.token }) : '';
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  useEffect(() => {
    let active = true;
    setQrError(false);
    if (link) void import('qrcode').then(({ default: qrCode }) => qrCode.toDataURL(link, { width: 360, margin: 4, errorCorrectionLevel: 'M' }))
      .then((png) => { if (active) setQr({ url: link, png }); }).catch(() => { if (active) setQrError(true); });
    return () => { active = false; };
  }, [link]);
  const rows = data.requests.filter((row) => row.propertyId === propertyId && row.zone === currentZone);
  return <>
    <Panel title={t('Mã QR theo vị trí', 'Location QR codes')}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <Select name="qrProperty" label={t('Cơ sở', 'Property')} value={propertyId} onChange={(value) => { setProperty(value); setSelection(''); }}
            options={data.properties} />
          <Tabs value={currentZone} onChange={(value) => { setZone(value); setSelection(''); }}
            items={enabledZones.map((item) => [item, t(...zones[item])])} />
          {point && <Select name="qrLocation" label={t('Vị trí phục vụ', 'Service location')} value={point.id} onChange={setSelection}
            options={locations.map((row) => ({ id: row.id, name: serviceLocationLabel(row.zone, row.label, t) }))} />}
          {point && <div className="flex flex-wrap gap-2">
            <a href={'/guest/service?' + new URLSearchParams({ token: point.token, preview: '1' })} target="_blank" rel="noreferrer"
              className={secondaryClass + ' inline-flex items-center gap-2'}><Smartphone size={16} />{t('Xem thử trên điện thoại', 'Preview on mobile')}</a>
            {qr?.url === link && <a href={qr.png} download={'Maison An-' + point.zone + '-' + point.label + '.png'}
              className={secondaryClass + ' inline-flex items-center gap-2'}><Download size={16} />{t('Tải mã QR', 'Download QR code')}</a>}
          </div>}
          {qrError && <p role="alert" className="text-rose-800">{t('Chưa tạo được mã QR.', 'Could not generate the QR code.')}</p>}
        </div>
        {point && qr?.url === link && <figure className="flex flex-col items-center self-start rounded-xl border border-maisonan-line bg-white p-3">
          <img src={qr.png} alt={t('Mã QR phục vụ', 'Service QR code')} width={200} height={200} />
          <figcaption className="text-sm font-semibold">{serviceLocationLabel(point.zone, point.label, t)}</figcaption>
        </figure>}
      </div>
    </Panel>
    <Panel title={t('Điều phối phục vụ trực tiếp', 'Live service dispatch')}>
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => {
          const sla = slaLabel(row.dueAt, row.status === 'DONE' && row.updatedAt ? Date.parse(row.updatedAt) : now);
          return <article key={row.id} className={'rounded-lg border p-3 text-sm ' + (sla.late && row.status !== 'DONE' ? 'border-rose-300 bg-rose-50' : 'border-maisonan-line bg-white')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="flex items-center gap-2"><BellRing size={17} />{serviceActionLabel(row.action, t)}</strong>
              <span className={'font-semibold tabular-nums ' + (sla.late ? 'text-rose-800' : 'text-emerald-800')}>
                {row.status === 'DONE' ? t('Đã hoàn tất', 'Completed') : sla.late ? t('Quá SLA', 'SLA overdue') + ' ' + sla.time : 'SLA ' + sla.time}
              </span>
            </div>
            <p className="mt-1">{serviceLocationLabel(row.zone, row.label, t)} · {t('Hạn xử lý', 'Due')} {when(row.dueAt)}</p>
            {row.handledBy && <p className="mt-1 text-slate-600">{row.handledBy}</p>}
            {canWrite && row.status !== 'DONE' && <button type="button" disabled={busy} className={secondaryClass + ' mt-2'}
              onClick={() => void act('update', { id: row.id, action: row.status === 'OPEN' ? 'ACK' : 'DONE' })}>
              {row.status === 'OPEN' ? t('Tiếp nhận', 'Accept') : t('Hoàn tất', 'Complete')}
            </button>}
          </article>;
        })}
      </div>
      {!rows.length && <p className="text-sm text-slate-600">{t('Khu vực này chưa có yêu cầu.', 'No requests in this area.')}</p>}
    </Panel>
  </>;
}

