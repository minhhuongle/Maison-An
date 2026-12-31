import { useEffect, useState } from 'react';
import { CreditCard, LockKeyhole } from 'lucide-react';
import { useLocale } from '../../config/language';
import { maisonanApi } from '../../services/api';
import type { PaymentQuote } from '../../types/billing';
import type { BillingWorkspace } from '../../types/business';
import type { ScopeParams } from '../../types/maisonan';
import { type Action, Field, Form, inputClass, Panel, Select, num, secondaryClass, str } from './BusinessControls';

export function BillingPaymentCard({ folio, scope, methods, busy, act }: {
  folio: BillingWorkspace['folios'][number]; scope: ScopeParams;
  methods: BillingWorkspace['paymentMethods']; busy: boolean; act: Action;
}) {
  const { t, label, locale } = useLocale();
  const [quote, setQuote] = useState<PaymentQuote>();
  const [partial, setPartial] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    setError('');
    setQuote(undefined);
    void maisonanApi.billingQuote(scope, folio.id).then((result) => { if (active) setQuote(result); })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [scope, folio.id, refresh]);
  const methodLabel = (method: string) => method === 'QR_PAY' ? t('Chuyển khoản VietQR', 'VietQR transfer') : label(method);
  return <Panel title={t('Xác nhận khoản thu', 'Confirm folio payment')}>
    <div className="mb-4 flex items-center gap-2 text-xs text-slate-600"><CreditCard size={16} className="text-maisonan-gold" />
      {t('Đối chiếu tiền đã nhận trước khi xác nhận vào Folio.', 'Verify funds received before recording them on the folio.')}
    </div>
    {error && <p className="mb-3 text-sm text-rose-800" role="alert">{error}</p>}
    {!quote && !error && <p role="status" className="text-sm text-slate-600">{t('Đang chuẩn bị khoản thanh toán…', 'Preparing payment…')}</p>}
    {quote && <Form busy={busy} label={t('Xác nhận thanh toán', 'Confirm payment')} onSubmit={(form) => {
      void act('payment', {
        folioId: folio.id, reference: quote.reference, partial,
        ...(partial ? { amount: num(form, 'amount') } : {}), ...(quote.method ? {} : { method: str(form, 'method') }),
      }, () => setPartial(false));
    }}>
      <Field label={t('Số tiền thanh toán', 'Payment amount') + ' (' + quote.currency + ')'}>
        {partial ? <input autoFocus name="amount" className={inputClass + ' tabular-nums'} required type="number" step={1} min={1} max={quote.balance - 1} />
          : <span className="relative"><input name="amount" className={inputClass + ' bg-slate-50 pr-9 font-semibold tabular-nums'} readOnly value={quote.balance.toLocaleString(locale)} />
            <LockKeyhole size={14} className="pointer-events-none absolute right-3 top-2.5 text-slate-500" aria-hidden /></span>}
      </Field>
      <Field label={t('Tham chiếu giao dịch', 'Transaction reference')}>
        <input name="referenceNo" className={inputClass + ' bg-slate-50 font-mono tracking-wide'} readOnly value={quote.reference} />
      </Field>
      {quote.method
        ? <Field label={t('Phương thức thanh toán', 'Payment method')}><input name="paymentMethod" className={inputClass + ' bg-slate-50'} readOnly value={methodLabel(quote.method)} /></Field>
        : <Select name="method" label={t('Phương thức thanh toán', 'Payment method')} placeholder={t('Chọn phương thức đã nhận', 'Select the payment method received')}
          options={methods.map((method) => ({ id: method, name: methodLabel(method) }))} />}
      <label className="flex items-center gap-2 self-end py-2 text-sm text-maisonan-navy">
        <input type="checkbox" checked={partial} disabled={quote.balance < 2} onChange={(event) => setPartial(event.target.checked)} />
        {t('Thanh toán một phần', 'Partial payment')}
      </label>
    </Form>}
    {(error || quote) && <button type="button" className={secondaryClass + ' mt-3'} disabled={busy}
      onClick={() => { setPartial(false); setRefresh((value) => value + 1); }}>{t('Cập nhật khoản thu', 'Refresh payment details')}</button>}
  </Panel>;
}

