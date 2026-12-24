import { FormEvent, ReactNode } from 'react';
import { Language, term, useLocale } from '../../config/language';
import { businessText } from './businessText';
import { PropertyOption } from '../../types/business';

export type Payload = Record<string, string | number | boolean | string[]>;
export type Action = (action: string, payload: Payload, onResult?: (result: unknown) => void) => Promise<void>;
export const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#B8860B] focus:outline-none';
export const buttonClass = 'rounded-lg bg-[#14213D] px-3 py-2 text-sm font-semibold text-white hover:bg-[#263954] disabled:opacity-40';
export const secondaryClass = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40';

export const labels: Record<string, string> = {
  CHECKED_IN: 'Đang lưu trú', CHECKED_OUT: 'Đã trả phòng',
  REQUEST: 'Yêu cầu', COMPLAINT: 'Khiếu nại', OPEN: 'Đang mở', IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã xử lý', CONFIRMED: 'Đã xác nhận', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy',
  SETTLED: 'Đã tất toán', VOID: 'Đã hủy', CASH: 'Tiền mặt', CARD: 'Thẻ',
  BANK_TRANSFER: 'Chuyển khoản', QR_PAY: 'Thanh toán QR', AMENITIES: 'Vật phẩm tiện nghi',
  FNB: 'F&B', HOUSEKEEPING: 'Buồng phòng', RECEIPT: 'Nhập kho', ISSUE: 'Xuất kho',
  TRANSFER: 'Chuyển kho', READY: 'Sẵn sàng', UNCONFIGURED: 'Chưa cấu hình', SYNCING: 'Đang đồng bộ',
  SUCCESS: 'Thành công', FAILED: 'Thất bại', SKIPPED: 'Bỏ qua', OTA: 'Phân phối phòng',
  PAYMENT: 'Thanh toán', DEVICE: 'Thiết bị', POS: 'Nhà hàng', AUTO: 'Tự động', MANUAL: 'Thủ công',
  AVAILABILITY_RATES: 'Quỹ phòng và giá', HEALTH_CHECK: 'Kiểm tra kết nối',
  ROOM_CHARGE: 'Tiền phòng', SPA: 'Spa', MICE: 'MICE', MINIBAR: 'Minibar', LAUNDRY: 'Giặt là',
  TRANSPORT: 'Đưa đón', TAX: 'Thuế',
};

const labelOf = (value: string, language: Language = 'vi') => {
  if (language === 'vi') return labels[value] ?? term(value, language);
  const inventoryLabels: Record<string, string> = {
    RECEIPT: 'Receipt', ISSUE: 'Issue', TRANSFER: 'Stock transfer', POS: 'Point of sale', AUTO: 'Automatic', MANUAL: 'Manual',
    OTA: 'Room distribution', PAYMENT: 'Payment', DEVICE: 'Device', AVAILABILITY_RATES: 'Availability & rates',
    HEALTH_CHECK: 'Connection check', TRANSPORT: 'Transfer', TAX: 'Tax',
  };
  const label = term(value === 'TRANSFER' ? 'STOCK_TRANSFER' : value, language);
  return label !== value ? label : inventoryLabels[value] ?? value;
};
export const propertyName = (properties: PropertyOption[], id?: string) => properties.find((property) => property.id === id)?.name ?? '—';
export const money = (value: number, currency = 'VND', locale = 'vi-VN') => new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);
export const when = (date?: string, locale = 'vi-VN') => date ? new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Bangkok' }).format(new Date(date)) : '—';
export function useBusinessFormat() {
  const { language, locale } = useLocale();
  return {
    text: (value: string) => businessText(value, language),
    labelOf: (value: string) => labelOf(value, language),
    money: (value: number, currency?: string) => money(value, currency, locale),
    when: (date?: string) => when(date, locale),
  };
}

export const localToIso = (date: string) => new Date(date + ':00+07:00').toISOString();

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  const { text } = useBusinessFormat();
  return <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <h2 className="mb-3 text-base font-semibold text-[#14213D]">{text(title)}</h2>{children}
  </section>;
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (value: T) => void; items: ReadonlyArray<readonly [T, string]> }) {
  const { text } = useBusinessFormat();
  return <div className="flex flex-wrap gap-2" aria-label={text('Chế độ xem')}>
    {items.map(([id, name]) => <button key={id} type="button" aria-pressed={value === id} className={value === id ? buttonClass : secondaryClass} onClick={() => onChange(id)}>{text(name)}</button>)}
  </div>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  const { text } = useBusinessFormat();
  return <label className="grid min-w-0 gap-1 text-xs font-medium text-slate-600">{text(label)}{children}</label>;
}

export function Select({ name, label, options, value, defaultValue, onChange, placeholder, required = true }: {
  name: string; label: string; options: Array<{ id: string; name: string }>;
  value?: string; defaultValue?: string; onChange?: (value: string) => void; placeholder?: string; required?: boolean;
}) {
  const format = useBusinessFormat();
  return <Field label={label}><select name={name} className={inputClass} value={value} defaultValue={defaultValue} onChange={onChange ? (event) => onChange(event.target.value) : undefined} required={required}>
    {placeholder && <option value="">{format.text(placeholder)}</option>}
    {options.map((option) => <option key={option.id} value={option.id}>{option.name === labelOf(option.id) ? format.labelOf(option.id) : option.name}</option>)}
  </select></Field>;
}

export function Input({ name, label, defaultValue, type = 'text', required = true, maxLength = 150, min, max }: {
  name: string; label: string; defaultValue?: string | number; type?: string; required?: boolean; maxLength?: number; min?: number; max?: number;
}) {
  return <Field label={label}><input name={name} className={inputClass} type={type} defaultValue={defaultValue} required={required} maxLength={maxLength} min={min} max={max} /></Field>;
}

export const optionsOf = (values: string[]) => values.map((value) => ({ id: value, name: labelOf(value) }));

export function Form({ children, onSubmit, busy, label, submitDisabled = false }: { children: ReactNode; onSubmit: (data: FormData) => void; busy: boolean; label: string; submitDisabled?: boolean }) {
  const { text } = useBusinessFormat();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!busy && !submitDisabled) onSubmit(new FormData(event.currentTarget));
  };
  return <form onSubmit={submit} className="space-y-3">
    <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">{children}</fieldset>
    <button className={buttonClass} disabled={busy || submitDisabled}>{text(label)}</button>
  </form>;
}

export const str = (form: FormData, key: string) => String(form.get(key) ?? '');
export const num = (form: FormData, key: string) => Number(form.get(key));

export function Table({ columns, rows, empty = 'Chưa có dữ liệu.' }: {
  columns: string[]; rows: Array<{ id: string; cells: ReactNode[]; alert?: boolean }>; empty?: string;
}) {
  const { text } = useBusinessFormat();
  if (!rows.length) return <p className="py-4 text-sm text-slate-500">{text(empty)}</p>;
  return <div className="overflow-x-auto">
    <table className="w-full min-w-max text-left text-sm">
      <thead className="bg-slate-50 text-xs text-slate-600"><tr>{columns.map((column) => <th scope="col" className="px-3 py-2 font-semibold" key={column}>{text(column)}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-200">{rows.map((row) => <tr key={row.id} className={row.alert ? 'bg-rose-50 text-rose-800' : 'text-slate-700'}>
        {row.cells.map((cell, cellIndex) => <td key={cellIndex} className="max-w-xs px-3 py-2.5 align-top">{cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

