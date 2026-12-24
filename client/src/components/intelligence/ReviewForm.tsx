import { LocaleText, useLocale } from '../../config/language';
import { useState } from 'react';
import { Decision, IntelligenceProposal } from '../../types/intelligence';
import { buttonClass, Field, inputClass, secondaryClass, when } from '../business/BusinessControls';

type ReviewProps = {
  heading: string;
  confirmText: string;
  reasonRequired: boolean;
  onConfirm: (reason: string, key: string) => Promise<void>;
  onCancel: () => void;
};
export function ReviewForm({ heading, confirmText, reasonRequired, onConfirm, onCancel }: ReviewProps) {
  const { text } = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <form className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3" onSubmit={async (event) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const input = new FormData(form);
    const keyInput = form.elements.namedItem('reviewKey') as HTMLInputElement;
    keyInput.value = '';
    setBusy(true);
    setError('');
    try {
      await onConfirm(String(input.get('reason') ?? '').trim(), String(input.get('reviewKey') ?? ''));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }}>
    <div className="text-sm font-semibold text-[#14213D]">{text(heading)}</div>
    {error && <p className="text-xs text-rose-700" role="alert">{text(error)}</p>}
    <Field label={text(reasonRequired ? 'Ghi chú bắt buộc' : 'Ghi chú phê duyệt')}>
      <textarea className={inputClass} name="reason" maxLength={500} rows={2} required={reasonRequired} disabled={busy} />
    </Field>
    <Field label="Mã phê duyệt cá nhân">
      <input className={inputClass} name="reviewKey" minLength={16} maxLength={512} type="password" autoComplete="off" required disabled={busy} />
    </Field>
    <div className="flex flex-wrap gap-2">
      <button className={buttonClass} disabled={busy}>{text(busy ? 'Đang xử lý…' : confirmText)}</button>
      <button type="button" className={secondaryClass} onClick={onCancel} disabled={busy}><LocaleText vi={"Hủy"} en={"Cancel"} /></button>
    </div>
  </form>;
}

export const proposalStatus = {
  PENDING: 'Chờ phê duyệt', APPROVED: 'Đã phê duyệt', EXECUTED: 'Đã thực thi', REJECTED: 'Đã từ chối', FAILED: 'Thực thi lỗi',
};
export const toolMode = { READ: 'Đọc', DRAFT: 'Soạn nháp', APPROVED_WRITE: 'Ghi sau phê duyệt' };
export const toolStatus = { READY: 'Sẵn sàng', SUCCESS: 'Thành công', FAILED: 'Có lỗi' };

export function ProposalCard({ proposal, property, onDecide }: {
  proposal: IntelligenceProposal; property?: string;
  onDecide: (proposalId: string, decision: Decision, reason: string, key: string) => Promise<void>;
}) {
  const { text } = useLocale();
  const [choice, setChoice] = useState<Decision>();
  return <article className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
    <div className="flex flex-wrap items-baseline justify-between gap-1">
      <h3 className="font-semibold text-[#14213D]">{proposal.title}</h3>
      <span className={proposal.status === 'FAILED' ? 'text-xs text-rose-700' : 'text-xs text-slate-500'}>{text(proposalStatus[proposal.status])}</span>
    </div>
    {property && <div className="text-xs text-slate-500">{property}</div>}
    <p>{proposal.detail}</p>
    {proposal.status === 'PENDING' && <div className="space-y-1 text-xs">
      <div className="text-slate-600"><LocaleText vi={"Công cụ dự kiến"} en={"Planned operation"} /></div>
      <code className="break-all text-[#14213D]">{proposal.plannedApi}</code>
    </div>}
    {proposal.review && <p className="text-xs text-slate-600">{proposal.review.by} · {when(proposal.review.at)}{proposal.review.reason && ` · ${proposal.review.reason}`}</p>}
    {proposal.result && <p className="text-xs font-medium">{proposal.result}</p>}
    {proposal.toolExecutions.length > 0 && <ul className="space-y-1 text-xs text-slate-600">{proposal.toolExecutions.map((tool) => <li key={tool.id}><code className="break-all">{tool.api}</code> · {toolStatus[tool.status]}</li>)}</ul>}
    {proposal.status === 'PENDING' && <>
      {!choice && <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} disabled={!proposal.canDecide || !proposal.reviewConfigured} onClick={() => setChoice('APPROVE')}><LocaleText vi={"Phê duyệt"} en={"Approve"} /></button>
        <button type="button" className={secondaryClass} disabled={!proposal.canDecide || !proposal.reviewConfigured} onClick={() => setChoice('REJECT')}><LocaleText vi={"Từ chối"} en={"Reject"} /></button>
      </div>}
      {!proposal.canDecide && <p className="text-xs text-slate-600"><LocaleText vi={"Đề xuất cần người có quyền duyệt tại cơ sở."} en={"An authorized reviewer from this property is required."} /></p>}
      {proposal.canDecide && !proposal.reviewConfigured && <p className="text-xs text-amber-800"><LocaleText vi={"Cần cấu hình mã phê duyệt cá nhân cho tài khoản này."} en={"Set a personal approval code for this account."} /></p>}
      {choice && proposal.canDecide && proposal.reviewConfigured && <ReviewForm
        key={choice}
        heading={choice === 'APPROVE' ? 'Xác nhận phê duyệt đề xuất' : 'Xác nhận từ chối đề xuất'}
        confirmText={choice === 'REJECT' ? 'Xác nhận từ chối' : proposal.action.kind === 'PURCHASE_REQUEST' ? 'Phê duyệt phiếu đề xuất' : 'Phê duyệt và thực thi'}
        reasonRequired={choice === 'REJECT'}
        onCancel={() => setChoice(undefined)}
        onConfirm={async (reason, key) => {
          await onDecide(proposal.id, choice, reason, key);
          setChoice(undefined);
        }}
      />}
    </>}
  </article>;
}

