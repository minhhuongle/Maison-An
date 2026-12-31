import { useCallback, useEffect, useState } from 'react';
import { CloudRain, Utensils } from 'lucide-react';
import { useLocale } from '../../config/language';
import { maisonanApi } from '../../services/api';
import type { DailyExperienceOps, DayPassPolicy } from '../../types/experienceOps';
import type { Booking, ExperienceProduct, ExperiencesWorkspace } from '../../types/experiences';
import type { ScopeParams } from '../../types/maisonan';
import { Form, Panel, Select, secondaryClass, str, useBusinessFormat } from './BusinessControls';
import { productLabel } from './ExperiencesView';
import type { ViewProps } from './BusinessWorkspace';

export function DayPassNotice({ policy }: { policy: DayPassPolicy }) {
  const { t, locale } = useLocale();
  return <p className={'rounded-lg border p-2 text-xs ' + (policy.blocked ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-maisonan-line bg-maisonan-canvas text-slate-700')}>
    {policy.percent !== null && <><strong>{t('Công suất phòng', 'Room occupancy')} {policy.percent.toLocaleString(locale)}%</strong> · </>}
    {policy.blocked ? t('Đang tạm ngừng bán vé ngày cho khách vãng lai. Quyền vào hồ bơi đã bao gồm vẫn được áp dụng.',
      'Day-pass sales to outside guests are paused. Included pool access remains available.')
      : t('Vé ngày đang mở bán.', 'Day passes are on sale.')}
  </p>;
}

export function ExperienceOpsCards({ propertyId, day, mode, scope, bookings, packages, canWrite, busy, act, onChange }: {
  propertyId: string; day: string; mode: 'TEA' | 'POOL'; scope: ScopeParams; bookings: Booking[]; packages: ExperienceProduct[];
  canWrite: boolean; busy: boolean; act: ViewProps<ExperiencesWorkspace>['act']; onChange: () => void;
}) {
  const { t, locale, label } = useLocale();
  const { money, when } = useBusinessFormat();
  const [ops, setOps] = useState<DailyExperienceOps>();
  const [error, setError] = useState(false);
  const [stamp, setStamp] = useState(0);
  const load = useCallback(() => {
    setStamp((value) => value + 1);
    onChange();
  }, [onChange]);
  useEffect(() => {
    let active = true;
    const read = () => void maisonanApi.dailyExperienceOps(scope, propertyId, day).then((result) => {
      if (active) { setOps(result); setError(false); }
    }).catch(() => { if (active) setError(true); });
    read();
    const timer = window.setInterval(read, 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [scope, propertyId, day, stamp]);
  if (error && !ops) return <p role="alert" className="text-sm text-rose-800">{t('Chưa tải được dữ liệu vận hành.', 'Could not load operating data.')}</p>;
  if (mode === 'TEA') {
    return <details className="maisonan-surface p-4">
      <summary className="cursor-pointer font-semibold text-maisonan-navy">
        <Utensils size={17} className="mr-2 inline text-maisonan-gold" />{t('Dự báo chuẩn bị Bếp ngày mai', 'Tomorrow’s pastry prep forecast')}
      </summary>
      {ops && <div className="mt-4 space-y-3 text-sm">
        <p>{new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'Asia/Bangkok' }).format(new Date(ops.prep.day + 'T12:00:00+07:00'))}
          {' · '}{ops.prep.bookings.toLocaleString(locale)} {t('lượt đặt', 'bookings')}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {ops.prep.totals.map((item) => <div key={item.product} className="rounded-lg border border-maisonan-line bg-white p-3">
            <strong className="block text-xl text-maisonan-navy">{item.people.toLocaleString(locale)}</strong>{productLabel(item.product, t)}
          </div>)}
        </div>
        <h3 className="font-semibold">{t('Dị ứng và yêu cầu ăn chay', 'Allergies and vegetarian requests')}</h3>
        {ops.prep.notes.length ? <ul className="grid gap-2 lg:grid-cols-2">
          {ops.prep.notes.map((note) => <li key={note.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs">{[when(note.start), note.resourceId, note.guestName, productLabel(note.product, t)].filter(Boolean).join(' · ')}</p>
            {note.details.map((detail) => <p key={detail} className="mt-1 font-semibold text-amber-950">{detail}</p>)}
          </li>)}
        </ul> : <p className="text-slate-600">{t('Chưa có yêu cầu ăn uống được ghi nhận.', 'No dietary requests have been recorded.')}</p>}
      </div>}
    </details>;
  }
  return <>
    <Panel title={t('Dự báo thời tiết cơ sở', 'Property weather forecast')}>
      {ops && <div className="space-y-3">
        <DayPassNotice policy={ops.dayPassPolicy} />
        {ops.weather.status === 'READY' ? <>
          <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {ops.weather.hours.filter((hour) => {
              const time = new Date(Date.parse(hour.at) + 7 * 3600000).getUTCHours();
              return time >= 8 && time < 20;
            }).map((hour) => <div key={hour.at} className={'rounded-lg border p-2 text-xs ' + (hour.adverse ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-maisonan-line bg-white')}>
              <p className="font-semibold">{new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date(hour.at))}</p>
              <p className="mt-1 flex items-center gap-1"><CloudRain size={15} />{hour.rain.toLocaleString(locale)}% · {hour.temperature.toLocaleString(locale)} °C</p>
              {hour.adverse && <p className="mt-1 font-medium">{t('Thời tiết bất lợi', 'Adverse weather')}</p>}
            </div>)}
          </div>
          <p className="text-xs text-slate-600"><a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">Open-Meteo</a>
            {ops.weather.updatedAt && ' · ' + t('Cập nhật', 'Updated') + ' ' + when(ops.weather.updatedAt)}</p>
        </> : <p className="text-sm text-slate-600">{ops.weather.status === 'UNCONFIGURED'
          ? t('Cơ sở chưa kết nối nguồn dự báo thời tiết.', 'The weather feed is not configured.')
          : t('Chưa có dự báo cập nhật cho ngày này.', 'An up-to-date forecast is unavailable for this date.')}</p>}
      </div>}
    </Panel>
    {Boolean(ops?.proposals.length) && <Panel title={t('Đề xuất chuyển Cabana vào Lounge', 'Cabana to indoor Lounge offers')}>
      <div className="grid gap-3 lg:grid-cols-2">
        {ops?.proposals.map((row) => {
          const booking = bookings.find((item) => item.id === row.cabanaId);
          return <article key={row.id} className="space-y-2 rounded-lg border border-maisonan-line bg-white p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><strong>{booking?.guestName ?? t('Khách Cabana', 'Cabana guest')}</strong>
              <span>{row.status === 'EXPIRED' ? t('Đã hết hiệu lực', 'Expired') : row.status === 'BOOKED' ? t('Đã đặt bàn', 'Table booked') : label(row.status)}</span></div>
            <p>{booking?.resourceId} {booking && when(booking.start)} → {row.tableId} · {when(row.start)}</p>
            <p>{t('Ưu đãi giữ bàn trong nhà tối đa 45 phút. Áp dụng giá của set trà đã chọn.', 'Complimentary indoor table hold for up to 45 minutes. The selected tea package is charged at its listed price.')}</p>
            {row.expiresAt && row.status === 'APPROVED' && <p>{t('Giữ bàn đến', 'Table held until')} {when(row.expiresAt)}</p>}
            {row.reviewedBy && <p className="text-xs text-slate-600">{t('Người duyệt', 'Reviewer')} · {row.reviewedBy}</p>}
            {row.status === 'PENDING' && ops.canApprove && <div className="flex gap-2">
              <button className={secondaryClass} type="button" disabled={busy} onClick={() => void act('lounge-decision', { id: row.id, decision: 'APPROVE', tableId: row.tableId, start: row.start }, load)}>{t('Duyệt giữ bàn', 'Approve table hold')}</button>
              <button className={secondaryClass} type="button" disabled={busy} onClick={() => void act('lounge-decision', { id: row.id, decision: 'REJECT' }, load)}>{t('Từ chối', 'Reject')}</button>
            </div>}
            {row.status === 'APPROVED' && canWrite && (row.expiresAt ?? '') > new Date().toISOString() && <Form busy={busy}
              label={t('Đặt bàn theo xác nhận của khách', 'Book table with guest consent')} onSubmit={(form) =>
                void act('lounge-book', { id: row.id, product: str(form, 'product'), guestAccepted: form.has('guestAccepted') }, load)}>
              <Select name="product" label={t('Gói trải nghiệm', 'Experience package')} options={packages.filter((product) => product.type === 'TEA')
                .map((product) => ({ id: product.id, name: productLabel(product.id, t) + ' · ' + money(product.price * (booking?.people ?? 1)) }))} />
              <label className="flex items-start gap-2 text-xs"><input type="checkbox" name="guestAccepted" required />
                {t('Khách đồng ý đặt và thanh toán set trà. Xử lý lượt Cabana gốc theo chính sách hủy của cơ sở.', 'The guest accepts the tea booking and payment. Handle the original cabana under the property’s cancellation policy.')}</label>
            </Form>}
          </article>;
        })}
      </div>
    </Panel>}
  </>;
}

