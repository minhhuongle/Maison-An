import { LocaleText, useLocale } from '../../config/language';
import { useEffect, useState } from 'react';
import { GuestsWorkspace } from '../../types/business';
import { buttonClass, Form, Input, num, optionsOf, Panel, propertyName, secondaryClass, Select, str, Table, Tabs, useBusinessFormat } from './BusinessControls';
import { loyaltyLabel } from '../../data/loyaltyLabels';
import { productLabel } from './ExperiencesView';
import type { ViewProps } from './BusinessWorkspace';

function slaLabel(dueAt: string, now: number, resolvedAt: string | undefined, { t, locale }: ReturnType<typeof useLocale>) {
  const remaining = Date.parse(dueAt) - (resolvedAt ? Date.parse(resolvedAt) : now);
  const minutes = Math.ceil(Math.abs(remaining) / 60000);
  const unit = (amount: number, name: 'hour' | 'minute') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'short' }).format(amount);
  const duration = minutes >= 60 ? unit(Math.floor(minutes / 60), 'hour') + ' ' + unit(minutes % 60, 'minute') : unit(minutes, 'minute');
  if (resolvedAt && remaining >= 0) return t('Xử lý đúng hạn', 'Resolved on time');
  const status = resolvedAt ? t('Trễ', 'Late') : remaining <= 0 ? t('Quá hạn', 'Overdue') : t('Còn', 'Remaining');
  return status + ' · ' + duration;
}

export function GuestsView({ data, properties, canWrite, busy, act }: ViewProps<GuestsWorkspace>) {
  const locale = useLocale();
  const { labelOf, when, money } = useBusinessFormat();
  const [tab, setTab] = useState<'profiles' | 'experience'>('profiles');
  const [query, setQuery] = useState('');
  const [guestId, setGuestId] = useState('');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (tab !== 'experience') return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [tab]);

  const search = query.trim().toLocaleLowerCase('vi-VN');
  const guests = data.guests.filter((guest) => [guest.name, guest.email, guest.phone].some((value) => value?.toLocaleLowerCase('vi-VN').includes(search)));
  const guest = guests.find(({ id }) => id === guestId) ?? guests[0];
  const inHouse = data.stays.filter(({ status }) => status === 'CHECKED_IN');
  const surveyed = new Set(data.surveys.map(({ stayId }) => stayId));
  const departed = data.stays.filter((stay) => stay.status === 'CHECKED_OUT' && !surveyed.has(stay.id));
  const stayOptions = (stays: GuestsWorkspace['stays']) => stays.map((stay) => ({
    id: stay.id, name: `${stay.guestName} · ${propertyName(properties, stay.propertyId)} · ${stay.roomNumber}`,
  }));
  return <>
    <Tabs value={tab} onChange={setTab} items={[['profiles', 'Unified Guest Profile'], ['experience', 'Guest Ticketing & Surveys']]} />
    {tab === 'profiles' ? <>
      <Panel title="Hồ sơ khách">
        <label className="grid max-w-sm gap-1 text-xs font-medium text-slate-600"><LocaleText vi={"Tìm khách"} en={"Find guests"} />
          <input className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale.t('Tên, email hoặc số điện thoại', 'Name, email or phone')} />
        </label>
        {guest ? <div className="mt-3 grid gap-3">
          <Select name="guestId" label="Khách" value={guest.id} onChange={setGuestId} options={guests.map(({ id, name, tier }) => ({ id, name: `${name} · ${loyaltyLabel(tier, locale.t)}` }))} />
          <div className="flex flex-wrap gap-4 text-sm text-slate-600"><strong className="text-[#8b630d]">{loyaltyLabel(guest.tier, locale.t)}</strong><span>{locale.t('Tổng chi tiêu', 'Total spend')} · {money(guest.totalSpent)}</span><span>{guest.nights} {locale.t('đêm đã lưu trú', 'completed nights')}</span>{guest.email && <span>{guest.email}</span>}{guest.phone && <span>{guest.phone}</span>}</div>
        </div> : <p className="mt-3 text-sm text-slate-500"><LocaleText vi={"Không tìm thấy hồ sơ khách."} en={"No matching guest profile."} /></p>}
      </Panel>
      {guest && <>
        <Panel title="Lịch sử lưu trú">
          <Table columns={['Cơ sở', 'Phòng', 'Nhận phòng', 'Trả phòng', 'Trạng thái']} rows={guest.stays.map((stay) => ({ id: stay.id, cells: [propertyName(properties, stay.propertyId), stay.roomNumber, when(stay.checkedInAt), when(stay.checkedOutAt), labelOf(stay.status)] }))} />
        </Panel>
        <Panel title={locale.t('Nhật ký trà chiều & hồ bơi', 'Afternoon tea & pool history')}>
          <Table columns={['Cơ sở', locale.t('Gói trải nghiệm', 'Experience package'), 'Thời điểm', 'Trạng thái', locale.t('Chi phí', 'Charge')]}
            rows={guest.experiences.map((row) => ({ id: row.id, cells: [propertyName(properties, row.propertyId), productLabel(row.product, locale.t),
              when(row.start), labelOf(row.status), money(row.amount, row.currency)] }))} />
        </Panel>
        <Panel title={locale.t('Nhật ký phản hồi', 'Feedback history')}>
          <Table columns={['Cơ sở', locale.t('Kênh phản hồi', 'Feedback source'), locale.t('Điểm', 'Score'), 'Nội dung', 'Thời điểm']}
            rows={guest.feedback.map((row) => ({ id: row.id, cells: [propertyName(properties, row.propertyId),
              ({ INTERNAL: locale.t('Nội bộ', 'Internal'), GOOGLE: 'Google Maps', BOOKING: 'Booking.com', AGODA: 'Agoda' })[row.source],
              row.rating.toLocaleString(locale.locale) + ' / 5', row.comment || '—', when(row.createdAt)] }))} />
        </Panel>
        {canWrite && <details className="maisonan-surface p-4">
          <summary className="cursor-pointer font-semibold text-maisonan-navy">{locale.t('Thông tin xuất hóa đơn', 'Invoice profile')}</summary>
          <div className="mt-3"><Form key={'billing-buyer-' + guest.id} busy={busy} label={locale.t('Lưu hồ sơ người mua', 'Save invoice profile')}
            onSubmit={(form) => void act('billing-buyer', { guestId: guest.id, name: str(form, 'billingName'), taxId: str(form, 'billingTaxId'),
              address: str(form, 'billingAddress'), email: str(form, 'billingEmail') })}>
            <Input name="billingName" label={locale.t('Họ tên / Tên công ty', 'Full name / company name')} defaultValue={guest.billingBuyer?.name ?? guest.name} required={false} maxLength={180} />
            <Input name="billingTaxId" label={locale.t('Mã số thuế', 'Tax ID')} defaultValue={guest.billingBuyer?.taxId} required={false} maxLength={40} />
            <Input name="billingAddress" label={locale.t('Địa chỉ', 'Address')} defaultValue={guest.billingBuyer?.address} required={false} maxLength={300} />
            <Input name="billingEmail" label={locale.t('Email nhận hóa đơn', 'Invoice email')} defaultValue={guest.billingBuyer?.email ?? guest.email} type="email" required={false} />
          </Form></div>
        </details>}
        <Panel title="Sở thích & Loyalty">
          {canWrite ? <Form key={guest.id} busy={busy} label="Lưu hồ sơ" onSubmit={(form) => void act('profile', {
            guestId: guest.id, room: str(form, 'room'), dietary: str(form, 'dietary'), notes: str(form, 'notes'),
          })}>
            <Input name="room" label="Sở thích phòng" defaultValue={guest.preferences.room} required={false} maxLength={500} />
            <Input name="dietary" label="Yêu cầu ăn uống" defaultValue={guest.preferences.dietary} required={false} maxLength={500} />
            <Input name="notes" label="Ghi chú" defaultValue={guest.preferences.notes} required={false} maxLength={500} />
          </Form> : <dl className="grid gap-2 text-sm">
            <div><dt className="font-semibold"><LocaleText vi={"Sở thích phòng"} en={"Room preferences"} /></dt><dd>{guest.preferences.room || '—'}</dd></div>
            <div><dt className="font-semibold"><LocaleText vi={"Yêu cầu ăn uống"} en={"Dietary requirements"} /></dt><dd>{guest.preferences.dietary || '—'}</dd></div>
            <div><dt className="font-semibold"><LocaleText vi={"Ghi chú"} en={"Notes"} /></dt><dd>{guest.preferences.notes || '—'}</dd></div>
          </dl>}
        </Panel>
      </>}
    </> : <>
      <div className="grid grid-cols-2 gap-3">
        <Panel title="NPS"><div className="text-2xl font-bold">{data.nps ?? '—'}</div></Panel>
        <Panel title="CSAT (điểm 4–5)"><div className="text-2xl font-bold">{data.csat === null ? '—' : `${data.csat}%`}</div></Panel>
      </div>
      {canWrite && inHouse.length > 0 && <Panel title="Ghi yêu cầu hoặc khiếu nại">
        <Form busy={busy} label="Tạo phiếu" onSubmit={(form) => void act('ticket', {
          stayId: str(form, 'stayId'), kind: str(form, 'kind'), subject: str(form, 'subject'),
          details: str(form, 'details'), assignedTo: str(form, 'assignedTo'), slaMinutes: num(form, 'slaMinutes'),
        })}>
          <Select name="stayId" label="Khách đang lưu trú" options={stayOptions(inHouse)} />
          <Select name="kind" label="Loại phiếu" options={optionsOf(['REQUEST', 'COMPLAINT'])} />
          <Input name="subject" label="Tiêu đề" />
          <Input name="details" label="Nội dung" required={false} maxLength={500} />
          <Input name="assignedTo" label="Người phụ trách" maxLength={120} required={false} />
          <Input name="slaMinutes" label="SLA xử lý (phút)" type="number" defaultValue={60} min={1} max={10080} />
        </Form>
      </Panel>}
      <Panel title="Yêu cầu & Khiếu nại">
        <Table columns={['Phiếu', 'Khách', 'Người phụ trách', 'Trạng thái', 'SLA', 'Thao tác']} rows={data.tickets.map((ticket) => ({
          id: ticket.id, alert: Date.parse(ticket.resolvedAt ?? new Date(now).toISOString()) > Date.parse(ticket.dueAt), cells: [
            <div><strong>{ticket.subject}</strong><p className="text-xs">{labelOf(ticket.kind)}{ticket.details && ` · ${ticket.details}`}</p></div>,
            <div>{ticket.guestName}<p className="text-xs">{propertyName(properties, ticket.propertyId)}</p></div>,
            ticket.assignedTo || '—', labelOf(ticket.status), <div>{slaLabel(ticket.dueAt, now, ticket.resolvedAt, locale)}<p className="text-xs">{when(ticket.dueAt)}</p></div>,
            canWrite && ticket.status !== 'RESOLVED' ? <div className="flex flex-wrap gap-1">
              {ticket.status === 'OPEN' && <button className={secondaryClass} disabled={busy} onClick={() => void act('ticket-status', { ticketId: ticket.id, status: 'IN_PROGRESS' })}><LocaleText vi={"Tiếp nhận"} en={"Start work"} /></button>}
              <button className={buttonClass} disabled={busy} onClick={() => void act('ticket-status', { ticketId: ticket.id, status: 'RESOLVED' })}><LocaleText vi={"Hoàn tất"} en={"Complete"} /></button>
            </div> : '—',
          ],
        }))} />
      </Panel>
      {canWrite && <Panel title="Khảo sát sau trả phòng">
        {departed.length ? <Form busy={busy} label="Ghi khảo sát" onSubmit={(form) => void act('survey', {
          stayId: str(form, 'stayId'), nps: num(form, 'nps'), csat: num(form, 'csat'), feedback: str(form, 'feedback'),
        })}>
          <Select name="stayId" label="Khách đã trả phòng" options={stayOptions(departed)} />
          <Input name="nps" label="Điểm giới thiệu (0–10)" type="number" min={0} max={10} />
          <Input name="csat" label="Điểm hài lòng (1–5)" type="number" min={1} max={5} />
          <Input name="feedback" label="Phản hồi" required={false} maxLength={500} />
        </Form> : <p className="text-sm text-slate-500"><LocaleText vi={"Chưa có lượt trả phòng cần ghi khảo sát."} en={"No checked-out stays are awaiting a survey."} /></p>}
      </Panel>}
      <Panel title={`Phản hồi khảo sát (${data.surveys.length})`}>
        <Table columns={['Khách', 'Cơ sở', 'Điểm giới thiệu', 'Điểm hài lòng', 'Phản hồi', 'Thời gian']} rows={data.surveys.map((survey) => ({
          id: survey.stayId, cells: [survey.guestName, propertyName(properties, survey.propertyId), survey.nps, survey.csat, survey.feedback || '—', when(survey.submittedAt)],
        }))} />
      </Panel>
    </>}
  </>;
}

