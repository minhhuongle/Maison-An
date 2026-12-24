import { LocaleText, useLocale } from '../../config/language';
import { useState } from 'react';
import { ServicesWorkspace } from '../../types/business';
import { buttonClass, Form, Input, localToIso, num, optionsOf, Panel, propertyName, secondaryClass, Select, str, Table, Tabs, useBusinessFormat } from './BusinessControls';
import type { ViewProps } from './BusinessWorkspace';

export function ServicesView({ data, properties, canWrite, busy, act }: ViewProps<ServicesWorkspace>) {
  const { t } = useLocale();
  const { labelOf, money, when } = useBusinessFormat();
  const [tab, setTab] = useState<'service' | 'event'>('service');
  const [property, setProperty] = useState('');
  const [chargeId, setChargeId] = useState('');
  const propertyId = properties.some(({ id }) => id === property) ? property : properties[0]?.id ?? '';
  const currency = (id: string) => properties.find((row) => row.id === id)?.currency ?? 'VND';
  const foliosAt = (id: string) => data.folios.filter((folio) => folio.propertyId === id)
    .map((folio) => ({ id: folio.id, name: `${folio.folioNumber} · ${folio.guestName}` }));
  const bookings = tab === 'service' ? data.services : data.events;
  return <>
    <Tabs value={tab} onChange={setTab} items={[['service', 'Đặt dịch vụ'], ['event', 'Hội nghị & tiệc']]} />
    {canWrite && propertyId && <Panel title={tab === 'service' ? 'Tạo đặt dịch vụ' : 'Đặt sảnh sự kiện'}>
      <Form key={tab} busy={busy} label={tab === 'service' ? 'Đặt dịch vụ' : 'Đặt sảnh'} onSubmit={(form) => {
        const common = {
          propertyId, customer: str(form, 'customer'), folioId: str(form, 'folioId'), startAt: localToIso(str(form, 'startAt')),
        };
        if (tab === 'service') {
          void act('service', { ...common, serviceId: str(form, 'serviceId'), quantity: num(form, 'quantity') });
        } else {
          void act('event', {
            ...common, name: str(form, 'name'), venue: str(form, 'venue'), endAt: localToIso(str(form, 'endAt')),
            attendees: num(form, 'attendees'), unitPrice: num(form, 'unitPrice'),
          });
        }
      }}>
        <Select name="propertyId" label="Cơ sở" options={properties} value={propertyId} onChange={setProperty} />
        <Input name="customer" label={tab === 'service' ? 'Tên khách' : 'Khách hàng / Đơn vị tổ chức'} />
        {tab === 'service' ? <>
          <Select name="serviceId" label="Dịch vụ" options={data.catalog.map((item) => ({ id: item.id, name: `${item.name} · ${money(item.unitPrice, currency(propertyId))}` }))} />
          <Input name="quantity" label="Số lượng" type="number" min={1} max={1000} defaultValue={1} />
        </> : <>
          <Input name="name" label="Tên sự kiện" />
          <Select name="venue" label="Sảnh" options={optionsOf(data.venues)} />
          <Input name="attendees" label="Số khách tham dự" type="number" min={1} max={10000} />
          <Input name="unitPrice" label={`Giá hợp đồng (${currency(propertyId)})`} type="number" min={1} max={1_000_000_000_000} />
        </>}
        <Input name="startAt" label="Bắt đầu (UTC+7)" type="datetime-local" />
        {tab === 'event' && <Input name="endAt" label="Kết thúc (UTC+7)" type="datetime-local" />}
        <Select key={propertyId} name="folioId" label="Ghi phí vào Folio" options={foliosAt(propertyId)} required={false} placeholder="Ghi phí sau" />
      </Form>
    </Panel>}
    <Panel title={tab === 'service' ? 'Lịch đặt dịch vụ' : 'Lịch đặt sảnh'}>
      <Table columns={['Lượt đặt', 'Khách hàng', 'Cơ sở', 'Lịch', 'Phí', 'Trạng thái', 'Thao tác']} rows={bookings.map((booking) => ({
        id: booking.id, cells: [
          <div><strong>{booking.name}</strong><p className="text-xs">{booking.venue ? `${booking.venue} · ${booking.attendees} khách` : `SL ${booking.quantity}`}</p></div>,
          booking.customer, propertyName(properties, booking.propertyId),
          <div>{when(booking.startAt)}{booking.endAt && <p className="text-xs"><LocaleText vi={"Đến "} en={"To "} />{when(booking.endAt)}</p>}</div>,
          <div>{money(booking.quantity * booking.unitPrice, currency(booking.propertyId))}<p className="text-xs">{booking.folioItemId ? t('Đã ghi vào hồ sơ thanh toán', 'Posted to folio') : t('Chưa ghi vào hồ sơ thanh toán', 'Not posted to folio')}</p></div>,
          labelOf(booking.status),
          canWrite && (booking.status === 'CONFIRMED' || (booking.status === 'COMPLETED' && !booking.folioItemId)) ? <div className="flex flex-wrap gap-1">
            {!booking.folioItemId && foliosAt(booking.propertyId).length > 0 && <button className={buttonClass} disabled={busy} onClick={() => setChargeId(booking.id)}><LocaleText vi={"Ghi phí"} en={"Post charge"} /></button>}
            {booking.status === 'CONFIRMED' && <button className={secondaryClass} disabled={busy} onClick={() => void act('booking-status', { bookingId: booking.id, action: 'COMPLETED' })}><LocaleText vi={"Hoàn tất"} en={"Complete"} /></button>}
            {booking.status === 'CONFIRMED' && !booking.folioItemId && <button className={secondaryClass} disabled={busy} onClick={() => void act('booking-status', { bookingId: booking.id, action: 'CANCELLED' })}><LocaleText vi={"Hủy"} en={"Cancel"} /></button>}
          </div> : '—',
        ],
      }))} />
    </Panel>
    {canWrite && bookings.filter((booking) => booking.id === chargeId && !booking.folioItemId && booking.status !== 'CANCELLED').map((booking) => <Panel key={booking.id} title={`Ghi phí · ${booking.name}`}>
      <Form busy={busy} label="Ghi phí vào Folio" onSubmit={(form) => void act('booking-status', {
        bookingId: booking.id, action: 'POST', folioId: str(form, 'folioId'),
      }, () => setChargeId(''))}>
        <Select name="folioId" label="Folio tại cơ sở" options={foliosAt(booking.propertyId)} placeholder="Chọn Folio" />
      </Form>
    </Panel>)}
  </>;
}

