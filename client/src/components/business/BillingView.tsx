import { LocaleText, useLocale } from '../../config/language';
import { BillingPaymentCard } from './BillingPaymentCard';
import { TaxInvoicePanel } from './TaxInvoicePanel';
import { useState } from 'react';
import { BillingWorkspace } from '../../types/business';
import { buttonClass, Form, Input, num, Panel, propertyName, secondaryClass, Select, str, Table, Tabs, useBusinessFormat } from './BusinessControls';
import type { ViewProps } from './BusinessWorkspace';

export function BillingView({ data, scope, properties, canWrite, busy, act, refresh }: ViewProps<BillingWorkspace> & { refresh: () => void }) {
  const { t } = useLocale();
  const { labelOf, money, when } = useBusinessFormat();
  const [tab, setTab] = useState<'folios' | 'reconciliation'>('folios');
  const [selectedFolio, setSelectedFolio] = useState('');
  const [split, setSplit] = useState<{ folioId: string; ids: string[] }>({ folioId: '', ids: [] });
  const [paymentId, setPaymentId] = useState('');
  const folio = data.folios.find((row) => row.id === selectedFolio) ?? data.folios[0];
  const payment = folio?.payments.find((row) => row.id === paymentId);
  const totals = Array.from(new Set(data.folios.map(({ currency }) => currency))).flatMap((currency) => data.paymentMethods.map((method) => {
    const payments = data.folios.filter((row) => row.currency === currency).flatMap((row) => row.status === 'VOID' ? [] : row.payments).filter((row) => row.method === method);
    const matched = payments.filter(({ reconciliation }) => reconciliation);
    const refunds = data.folios.filter((row) => row.currency === currency && row.status !== 'VOID')
      .flatMap((row) => row.refunds).filter((row) => row.method === method).reduce((sum, row) => sum + row.amount, 0);
    const expected = matched.reduce((sum, row) => sum + row.amount, 0);
    const actual = matched.reduce((sum, row) => sum + (row.reconciliation?.actualAmount ?? 0), 0);
    return { currency, method, payments: payments.length, matched: matched.length, refunds, expected, actual, difference: actual - expected };
  }));
  const picked = folio && split.folioId === folio.id ? split.ids : [];
  return <>
    <Tabs value={tab} onChange={setTab} items={[['folios', t('Folio & Hóa đơn', 'Folios & invoices')], ['reconciliation', 'Đối soát thanh toán']]} />
    {tab === 'reconciliation' && <Panel title="Tổng hợp theo phương thức">
      <Table columns={['Phương thức', 'Đã đối soát', 'Kỳ vọng đã đối soát', 'Thực thu đã đối soát', 'Chênh lệch', 'Hoàn tiền ghi sổ']} rows={totals.map((row) => ({
        id: row.currency + row.method, alert: row.difference !== 0,
        cells: [`${labelOf(row.method)} · ${row.currency}`, `${row.matched}/${row.payments}`, money(row.expected, row.currency), money(row.actual, row.currency), money(row.difference, row.currency), money(row.refunds, row.currency)],
      }))} />
    </Panel>}
    <Panel title="Folio theo phòng">
      <Select name="folioId" label="Folio" options={data.folios.map((row) => ({ id: row.id, name: `${row.folioNumber} · ${row.guestName} · ${propertyName(properties, row.propertyId)}` }))} value={folio?.id ?? ''} onChange={setSelectedFolio}
        placeholder={folio ? undefined : 'Chưa có Folio'} />
      {folio && <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
        {[['Trạng thái', folio.balance === 0 && folio.totalPayments > folio.totalRefunds ? t('Đã thanh toán', 'Paid') : labelOf(folio.status)], ['Tổng phí', money(folio.totalCharges, folio.currency)], ['Đã thu', money(folio.totalPayments, folio.currency)], ['Đã hoàn', money(folio.totalRefunds, folio.currency)], ['Số dư', money(folio.balance, folio.currency)]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-2"><dt className="text-xs text-slate-500">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
      </dl>}
    </Panel>
    {folio && tab === 'folios' && <>
      {canWrite && folio.status === 'OPEN' && folio.balance > 0 && <BillingPaymentCard key={folio.id + '/' + folio.balance}
        folio={folio} scope={scope} methods={data.paymentMethods} busy={busy} act={act} />}
      {folio.status !== 'VOID' && folio.items.length > 0 && <TaxInvoicePanel key={folio.id} folioId={folio.id} scope={scope}
        folioVersion={[folio.status, folio.items.length, folio.totalCharges, folio.invoiceLocked].join('/')} onIssued={refresh} />}
      {canWrite && folio.status === 'OPEN' && !folio.invoiceLocked && folio.items.length > 1 && <details className="maisonan-surface p-4">
        <summary className="cursor-pointer font-semibold text-maisonan-navy">{t('Tách các dòng phí sang Folio khác', 'Split charges into another folio')}</summary>
        <div className="mt-3">
      <Panel title="Chi tiết các dòng phí">
        <Table columns={['Chuyển', 'Hạng mục', 'Nội dung', 'SL', 'Đơn giá', 'Thành tiền', 'Thời điểm']} rows={folio.items.map((item) => ({
          id: item.id,
          cells: [canWrite && folio.status === 'OPEN' ? <input type="checkbox" aria-label={`Chọn ${item.description}`} checked={picked.includes(item.id)} disabled={busy} onChange={(event) => setSplit({
            folioId: folio.id, ids: event.target.checked ? [...picked, item.id] : picked.filter((id) => id !== item.id),
          })} /> : '—', labelOf(item.category), item.description, item.quantity, money(item.unitPrice, folio.currency), money(item.amount, folio.currency), when(item.postedAt)],
        }))} />
        {canWrite && folio.status === 'OPEN' && <button className={buttonClass + ' mt-3'} disabled={busy || !picked.length || picked.length === folio.items.length} onClick={() => void act('split', {
          folioId: folio.id, itemIds: picked,
        }, (result) => { setSelectedFolio((result as { id: string }).id); setSplit({ folioId: '', ids: [] }); })}><LocaleText vi={"Tách sang Folio mới"} en={"Split into a new folio"} /></button>}
      </Panel>
        </div>
      </details>}
    </>}
    {folio && tab === 'reconciliation' && <>
      <Panel title="Giao dịch trên Folio">
        <Table columns={['Giao dịch', 'Phương thức', 'Ghi sổ', 'Thực thu', 'Kết quả', 'Thao tác']} rows={folio.payments.map((row) => ({
          id: row.id, alert: Boolean(row.reconciliation && row.reconciliation.actualAmount !== row.amount),
          cells: [
            <div>{row.referenceNo}<p className="text-xs">{when(row.createdAt)}</p></div>, labelOf(row.method), money(row.amount, folio.currency),
            row.reconciliation ? money(row.reconciliation.actualAmount, folio.currency) : '—',
            row.reconciliation ? <div>{row.reconciliation.actualAmount === row.amount ? 'Khớp' : 'Chênh lệch'}<p className="text-xs">{row.reconciliation.statementReference} · {row.reconciliation.checkedBy}</p></div> : 'Chờ đối soát',
            canWrite && folio.status !== 'VOID' ? <button className={secondaryClass} disabled={busy} onClick={() => setPaymentId(row.id)}><LocaleText vi={"Đối soát"} en={"Reconcile"} /></button> : '—',
          ],
        }))} />
      </Panel>
      {canWrite && payment && <Panel title={`Đối soát · ${payment.referenceNo}`}>
        <Form key={payment.id} busy={busy} label="Lưu kết quả" onSubmit={(form) => void act('reconcile', {
          folioId: folio.id, paymentId: payment.id, actualAmount: num(form, 'actualAmount'), statementReference: str(form, 'statementReference'),
        }, () => setPaymentId(''))}>
          <Input name="actualAmount" label={`Thực thu (${folio.currency})`} defaultValue={payment.reconciliation?.actualAmount ?? payment.amount} type="number" min={0} max={1_000_000_000_000} />
          <Input name="statementReference" label="Tham chiếu sao kê / két" defaultValue={payment.reconciliation?.statementReference} maxLength={100} />
        </Form>
      </Panel>}
      <Panel title="Hoàn tiền">
        <Table columns={['Thời điểm', 'Phương thức', 'Số tiền', 'Lý do']} rows={folio.refunds.map((row) => ({
          id: row.id, cells: [when(row.createdAt), labelOf(row.method), money(row.amount, folio.currency), row.reason],
        }))} />
      </Panel>
    </>}
  </>;
}

