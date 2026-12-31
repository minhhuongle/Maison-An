import { useCallback, useEffect, useId, useState } from 'react';
import { Coffee, Waves } from 'lucide-react';
import { useLocale } from '../../config/language';
import { Availability, Booking, ExperienceProduct, ExperiencesWorkspace } from '../../types/experiences';
import { DayPassNotice, ExperienceOpsCards } from './ExperienceOpsCards';
import { maisonanApi } from '../../services/api';
import { buttonClass, Field, Form, Input, inputClass, Panel, Select, str, num, Tabs, useBusinessFormat } from './BusinessControls';
import type { ViewProps } from './BusinessWorkspace';

const areas = [
  { id: 'LOUNGE', vi: 'Sảnh Lounge', en: 'Tea lounge' },
  { id: 'GARDEN', vi: 'Khu Vườn', en: 'Garden' },
  { id: 'ROOFTOP', vi: 'Tầng Thượng', en: 'Rooftop' },
];

export function productLabel(id: string, t: ReturnType<typeof useLocale>['t']) {
  const copy: Record<string, [string, string]> = {
    CLASSIC: ['Trà Chiều Cổ Điển', 'Classic Afternoon Tea'],
    ROYAL: ['Trà Chiều Hoàng Gia kèm Champagne', 'Royal Afternoon Tea with Champagne'],
    HERBAL: ['Trà Thảo Mộc & Bánh Ngọt Địa Phương', 'Herbal Tea & Local Pastries'],
    DAY_PASS: ['Vé hồ bơi trong ngày', 'Pool Day Pass'],
    CABANA: ['Chòi VIP · Đồ uống & khăn tắm', 'Private Cabana · Drinks & towels'],
  };
  const row = copy[id];
  return row ? t(...row) : id;
}

export function ExperienceFields({ packages, mode, day, onDay, minimumDay, availability, onCheck, busy }: {
  packages: ExperienceProduct[]; mode: 'TEA' | 'POOL'; day: string; minimumDay: string;
  onDay: (day: string) => void; availability?: Availability; onCheck: () => void; busy: boolean;
}) {
  const { t } = useLocale();
  const { money } = useBusinessFormat();
  const id = useId();
  const [product, setProduct] = useState('');
  const [time, setTime] = useState('');
  const [area, setArea] = useState('LOUNGE');
  const list = packages.filter((row) => row.type === mode);
  const chosen = list.find((row) => row.id === product) ?? list[0];
  const tea = availability?.tea.find((row) => row.time === time);
  const pool = availability?.pool.find((row) => row.time === time);
  const times = mode === 'TEA' ? availability?.tea.filter((row) => !row.past && row.tables.some((table) => table.available))
    : availability?.pool.filter((row) => !row.past && (chosen?.id === 'CABANA' ? row.cabanas.length && row.cabanaRemaining : row.remaining));
  return <>
    <Select name="product" label={t('Gói trải nghiệm', 'Experience package')} value={chosen?.id ?? ''} onChange={(value) => { setProduct(value); setTime(''); }}
      options={list.map((row) => ({ id: row.id, name: productLabel(row.id, t) + ' · ' + money(row.price) }))} />
    <Field label={t('Ngày sử dụng', 'Experience date')}><input className={inputClass} name="day" type="date" min={minimumDay} value={day} required
      onChange={(event) => { onDay(event.target.value); setTime(''); }} /></Field>
    <Select name="time" label={t('Khung giờ', 'Time slot')} value={time} onChange={setTime}
      options={(times ?? []).map((row) => ({ id: row.time, name: row.time + ('remaining' in row ? ' · ' + (chosen?.id === 'CABANA' ? row.cabanaRemaining : row.remaining) : '') }))}
      placeholder={t('Chọn khung giờ còn chỗ', 'Select an available time')} />
    <Input name="people" type="number" min={1} max={chosen?.id === 'CABANA' ? 4 : 8} defaultValue={1} label={t('Số khách', 'Guests')} />
    {mode === 'TEA' && <>
      <Select name="area" label={t('Khu vực', 'Area')} value={area} onChange={setArea} options={areas.map((row) => ({ id: row.id, name: t(row.vi, row.en) }))} />
      <Select key={area + time} name="resourceId" label={t('Bàn', 'Table')} required={false} placeholder={t('Tự chọn bàn phù hợp', 'Assign a suitable table')}
        options={(tea?.tables ?? []).filter((row) => row.area === area && row.available).map((row) => ({ id: row.id, name: row.id + ' · ' + row.capacity }))} />
      <Input name="allergies" label={t('Dị ứng thực phẩm / ăn chay', 'Food allergies / vegetarian requests')} maxLength={500} required={false} />
    </>}
    {chosen?.id === 'CABANA' && <Select key={time} name="resourceId" label={t('Chòi nghỉ', 'Cabana')} required={false} placeholder={t('Chọn tự động', 'Assign automatically')}
      options={(pool?.cabanas ?? []).map((row) => ({ id: row.id, name: row.id }))} />}
    {chosen?.id === 'DAY_PASS' && availability?.dayPassPolicy?.blocked && <DayPassNotice policy={availability.dayPassPolicy} />}
    <Input name="offerCode" label={t('Mã ưu đãi quay lại', 'Return offer code')} maxLength={40} required={false} />
    <button type="button" aria-describedby={id} disabled={busy || !day} className="justify-self-start rounded-lg border border-maisonan-line px-3 py-1.5 text-sm" onClick={onCheck}>{t('Cập nhật chỗ trống', 'Refresh availability')}</button>
    <p id={id} className="text-xs text-slate-600">{mode === 'TEA'
      ? t('Phục vụ 14:00–17:30. Gói Hoàng Gia bao gồm vé hồ bơi.', 'Served 14:00–17:30. Royal Tea includes pool access.')
      : t('Vé ngày đến 20:00. Vé miễn phí cho khách đang lưu trú; chòi nghỉ tính riêng.', 'Day passes run until 20:00. In-house guests enter free; cabanas are charged separately.')}</p>
  </>;
}

export function experienceInput(form: FormData) {
  return { day: str(form, 'day'), time: str(form, 'time'), people: num(form, 'people'), product: str(form, 'product'),
    area: str(form, 'area'), resourceId: str(form, 'resourceId'), allergies: str(form, 'allergies'), offerCode: str(form, 'offerCode') };
}

function BookingRow({ booking, name, canWrite, busy, act }: { booking: Booking; name: string; canWrite: boolean; busy: boolean; act: ViewProps<ExperiencesWorkspace>['act'] }) {
  const { t, label } = useLocale();
  const { money, when } = useBusinessFormat();
  const run = (action: string) => void act('update', { id: booking.id, action });
  const live = booking.status === 'CONFIRMED' || booking.status === 'ARRIVED';
  return <article className="space-y-2 rounded-xl border border-maisonan-line bg-white p-3 text-sm">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><strong>{booking.guestName || '—'} · {productLabel(booking.product, t)}</strong>
      <span>{booking.status === 'ARRIVED' ? t('Đã đến', 'Arrived') : label(booking.status)}</span></div>
    <p className="text-slate-600">{name} · {when(booking.start)} · {booking.people} {t('khách', 'guests')} · {booking.resourceId || '—'} · {money(booking.amount, booking.currency)}</p>
    {booking.included && <p className="text-emerald-800">{booking.included === 'STAY' ? t('Bao gồm trong lưu trú', 'Included with stay') : t('Bao gồm trong gói Hoàng Gia', 'Included with Royal Tea')}</p>}
    {booking.allergies && <p className="rounded bg-amber-50 p-2 text-amber-900">{t('Dị ứng thực phẩm', 'Food allergies')} · {booking.allergies}</p>}
    {canWrite && live && !booking.sample && <>
      {booking.settlement === 'DIRECT' && !booking.paid && <Form busy={busy} label={t('Ghi nhận thanh toán trực tiếp', 'Record direct payment')} onSubmit={(form) =>
        void act('update', { id: booking.id, action: 'PAY', method: str(form, 'method'), reference: str(form, 'reference') })}>
        <Select name="method" label={t('Phương thức', 'Method')} options={['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAY'].map((id) => ({ id, name: label(id) }))} />
        <Input name="reference" label={t('Tham chiếu giao dịch', 'Payment reference')} maxLength={64} required={false} />
      </Form>}
      <div className="flex flex-wrap gap-2">
        {booking.status === 'CONFIRMED' && <button type="button" className={buttonClass} disabled={busy} onClick={() => run('ARRIVE')}>{t('Xác nhận khách đến', 'Confirm arrival')}</button>}
        {booking.status === 'ARRIVED' && <button type="button" className={buttonClass} disabled={busy} onClick={() => run('COMPLETE')}>{t('Hoàn tất', 'Complete')}</button>}
        {booking.status === 'CONFIRMED' && (booking.settlement === 'FREE' || (booking.settlement === 'DIRECT' && !booking.paid)) &&
          <button type="button" className="rounded-lg border border-maisonan-line px-3 py-2" disabled={busy} onClick={() => run('CANCEL')}>{t('Hủy', 'Cancel')}</button>}
      </div>
    </>}
  </article>;
}

export function ExperiencesView({ data, scope, canWrite, busy, act }: ViewProps<ExperiencesWorkspace>) {
  const { t } = useLocale();
  const [selectedProperty, setProperty] = useState('');
  const [tableTime, setTableTime] = useState('14:00');
  const [selectedDay, setDay] = useState('');
  const [mode, setMode] = useState<'TEA' | 'POOL'>('TEA');
  const [availability, setAvailability] = useState<Availability>();
  const [message, setMessage] = useState('');
  const [folioId, setFolio] = useState('');
  const property = data.properties.find((row) => row.id === selectedProperty) ?? data.properties[0];
  const propertyId = property?.id ?? '';
  const day = selectedDay || property?.today || '';
  const refresh = useCallback(async () => {
    if (!propertyId || !day) return;
    try {
      setAvailability(await maisonanApi.businessAction(scope, 'experiences', 'availability', { propertyId, day }) as Availability);
      setMessage('');
    } catch (error) { setMessage((error as Error).message); }
  }, [scope, propertyId, day]);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  const currentAvailability = availability?.day === day && availability.propertyId === propertyId ? availability : undefined;
  const tableSlot = currentAvailability?.tea.find((slot) => slot.time === tableTime);
  if (!property) return <p>{t('Chưa có cơ sở đang hoạt động.', 'No operating property in the selected scope.')}</p>;
  return <>
    <Tabs value={mode} onChange={setMode} items={[['TEA', t('Trà chiều', 'Afternoon Tea')], ['POOL', t('Hồ bơi & Cabana', 'Pool & Cabana')]]} />
    <Panel title={mode === 'TEA' ? t('Sơ đồ bàn trà chiều', 'Afternoon tea tables') : t('Sức chứa hồ bơi', 'Pool capacity')}>
      <Select name="property" label={t('Cơ sở', 'Property')} value={propertyId} options={data.properties} onChange={(value) => { setProperty(value); setFolio(''); setAvailability(undefined); setDay(''); }} />
      {message && <p role="alert" className="mt-2 text-sm text-rose-800">{message}</p>}
      {mode === 'POOL' && currentAvailability && <div className="mt-3 flex flex-wrap gap-3 text-sm"><Waves size={19} /><strong>{currentAvailability.present} / {currentAvailability.capacity}</strong> {t('đang sử dụng hồ bơi', 'currently in the pool')}</div>}
      {mode === 'TEA' && currentAvailability && <div className="mt-3 space-y-2 text-xs">
        <Select name="tableTime" label={t('Khung giờ', 'Time slot')} value={tableTime} onChange={setTableTime}
          options={currentAvailability.tea.map((slot) => ({ id: slot.time, name: slot.time }))} />
        <div className="grid gap-2 sm:grid-cols-3">{areas.map((area) => <div key={area.id} className="rounded-lg border border-maisonan-line bg-maisonan-canvas p-2">
          <div className="flex gap-1"><Coffee size={14} />{t(area.vi, area.en)}</div>
          <div className="mt-2 grid grid-cols-2 gap-1">{tableSlot?.tables.filter((table) => table.area === area.id).map((table) =>
            <span key={table.id} className={'rounded border px-2 py-1 ' + (table.available ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50')}>
              <strong>{table.id.split('-')[1]} · {table.capacity}</strong><br />{table.available ? t('Còn bàn', 'Available') : t('Đã giữ', 'Reserved')}
            </span>)}</div>
        </div>)}</div>
      </div>}
    </Panel>
    <ExperienceOpsCards key={propertyId + '/' + day} propertyId={propertyId} day={day} mode={mode} scope={scope} bookings={data.bookings} packages={data.packages}
      canWrite={canWrite} busy={busy} act={act} onChange={() => void refresh()} />
    {canWrite && <Panel title={t('Đặt trải nghiệm', 'Book an experience')}>
      <Form key={propertyId + mode} busy={busy} submitDisabled={!currentAvailability} label={t('Xác nhận đặt chỗ', 'Confirm booking')} onSubmit={(form) =>
        void act('book', { propertyId, folioId, name: str(form, 'name'), contact: str(form, 'contact'), ...experienceInput(form) }, () => { void refresh(); })}>
        <Select name="folioId" label={t('Ghi nợ vào hóa đơn phòng', 'Charge to room')} value={folioId} onChange={setFolio} required={false}
          placeholder={t('Khách vãng lai · thanh toán trực tiếp', 'Day guest · direct payment')}
          options={data.folios.filter((row) => row.propertyId === propertyId).map((row) => ({ id: row.id, name: row.room + ' · ' + row.name }))} />
        {!folioId && <><Input name="name" label={t('Tên khách', 'Guest name')} required /><Input name="contact" label={t('Email hoặc số điện thoại', 'Email or phone')} required /></>}
        <ExperienceFields key={propertyId + mode} packages={data.packages} mode={mode} day={day} minimumDay={property.today} onDay={setDay}
          availability={currentAvailability} onCheck={() => void refresh()} busy={busy} />
      </Form>
      {mode === 'POOL' && data.canManageCapacity && <details className="mt-4 border-t border-maisonan-line pt-3"><summary className="cursor-pointer text-sm">{t('Cập nhật giới hạn sức chứa', 'Update capacity limit')}</summary>
        <Form key={propertyId + property.capacity} busy={busy} label={t('Lưu thay đổi', 'Save changes')} onSubmit={(form) =>
          void act('capacity', { propertyId, capacity: num(form, 'capacity') }, () => { void refresh(); })}>
          <Input name="capacity" type="number" min={1} max={1000} defaultValue={property.capacity} label={t('Giới hạn khách', 'Guest limit')} />
        </Form></details>}
    </Panel>}
    <Panel title={t('Nhật ký đặt chỗ', 'Booking history')}>
      <div className="grid gap-3 xl:grid-cols-2">{data.bookings.filter((row) => row.service === mode && row.propertyId === propertyId)
        .map((booking) => <BookingRow key={booking.id} booking={booking} name={property.name} canWrite={canWrite} busy={busy} act={act} />)}</div>
      {!data.bookings.some((row) => row.service === mode && row.propertyId === propertyId) && <p className="text-sm text-slate-600">{t('Chưa có lượt đặt.', 'No bookings yet.')}</p>}
    </Panel>
  </>;
}
