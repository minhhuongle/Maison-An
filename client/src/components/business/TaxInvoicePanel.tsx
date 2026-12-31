import { useCallback, useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Crown, FileCheck2, LockKeyhole, Pencil, Printer } from 'lucide-react';
import { useLocale } from '../../config/language';
import { maisonanApi } from '../../services/api';
import type { InvoiceReview, Issuance, TaxInvoice } from '../../types/billing';
import type { ScopeParams } from '../../types/maisonan';
import { buttonClass, Form, Input, secondaryClass, str, useBusinessFormat } from './BusinessControls';
import './invoicePrint.css';

type Paper = 'a4' | 'thermal';
const blockers = {
  NO_ISSUER: ['Chưa kết nối dịch vụ phát hành hóa đơn điện tử.', 'The electronic invoice issuer is not connected.'],
  SELLER: ['Cơ sở chưa có đủ thông tin pháp nhân và mã số thuế người bán.', 'The property needs a legal seller name, address and tax ID.'],
  BUYER_ADDRESS: ['Bổ sung địa chỉ cho mã số thuế người mua trong hồ sơ khách hoặc công ty.', 'Add an address for the buyer’s tax ID in the guest or company profile.'],
  VAT: ['Biểu thuế VAT của cơ sở chưa đầy đủ hoặc số thuế chưa khớp sổ phí.', 'The property’s VAT configuration is incomplete or the tax lines do not match the ledger.'],
  NO_ITEMS: ['Folio cần có dữ liệu người mua và dòng phí hợp lệ.', 'The folio needs valid buyer information and charge lines.'],
} as const;

function InvoiceSheet({ invoice, issuance }: { invoice: TaxInvoice; issuance?: Issuance }) {
  const { t, locale } = useLocale();
  const { money, when } = useBusinessFormat();
  const currentReceipt = issuance?.receipt;
  const amount = (value: number | null) => value === null ? '—' : money(value, invoice.currency);
  return <article className="tax-invoice-sheet">
    <header className="tax-invoice-heading">
      <div className="tax-invoice-brand"><Crown size={24} /> AURELIA</div>
      <div>
        <h2>{t('Hóa đơn Chính thức', 'Official Tax Invoice')}</h2>
        <p>{currentReceipt ? [currentReceipt.series, currentReceipt.number, when(currentReceipt.issuedAt)].join(' · ') : invoice.folioNumber}</p>
      </div>
    </header>
    <div className="tax-invoice-parties">
      <section>
        <h3>{t('Đơn vị bán hàng', 'Seller')}</h3>
        <strong>{invoice.seller.legalName}</strong>
        <p>{invoice.seller.property}</p>
        <p>{invoice.seller.address}</p>
        <p>{t('Mã số thuế', 'Tax ID')} · {invoice.seller.taxId || '—'}</p>
      </section>
      <section>
        <h3>{t('Người mua', 'Buyer')}</h3>
        <strong>{invoice.buyer.name || '—'}</strong>
        <p>{t('Mã số thuế', 'Tax ID')} · {invoice.buyer.taxId || '—'}</p>
        <p>{t('Địa chỉ', 'Address')} · {invoice.buyer.address || '—'}</p>
        <p>Email · {invoice.buyer.email || '—'}</p>
      </section>
    </div>
    <div className="tax-invoice-reference">
      <span>Folio · <strong>{invoice.folioNumber}</strong></span>
      {invoice.roomNumbers.length > 0 && <span>{t('Mã phòng', 'Room number')} · <strong>{invoice.roomNumbers.join(', ')}</strong></span>}
    </div>
    <div className="tax-invoice-table-scroll">
      <table className="tax-invoice-table">
        <thead><tr>
          <th scope="col">{t('Khoản phí', 'Charge')}</th>
          <th scope="col">{t('Số lượng', 'Quantity')}</th>
          <th scope="col">{t('Đơn giá', 'Unit price')}</th>
          <th scope="col">VAT</th>
          <th scope="col">{t('Thành tiền', 'Line total')}</th>
        </tr></thead>
        <tbody>{invoice.items.map((item) => <tr key={item.id}>
          <td>{item.description}</td>
          <td><span className="tax-mobile-label">{t('Số lượng', 'Quantity')} </span>{item.quantity.toLocaleString(locale)} {item.unit === 'NIGHT' ? t('đêm', 'nights') : t('lượt', 'units')}</td>
          <td><span className="tax-mobile-label">{t('Đơn giá', 'Unit price')} </span>{amount(item.unitPrice)}</td>
          <td><span className="tax-mobile-label">VAT </span>{item.vatRate === null ? '—' : item.vatRate.toLocaleString(locale) + '%'}{item.vat !== null && <small>{amount(item.vat)}</small>}</td>
          <td><span className="tax-mobile-label">{t('Thành tiền', 'Line total')} </span>{amount(item.total)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <dl className="tax-invoice-totals">
      <div><dt>{t('Tiền trước thuế', 'Subtotal before VAT')}</dt><dd>{amount(invoice.subtotal)}</dd></div>
      <div><dt>{t('Thuế VAT', 'VAT amount')}</dt><dd>{amount(invoice.vat)}</dd></div>
      <div className="tax-invoice-grand"><dt>{t('Tổng thanh toán', 'Total payable')}</dt><dd>{amount(invoice.total)}</dd></div>
    </dl>
    {currentReceipt && <footer className="tax-invoice-footer">
      {currentReceipt.taxAuthorityCode && <p>{t('Mã cơ quan thuế', 'Tax authority code')} · {currentReceipt.taxAuthorityCode}</p>}
      <p>{t('Tham chiếu phát hành', 'Issuance reference')} · {currentReceipt.providerId}</p>
    </footer>}
  </article>;
}

export function TaxInvoicePanel({ scope, folioId, folioVersion, onIssued }: {
  scope: ScopeParams; folioId: string; folioVersion: string; onIssued: () => void;
}) {
  const { t } = useLocale();
  const [review, setReview] = useState<InvoiceReview>();
  const [editing, setEditing] = useState(false);
  const [paper, setPaper] = useState<Paper>('a4');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [printing, setPrinting] = useState<{ issuance: Issuance; paper: Paper }>();
  const getReview = useCallback(() => maisonanApi.getTaxInvoice(scope, folioId), [scope, folioId]);
  useEffect(() => {
    let active = true;
    void getReview().then((result) => { if (active) setReview(result); })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [getReview, folioVersion]);

  function print(issuance: Issuance) {
    if (!issuance.receipt) return;
    const title = document.title;
    const cleanup = () => {
      document.body.classList.remove('maisonan-print-invoice');
      document.title = title;
      setPrinting(undefined);
      window.removeEventListener('afterprint', cleanup);
    };
    document.title = 'Aurelia-Invoice-' + issuance.receipt.number.replace(/[^a-z0-9-]/gi, '-');
    document.body.classList.add('maisonan-print-invoice');
    flushSync(() => setPrinting({ issuance, paper }));
    window.addEventListener('afterprint', cleanup, { once: true });
    try { window.print(); }
    catch { cleanup(); setError(t('Không thể mở hộp thoại in.', 'Could not open the print dialog.')); }
  }

  async function issue() {
    if (!review) return;
    if (review.issuance?.receipt) { print(review.issuance); return; }
    setBusy(true); setError('');
    try {
      const result = await maisonanApi.issueTaxInvoice(scope, folioId, review.revision);
      if (result.status === 'REJECTED') {
        setError(t('Đơn vị phát hành đã từ chối hóa đơn. Vui lòng kiểm tra lại thông tin.', 'The issuer rejected this invoice. Review the invoice details.'));
        setReview(await getReview());
        onIssued();
        return;
      }
      setReview({ ...review, status: result.status, invoice: result.issuance.invoice, issuance: result.issuance, blockers: [] });
      onIssued();
      if (result.status === 'ISSUED') print(result.issuance);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function saveBuyer(name: string, taxId: string) {
    if (!review) return;
    setBusy(true); setError('');
    try {
      setReview(await maisonanApi.updateTaxInvoiceBuyer(scope, { folioId, revision: review.revision, name, taxId }));
      setEditing(false);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return <section className="maisonan-surface min-w-0 space-y-4 p-4 sm:p-5">
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
    {!review && !error && <p role="status" className="text-sm text-slate-600">{t('Đang tải dữ liệu hóa đơn…', 'Loading invoice details…')}</p>}
    {review && <>
      <InvoiceSheet invoice={review.invoice} issuance={review.issuance} />
      <div className="flex flex-wrap items-center gap-2">
        <span className={'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ' +
          (review.status === 'ISSUED' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-950')}>
          <FileCheck2 size={15} />{review.status === 'ISSUED' ? t('Đã phát hành', 'Issued') : review.status === 'ISSUING'
            ? t('Đang chờ xác nhận phát hành', 'Awaiting issuance confirmation') : t('Chờ duyệt phát hành', 'Ready for review')}
        </span>
        {review.issuance && <span className="text-xs text-slate-600">{t('Người duyệt', 'Reviewer')} · {review.issuance.approvedBy}</span>}
      </div>
      {review.blockers.length > 0 && <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        {review.blockers.map((blocker) => <li key={blocker}>{t(blockers[blocker][0], blockers[blocker][1])}</li>)}
      </ul>}
      {editing && <Form key={review.revision} busy={busy} label={t('Lưu thông tin người mua', 'Save buyer details')}
        onSubmit={(form) => void saveBuyer(str(form, 'buyerName'), str(form, 'taxId'))}>
        <Input name="buyerName" label={t('Họ tên / Tên công ty', 'Full name / company name')} defaultValue={review.invoice.buyer.name} maxLength={180} />
        <Input name="taxId" label={t('Mã số thuế', 'Tax ID')} defaultValue={review.invoice.buyer.taxId} required={false} maxLength={40} />
      </Form>}
      <div className="flex flex-wrap items-end gap-2">
        {review.canIssue && review.status === 'READY_FOR_REVIEW' && <button type="button" disabled={busy} className={secondaryClass + ' inline-flex items-center gap-2'}
          onClick={() => { setEditing(!editing); setError(''); }}>
          {editing ? <LockKeyhole size={15} /> : <Pencil size={15} />}
          {editing ? t('Hủy chỉnh sửa', 'Cancel editing') : t('Chỉnh sửa thông tin', 'Edit buyer details')}
        </button>}
        {(review.canIssue || review.status === 'ISSUED') && <label className="grid gap-1 text-xs font-medium text-slate-600">{t('Khổ in', 'Paper size')}
          <select value={paper} onChange={(event) => setPaper(event.target.value as Paper)} className="rounded-lg border border-maisonan-line bg-white px-3 py-2 text-sm">
            <option value="a4">A4</option><option value="thermal">{t('Khổ nhiệt 80 mm', '80 mm thermal')}</option>
          </select>
        </label>}
        {(review.canIssue || review.status === 'ISSUED') && <button type="button" className={buttonClass + ' inline-flex items-center gap-2'}
          disabled={busy || editing || review.blockers.length > 0} onClick={() => void issue()}>
          <Printer size={16} />{review.status === 'ISSUED' ? t('In / Lưu PDF', 'Print / save PDF') : review.status === 'ISSUING'
            ? t('Kiểm tra phát hành & In', 'Check issuance & print') : t('Duyệt & In Hóa đơn', 'Approve & print invoice')}
        </button>}
        {error && <button type="button" className={secondaryClass} disabled={busy} onClick={() => {
          setEditing(false); setError('');
          void getReview().then(setReview).catch((err: Error) => setError(err.message));
        }}>{t('Tải lại hóa đơn', 'Reload invoice')}</button>}
      </div>
    </>}
    {printing && createPortal(<div className={'invoice-print-root invoice-print-' + printing.paper} aria-hidden="true">
      <InvoiceSheet invoice={printing.issuance.invoice} issuance={printing.issuance} />
    </div>, document.body)}
  </section>;
}

