import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Clock3, Workflow } from 'lucide-react';
import { Language, translate } from '../../config/language';
import { maisonanApi } from '../../services/api';
import { TeaCoveragePanel } from './TeaCoveragePanel';
import { ScopeParams } from '../../types/maisonan';
import { AutomationData, PayrollDraft, PayrollPolicy, policyKeys, WorkforceData } from '../../types/automation';

type Labels = [string, string];
const ruleLabels: Record<string, Labels> = {
  PAYROLL: ['Tính lương tự động', 'Automated payroll'],
  ROOM_ASSIGNMENT: ['Gán phòng đã nghiệm thu', 'Assign inspected rooms'],
  TURNOVER: ['Điều phối dọn phòng sau trả phòng', 'Assign checkout cleaning'],
  OTA_STOP_SELL: ['Đóng/mở bán Booking.com và Agoda', 'Close/reopen Booking.com and Agoda sales'],
  GUEST_ESCALATION: ['Chuyển cấp yêu cầu quá 15 phút', 'Escalate requests after 15 minutes'],
  RECEIVABLES: ['Nhắc thu công nợ', 'Receivables reminders'],
  PRICING: ['Đề xuất tăng/giảm giá chờ duyệt', 'Draft rate changes for approval'],
  STOCK: ['Đề xuất bổ sung khi chạm tồn tối thiểu', 'Draft replenishment at minimum stock'],
  TEA_STAFF_COVERAGE: ['Đề xuất điều chuyển giờ cao điểm Trà chiều', 'Suggest peak-hour Afternoon Tea coverage'],
  REFUNDS: ['Giữ hoàn tiền bất thường để chờ duyệt', 'Hold unusual refunds for approval'],
};
const policyLabels: Record<keyof PayrollPolicy, Labels> = {
  monthlyBase: ['Lương cơ bản tháng', 'Monthly base pay'],
  standardMinutes: ['Phút công chuẩn mỗi tháng', 'Standard minutes per month'],
  shiftMinutes: ['Phút công chuẩn mỗi ngày', 'Standard minutes per day'],
  overtimePct: ['Hệ số tăng ca (%)', 'Overtime pay (%)'],
  nightPct: ['Phụ cấp ca đêm (%)', 'Night premium (%)'],
  roomBonus: ['Thưởng mỗi phòng đạt chuẩn', 'Bonus per inspected room'],
  upsellPct: ['Hoa hồng bán thêm (%)', 'Upsell commission (%)'],
  insurance: ['Khấu trừ BHXH', 'Insurance deduction'],
  tax: ['Khấu trừ thuế', 'Tax deduction'],
};
const inputClass = 'min-w-0 rounded-lg border border-maisonan-line bg-white px-2.5 py-2 text-sm';
const primary = 'maisonan-primary rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50';
const card = 'maisonan-surface space-y-3 p-4 sm:p-5';
const currency = (value: number, code: string, language: Language) => code === 'VND'
  ? value.toLocaleString(language) + (language === 'vi' ? ' VNĐ' : ' VND')
  : new Intl.NumberFormat(language, { style: 'currency', currency: code }).format(value);
const time = (value: string, language: Language) => new Intl.DateTimeFormat(language, {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Bangkok',
}).format(new Date(value));

export function AutomationCenter({ scope, language, onRecommendations }: { scope: ScopeParams; language: Language; onRecommendations: () => void }) {
  const t = translate(language);
  const [data, setData] = useState<AutomationData>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState<{ id: string; choice: 'APPROVE' | 'REJECT' }>();
  const [credential, setCredential] = useState('');
  const refresh = useCallback(async () => setData(await maisonanApi.getAutomation(scope)), [scope]);
  useEffect(() => {
    let active = true;
    const load = () => { void maisonanApi.getAutomation(scope).then((result) => { if (active) setData(result); })
      .catch((error: Error) => { if (active) setError(error.message); }); };
    load();
    const interval = window.setInterval(load, 10_000);
    return () => { active = false; window.clearInterval(interval); };
  }, [scope]);

  async function act(work: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await work(); await refresh(); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }

  return <div className="space-y-4">
    <h1 className="flex items-center gap-2 text-2xl font-bold text-maisonan-navy"><Workflow size={22} />{t('Trung tâm Tự động hóa', 'Automation Center')}</h1>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
    <TeaCoveragePanel scope={scope} />
    {!data ? <p role="status">{t('Đang tải quy tắc…', 'Loading rules…')}</p> : <>
      <div className="grid gap-4 xl:grid-cols-2">
        {data.properties.map((property) => <section key={property.id} className={card}>
          <h2 className="font-bold text-maisonan-navy">{property.name}</h2>
          <div className="divide-y divide-maisonan-line">
            {property.rules.map(({ rule, enabled }) => <label key={rule} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>{t(...ruleLabels[rule])}</span>
              <span className="flex items-center gap-2 text-xs font-semibold"><span>{enabled ? t('Bật', 'On') : t('Tắt', 'Off')}</span>
                <input type="checkbox" role="switch" checked={enabled} disabled={!data.manage || busy}
                  className="h-4 w-4 accent-maisonan-gold" onChange={(event) => {
                    const enabled = event.target.checked;
                    void act(() => maisonanApi.setAutomationRule(scope, { propertyId: property.id, rule, enabled }));
                  }} />
              </span>
            </label>)}
          </div>
        </section>)}
      </div>
      <section className={card}>
        <h2 className="font-bold text-maisonan-navy">{t('Hàng đợi phê duyệt', 'Approval queue')}</h2>
        <button type="button" onClick={onRecommendations} className="rounded-lg border border-maisonan-line px-3 py-2 text-sm font-semibold">
          {t('Xem đề xuất giá và nhập kho', 'View rate and replenishment proposals')}
        </button>
        {data.approvals.map((row) => <article key={row.id} className="space-y-2 rounded-lg border border-maisonan-line p-3 text-sm">
          <h3 className="font-semibold">{t('Hoàn tiền', 'Refund')} · {row.folioNumber} · {currency(row.input.amount, row.currency, language)}</h3>
          <p>{row.requestedBy} · {row.input.reason}</p>
          {row.status === 'PENDING' && <>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} className={primary} onClick={() => setDecision({ id: row.id, choice: 'APPROVE' })}>{t('Phê duyệt', 'Approve')}</button>
              <button type="button" disabled={busy} className="rounded-lg border border-maisonan-line px-3" onClick={() => setDecision({ id: row.id, choice: 'REJECT' })}>{t('Từ chối', 'Reject')}</button>
            </div>
            {decision?.id === row.id && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
              event.preventDefault();
              void act(async () => {
                await maisonanApi.decideRefund(scope, { id: row.id, decision: decision.choice }, credential);
                setDecision(undefined); setCredential('');
              });
            }}>
              <label className="grid gap-1">{t('Mã phê duyệt cá nhân', 'Personal approval code')}
                <input type="password" required maxLength={512} autoComplete="off" className={inputClass} value={credential} onChange={(event) => setCredential(event.target.value)} />
              </label>
              <button className={primary} disabled={busy}>{decision.choice === 'APPROVE' ? t('Xác nhận hoàn tiền', 'Confirm refund') : t('Xác nhận từ chối', 'Confirm rejection')}</button>
              <button type="button" className="p-2" onClick={() => { setDecision(undefined); setCredential(''); }}>{t('Hủy', 'Cancel')}</button>
            </form>}
          </>}
          {row.status !== 'PENDING' && <p className="text-slate-600">{row.status === 'APPROVED' ? t('Đã duyệt', 'Approved') : t('Đã từ chối', 'Rejected')} · {row.reviewer}</p>}
        </article>)}
      </section>
      {data.receivables.length > 0 && <section className={card}>
        <h2 className="font-bold text-maisonan-navy">{t('Công nợ quá hạn', 'Overdue receivables')}</h2>
        {data.receivables.map((row) => <div key={row.folioId} className="rounded-lg border border-maisonan-line p-3 text-sm">
          <strong>{row.folioNumber} · {row.guestName}</strong> · {currency(row.balance, row.currency, language)}
        </div>)}
      </section>}
      <section className={card}>
        <h2 className="font-bold text-maisonan-navy">{t('Nhật ký thực thi', 'Execution history')}</h2>
        {!data.logs.length && <p className="text-sm text-slate-600">{t('Chưa có hoạt động trong phạm vi đã chọn.', 'There is no activity in this scope yet.')}</p>}
        <ul className="divide-y divide-maisonan-line">
          {data.logs.map((log) => <li key={log.id} className="grid gap-1 py-2 text-sm sm:grid-cols-[1fr_auto]">
            <div><p className="font-semibold">{t(...ruleLabels[log.rule])} · {data.properties.find((property) => property.id === log.propertyId)?.name}</p><p className="text-slate-700">{log.description}</p></div>
            <div className="text-xs text-slate-600">{time(log.at, language)} · {{ DONE: t('Hoàn tất', 'Completed'), WAITING: t('Đang chờ', 'Waiting'), FAILED: t('Gặp lỗi', 'Failed') }[log.status]}</div>
          </li>)}
        </ul>
      </section>
    </>}
  </div>;
}

function DraftView({ draft, language, showTotals }: { draft: PayrollDraft; language: Language; showTotals: boolean }) {
  const t = translate(language);
  const money = (value: number) => currency(value, draft.currency, language);
  const headers = [
    t('Nhân viên', 'Employee'), t('Ngày công', 'Days'), t('Giờ công', 'Regular hours'), t('Tăng ca / đêm (giờ)', 'OT / night (hours)'),
    t('Phòng đạt / bán thêm', 'Inspected / upsell'), t('Lương công', 'Base pay'), t('Tiền OT / đêm', 'OT / night pay'),
    t('Thưởng năng suất', 'Productivity'), t('Phí phục vụ', 'Service charge'), t('BHXH / thuế', 'Insurance / tax'),
    t('Tổng thu nhập', 'Gross pay'), t('Thực nhận', 'Take-home'),
  ];
  return <>
    {showTotals && <p className="text-sm">{t('Thực thu', 'Net receipts')} · {money(draft.revenue)}　{t('Quỹ phí phục vụ 5%', '5% service charge pool')} · {money(draft.pool)}</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[70rem] text-left text-xs">
      <thead className="bg-maisonan-canvas"><tr>{headers.map((head) => <th key={head} className="p-2">{head}</th>)}</tr></thead>
      <tbody>{draft.rows.map((row) => <tr key={row.userId} className="border-b border-maisonan-line">
        {[row.name, row.workDays, (row.regular / 60).toLocaleString(language, { maximumFractionDigits: 2 }),
          [row.overtime, row.night].map((minutes) => (minutes / 60).toLocaleString(language, { maximumFractionDigits: 2 })).join(' / '),
          row.rooms + ' / ' + money(row.upsell), money(row.base), money(row.overtimePay) + ' / ' + money(row.nightPay),
          money(row.productivity), money(row.serviceCharge), money(row.insurance) + ' / ' + money(row.tax), money(row.gross), money(row.net),
        ].map((value, index) => <td key={index} className="p-2">{value}</td>)}
      </tr>)}</tbody>
    </table></div>
  </>;
}

export function WorkforceView({ scope, language }: { scope: ScopeParams; language: Language }) {
  const t = translate(language);
  const [data, setData] = useState<WorkforceData>();
  const [propertyId, setPropertyId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [payrollPeriod, setPayrollPeriod] = useState('');
  const [floorId, setFloorId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void maisonanApi.getWorkforce(scope).then((value) => {
      if (!active) return;
      setData(value); setPropertyId(value.propertyId ?? value.properties[0]?.id ?? '');
    }).catch((error: Error) => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [scope]);

  async function act(action: Parameters<typeof maisonanApi.workforceAction>[1], input: object) {
    setBusy(true); setError(''); setNotice(false);
    try { await maisonanApi.workforceAction(scope, action, input); setData(await maisonanApi.getWorkforce(scope)); setNotice(true); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }

  const period = payrollPeriod || data?.period || '';
  const employees = data?.roster.filter((row) => row.assignment.propertyId === propertyId) ?? [];
  const reviewLabels: Record<string, string> = {
    MISSING: t('Thiếu chấm công', 'Attendance missing'), OPEN_SHIFT: t('Ca chưa kết thúc', 'Open shift'),
    MISSING_POLICY: t('Thiếu định mức lương', 'Pay policy missing'), NEW_EMPLOYEE: t('Nhân viên mới', 'New employee'),
    INACTIVE_ACCOUNT: t('Tài khoản đã ngừng hoạt động', 'Inactive account'),
    EARNINGS_REVIEW: t('Có khoản thưởng cần đối soát với chấm công', 'Earnings require attendance review'),
    NO_WORK: t('Đã xác nhận không phát sinh công', 'No work confirmed'),
    UNPAID_LEAVE: t('Đã xác nhận nghỉ không lương', 'Unpaid leave confirmed'),
    EXITED: t('Đã xác nhận nghỉ việc và không phát sinh công', 'Departure and no work confirmed'),
  };
  const userId = staffId || employees[0]?.id || '';
  const policy = data?.policies.find((row) => row.key === propertyId + '/' + userId);
  const active = data?.shifts.find((shift) => !shift.end);
  const parse = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); return new FormData(event.currentTarget); };
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold text-maisonan-navy">{t('Nhân sự & Tính lương', 'Workforce & Payroll')}</h1>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-800">{t('Đã lưu thay đổi.', 'Changes saved.')}</p>}
    <TeaCoveragePanel scope={scope} showPlanning />
    {!data ? <p>{t('Đang tải dữ liệu nhân sự…', 'Loading workforce data…')}</p> : <>
      {data.propertyId && <section className={card}>
        <h2 className="flex items-center gap-2 font-bold"><Clock3 size={16} />{t('Chấm công của tôi', 'My time clock')}</h2>
        <div className="flex flex-wrap items-end gap-2">
          {!active && <label className="grid gap-1 text-sm">{t('Tầng phụ trách', 'Assigned floor')}
            <select className={inputClass} value={floorId} onChange={(event) => setFloorId(event.target.value)}>
              <option value="">{t('Không chọn tầng', 'No floor selected')}</option>
              {data.floors.filter((floor) => floor.propertyId === data.propertyId).map((floor) => <option key={floor.id} value={floor.id}>{floor.name}</option>)}
            </select>
          </label>}
          <button type="button" className={primary} disabled={busy} onClick={() => void act('punch', { action: active ? 'OUT' : 'IN', floorId })}>
            {active ? t('Chấm công ra ca', 'Clock out') : t('Chấm công vào ca', 'Clock in')}
          </button>
        </div>
        <ul className="space-y-1 text-sm">{data.shifts.slice(0, 5).map((shift) => <li key={shift.id}>{time(shift.start, language)} → {shift.end ? time(shift.end, language) : t('Đang trong ca', 'On duty')}</li>)}</ul>
      </section>}
      {data.manage && <section className={card}>
        <h2 className="font-bold">{t('Thiết lập kỳ lương', 'Payroll setup')}</h2>
        <div className="flex flex-wrap gap-2">
          <label className="grid gap-1 text-sm">{t('Cơ sở', 'Property')}
            <select className={inputClass} value={propertyId} onChange={(event) => { setPropertyId(event.target.value); setStaffId(''); }}>
              {data.properties.map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">{t('Nhân viên', 'Employee')}
            <select className={inputClass} value={userId} onChange={(event) => setStaffId(event.target.value)}>
              {!employees.length && <option value="">{t('Chưa có nhân viên', 'No employees assigned')}</option>}
              {employees.map((row) => <option key={row.id} value={row.id}>{row.fullName}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">{t('Kỳ lương', 'Payroll period')}
            <input className={inputClass} type="month" max={data.period} value={period} onChange={(e) => setPayrollPeriod(e.target.value)} />
          </label>
        </div>
        {userId && <>
          <details><summary className="cursor-pointer text-sm font-semibold">{t('Mức lương, phụ cấp và khấu trừ', 'Pay, premiums and deductions')}</summary>
            <form key={JSON.stringify([propertyId, userId, policy])} className="mt-2 grid gap-2 sm:grid-cols-3" onSubmit={(event) => {
              const fields = parse(event);
              void act('policy', { propertyId, userId, ...Object.fromEntries(policyKeys.map((key) => [key, Number(fields.get(key))])) });
            }}>
              {policyKeys.map((key) => <label key={key} className="grid gap-1 text-sm">{t(...policyLabels[key])}
                <input name={key} type="number" min={key === 'shiftMinutes' || key === 'standardMinutes' ? 1 : 0} required defaultValue={policy?.[key]} className={inputClass} />
              </label>)}
              <button className={primary} disabled={busy}>{t('Lưu định mức', 'Save payroll policy')}</button>
            </form>
          </details>
          <details id="payroll-correct-shift"><summary className="cursor-pointer text-sm font-semibold">{t('Bổ sung hoặc sửa giờ công (UTC+7)', 'Add or correct a shift (UTC+7)')}</summary>
            <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(event) => {
              const fields = parse(event);
              void act('shift', { propertyId, userId, start: String(fields.get('start')) + '+07:00', end: String(fields.get('end')) + '+07:00' });
            }}>
              <label className="grid gap-1 text-sm">{t('Giờ vào', 'Clock-in time')}<input className={inputClass} name="start" type="datetime-local" required /></label>
              <label className="grid gap-1 text-sm">{t('Giờ ra', 'Clock-out time')}<input className={inputClass} name="end" type="datetime-local" required /></label>
              <button className={primary} disabled={busy}>{t('Lưu giờ công', 'Save shift')}</button>
            </form>
          </details>
          {data.upsellItems.some((row) => row.propertyId === propertyId) && <details><summary className="cursor-pointer text-sm font-semibold">{t('Ghi nhận bán thêm cho lễ tân', 'Attribute front desk upsell')}</summary>
            <form className="mt-2 flex flex-wrap gap-2" onSubmit={(event) => {
              const fields = parse(event);
              void act('upsell', { propertyId, userId, itemId: fields.get('itemId') });
            }}>
              <select aria-label={t('Khoản bán thêm', 'Upsell charge')} className={inputClass} name="itemId" required>
                {data.upsellItems.filter((row) => row.propertyId === propertyId).map((item) => <option key={item.id} value={item.id}>{item.label} · {item.amount.toLocaleString(language)}</option>)}
              </select>
              <button className={primary} disabled={busy}>{t('Ghi nhận', 'Record')}</button>
            </form>
          </details>}
        </>}
        <button type="button" disabled={busy || !propertyId || !period} className={primary} onClick={() => void act('run', { propertyId, period })}>
          {t('Tính lại bảng lương', 'Recalculate payroll')} · {period}
        </button>
      </section>}
      {data.drafts.map((draft) => <section key={draft.id} className={card}>
        <h2 className="font-bold">{t('Bảng lương', 'Payroll')} · {draft.period} · {data.properties.find((property) => property.id === draft.propertyId)?.name}</h2>
        <p className="text-sm">{draft.accountant ? t('Quản lý và kế toán đã duyệt', 'Approved by management and accounting')
          : draft.manager ? t('Chờ kế toán duyệt', 'Awaiting accounting approval')
          : draft.attendanceLockedAt ? t('Đã khóa chấm công · Chờ quản lý duyệt', 'Attendance locked · Awaiting management approval')
          : draft.period === data.period ? t('Kỳ đang diễn ra · Lương tạm tính', 'Open period · Estimated pay')
          : t('Chờ rà soát và khóa chấm công', 'Attendance review and close pending')}</p>
        {draft.attendanceReview?.length ? <ul className="space-y-2 text-sm">
          {draft.attendanceReview.map((row) => <li key={row.userId}>
            <span className={row.blocksApproval ? 'text-rose-800' : 'text-slate-700'}>{row.name} · {reviewLabels[row.status]}</span>
            {data.manage && !draft.attendanceLockedAt && ['MISSING', 'NEW_EMPLOYEE', 'INACTIVE_ACCOUNT'].includes(row.status) && <>
              <button type="button" className="ml-2 underline" onClick={() => {
                setPropertyId(draft.propertyId); setStaffId(row.userId); setPayrollPeriod(draft.period);
                document.querySelector<HTMLDetailsElement>('#payroll-correct-shift')?.setAttribute('open', '');
                document.querySelector<HTMLInputElement>('#payroll-correct-shift input')?.focus();
              }} disabled={!data.roster.some((employee) => employee.id === row.userId)}>{t('Bổ sung ca', 'Add shift')}</button>
              <form className="mt-1 flex flex-wrap gap-2" onSubmit={(event) => {
                const fields = parse(event);
                void act('confirm-attendance', { propertyId: draft.propertyId, period: draft.period, userId: row.userId,
                  status: fields.get('status'), reason: fields.get('reason') });
              }}>
                <select name="status" className={inputClass} aria-label={t('Trạng thái chấm công', 'Attendance status')}>
                  <option value="NO_WORK">{t('Không phát sinh công', 'No work')}</option>
                  <option value="UNPAID_LEAVE">{t('Nghỉ không lương', 'Unpaid leave')}</option>
                  <option value="EXITED">{t('Nghỉ việc, không phát sinh công', 'Departed without work')}</option>
                </select>
                <input name="reason" required maxLength={300} className={inputClass} aria-label={t('Lý do', 'Reason')} placeholder={t('Lý do', 'Reason')} />
                <button disabled={busy} className={primary}>{t('Xác nhận', 'Confirm')}</button>
              </form>
            </>}
          </li>)}
        </ul> : null}
        <DraftView draft={draft} language={language} showTotals={data.manage || data.finance} />
        {data.manage && !draft.manager && draft.period < data.period && !draft.attendanceLockedAt &&
          <button type="button" disabled={busy || Boolean(draft.attendanceReview?.some((row) => row.blocksApproval))}
            className={primary} onClick={() => void act('lock-attendance', { propertyId: draft.propertyId, period: draft.period })}>{t('Khóa chấm công', 'Lock attendance')}</button>}
        {data.manage && !draft.manager && draft.attendanceLockedAt &&
          <button type="button" disabled={busy} className="mr-2 underline" onClick={() => void act('reopen-attendance', { id: draft.id })}>{t('Mở lại chấm công', 'Reopen attendance')}</button>}
        {((data.manage && draft.attendanceLockedAt && !draft.manager) || (data.finance && draft.manager && !draft.accountant)) &&
          <button type="button" disabled={busy} className={primary} onClick={() => void act('approve', { id: draft.id })}>{t('Phê duyệt bảng lương', 'Approve payroll')}</button>}
      </section>)}
      {!data.drafts.length && <section className={card}><p className="text-sm">{t('Chưa có bảng lương trong phạm vi này.', 'No payroll drafts in this scope.')}</p></section>}
    </>}
  </div>;
}
