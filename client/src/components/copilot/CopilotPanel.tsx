import { useEffect, useRef, useState } from 'react';
import { Compass, Send, Sparkles, X } from 'lucide-react';
import { Language, translate } from '../../config/language';
import { maisonanApi } from '../../services/api';
import { CopilotResponse, LumiAction, ScopeParams } from '../../types/maisonan';

interface LumiPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onDecision: () => void;
  currentPage: string;
  scope: ScopeParams;
  language: Language;
  propertyName?: string;
}
type Message = { id: number } & ({ kind: 'USER'; text: string } | { kind: 'LUMI'; response: CopilotResponse });
type Decision = 'APPROVE' | 'REJECT';
function messageText(value: string) {
  return value.replace(/\x60{3}[\s\S]*?(?:\x60{3}|$)/g, '')
    .replace(/\b(?:GET|POST|PUT|PATCH|DELETE)\s+\/[^\s]+|\/?api\/[^\s]+|\b(?:ToolExecutions|AuditLogs)\b|\x60[^\x60]*\x60/g, '')
    .replace(/\{[\s\S]*\}|^\s*\[[\s\S]*\]\s*$|^\s*(?:SELECT|INSERT|UPDATE|DELETE|CREATE)\s+.*$/gim, '').trim();
}

function ActionCard({ action, language, onDecide }: { action: LumiAction; language: Language;
  onDecide: (decision: Decision, reason: string, key: string) => Promise<void> }) {
  const t = translate(language);
  const [decision, setDecision] = useState<Decision>();
  const [dismissed, setDismissed] = useState(false);
  const [key, setKey] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (dismissed) return null;
  const statuses = {
    PENDING: t('Chờ phê duyệt', 'Pending approval'), APPROVED: t('Đã phê duyệt', 'Approved'),
    EXECUTED: t('Đã thực hiện', 'Completed'), REJECTED: t('Đã hủy đề xuất', 'Proposal cancelled'),
    FAILED: t('Chưa thực hiện được', 'Could not complete'),
  };
  const canReview = action.canDecide && action.reviewConfigured;
  return <article className="rounded-xl border border-maisonan-line bg-white p-3 text-xs shadow-sm">
    <h3 className="font-bold text-maisonan-navy">{action.title}</h3>
    <dl className="my-2 space-y-1 text-slate-700">
      <div><dt className="inline font-semibold">{t('Áp dụng cho', 'Applies to')} · </dt><dd className="inline">{action.target}</dd></div>
      <div><dt className="inline font-semibold">{t('Tác động', 'Impact')} · </dt><dd className="inline">{action.impact}</dd></div>
    </dl>
    <p className="font-semibold text-[#805d15]" role="status">{statuses[action.status]}</p>
    {action.status === 'PENDING' && !decision && <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" disabled={!canReview} className="maisonan-primary rounded-lg px-2.5 py-1.5 disabled:opacity-50" onClick={() => setDecision('APPROVE')}>{t('Xác nhận thực hiện', 'Confirm action')}</button>
      <button type="button" className="rounded-lg border border-maisonan-line px-2.5 py-1.5" onClick={() => canReview ? setDecision('REJECT') : setDismissed(true)}>{t('Hủy bỏ', 'Cancel')}</button>
    </div>}
    {action.status === 'PENDING' && !canReview && <p className="mt-2 text-slate-600">{t('Cần người có quyền và mã phê duyệt cá nhân.', 'An authorized reviewer with a personal approval code is required.')}</p>}
    {decision && action.status === 'PENDING' && <form className="mt-2 space-y-2" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true); setFailed(false);
      try { await onDecide(decision, reason.trim(), key); setDecision(undefined); setReason(''); }
      catch { setFailed(true); }
      finally { setBusy(false); setKey(''); }
    }}>
      {decision === 'REJECT' && <label className="block">{t('Lý do hủy đề xuất', 'Reason for cancelling')}
        <input className="mt-1 w-full rounded border border-maisonan-line p-1.5" required maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
      </label>}
      <label className="block">{t('Mã phê duyệt cá nhân', 'Personal approval code')}
        <input className="mt-1 w-full rounded border border-maisonan-line p-1.5" required type="password" autoComplete="off" maxLength={512} value={key} onChange={(event) => setKey(event.target.value)} />
      </label>
      <div className="flex gap-2">
        <button disabled={busy} className="maisonan-primary rounded-lg px-2.5 py-1.5">{decision === 'APPROVE' ? t('Xác nhận thực hiện', 'Confirm action') : t('Xác nhận hủy', 'Confirm cancellation')}</button>
        <button type="button" disabled={busy} onClick={() => { setDecision(undefined); setKey(''); setFailed(false); }}>{t('Quay lại', 'Back')}</button>
      </div>
      {failed && <p role="alert" className="text-rose-800">{t('Chưa ghi nhận được quyết định. Kiểm tra mã phê duyệt rồi thử lại.', 'Your decision could not be saved. Check your approval code and try again.')}</p>}
    </form>}
  </article>;
}

export function LumiPanel({ isOpen, onClose, onDecision, currentPage, scope, language, propertyName }: LumiPanelProps) {
  const t = translate(language);
  const [brief, setBrief] = useState<CopilotResponse>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const nextId = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (!isOpen || loaded.current) return;
    let active = true;
    setLoading(true);
    setError(false);
    maisonanApi.queryCopilot(scope, currentPage, language)
      .then((response) => {
        if (!active) return;
        loaded.current = true;
        setBrief(response);
        setMessages([{ id: ++nextId.current, kind: 'LUMI', response }]);
      }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isOpen, currentPage, scope, language]);

  useEffect(() => { if (isOpen) closeButton.current?.focus({ preventScroll: true }); }, [isOpen]);
  useEffect(() => {
    if (messages.length > 1) end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, loading]);

  async function ask(question: string) {
    if (!question.trim() || loading) return;
    const safe = messageText(question);
    setMessages((previous) => [...previous, { id: ++nextId.current, kind: 'USER',
      text: safe || t('Câu hỏi của bạn', 'Your question') }]);
    setInput(''); setError(false); setLoading(true);
    try {
      const response = await maisonanApi.queryCopilot(scope, currentPage, language, question.trim());
      setMessages((previous) => [...previous, { id: ++nextId.current, kind: 'LUMI', response }]);
      if (response.proposals.length) onDecision();
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  async function decide(id: string, decision: Decision, reason: string, key: string) {
    const result = await maisonanApi.decideLumi(scope, id, decision, reason, key, language);
    setMessages((previous) => previous.map((message) => message.kind === 'USER' ? message : {
      ...message, response: { ...message.response, proposals: message.response.proposals.map((row) => row.id === id ? result : row) },
    }));
    onDecision();
  }

  return <aside id="lumi-assistant" role="region" aria-labelledby="lumi-title" aria-hidden={!isOpen} inert={!isOpen}
    onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
    className="maisonan-lumi-panel fixed bottom-20 right-4 z-50 flex flex-col overflow-hidden rounded-2xl border border-maisonan-line bg-white/95 backdrop-blur-md sm:right-6">
    <header className="flex h-16 shrink-0 items-center justify-between bg-maisonan-navy px-4 text-white">
      <div className="flex items-center gap-2.5">
        <div className="rounded-lg border border-maisonan-gold/60 bg-maisonan-gold/25 p-2"><Sparkles className="h-4 w-4 text-maisonan-champagne" /></div>
        <div><h2 id="lumi-title" className="text-sm font-bold text-maisonan-champagne">{t('Trợ lý Lumi', 'Lumi Assistant')}</h2>
          <div className="text-xs text-[#ebe1cd]">{brief?.pageLabel ?? t('Hỗ trợ vận hành', 'Hotel operations')}</div></div>
      </div>
      <button ref={closeButton} type="button" onClick={onClose} className="rounded-lg p-1.5 text-maisonan-champagne hover:bg-white/10" aria-label={t('Đóng Lumi', 'Close Lumi')}><X size={17} /></button>
    </header>
    <div className="flex items-center gap-1.5 border-b border-maisonan-line bg-maisonan-canvas px-4 py-2.5 text-xs font-semibold text-maisonan-navy">
      <Compass className="shrink-0 text-maisonan-gold" size={15} />{messageText(propertyName ?? brief?.contextLabel ?? t('Đang tải phạm vi', 'Loading scope'))}
    </div>
    <div role="log" aria-label={t('Cuộc trò chuyện', 'Conversation')} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
      {messages.map((message) => message.kind === 'USER'
        ? <p key={message.id} className="ml-7 whitespace-pre-line break-words rounded-xl bg-maisonan-navy p-3 text-sm text-white">{message.text}</p>
        : <section key={message.id} className="space-y-2 rounded-xl border border-maisonan-line bg-maisonan-canvas/65 p-3">
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">{message.response.answer}</p>
          {message.response.insights.map((item) => <article key={item.id} className="rounded-lg border border-maisonan-line bg-white p-2 text-xs">
            <h3 className="font-semibold text-maisonan-navy">{item.title}</h3><p className="mt-1 leading-relaxed text-slate-700">{item.detail}</p>
          </article>)}
          {message.response.proposals.map((action) => <ActionCard key={action.id} language={language} action={action} onDecide={(decision, reason, key) => decide(action.id, decision, reason, key)} />)}
        </section>)}
      {loading && <div role="status" className="flex items-center gap-2 text-xs text-slate-600">
        {t('Lumi đang kiểm tra số liệu…', 'Lumi is checking the details…')}
        <span aria-hidden="true" className="flex gap-1">{[0, 150, 300].map((delay) => <span key={delay} style={{ animationDelay: delay + 'ms' }}
          className="h-1.5 w-1.5 rounded-full bg-maisonan-gold motion-safe:animate-bounce" />)}</span>
      </div>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-2 text-xs text-rose-800">{t('Lumi chưa kiểm tra được số liệu. Bạn vui lòng thử lại.', 'Lumi could not check the details. Please try again.')}</p>}
      {brief && <div className="flex flex-wrap gap-1.5">
        {brief.suggestedPrompts.map((prompt) => <button key={prompt} disabled={loading} onClick={() => void ask(prompt)}
          className="rounded-full border border-maisonan-line p-2 text-left text-xs text-maisonan-navy hover:border-maisonan-gold disabled:opacity-50">{prompt}</button>)}
      </div>}
      <div ref={end} />
    </div>
    <form onSubmit={(event) => { event.preventDefault(); void ask(input); }} className="flex shrink-0 gap-2 border-t border-maisonan-line p-3">
      <input aria-label={t('Câu hỏi cho Lumi', 'Question for Lumi')} value={input} onChange={(event) => setInput(event.target.value)} maxLength={1000}
        placeholder={t('Hỏi Lumi về vận hành Aurelia Grand Saigon…', 'Ask Lumi about hotel operations…')} className="min-w-0 flex-1 rounded-lg border border-maisonan-line bg-maisonan-canvas px-3 py-2 text-xs outline-maisonan-gold" />
      <button type="submit" disabled={loading || !input.trim()} className="maisonan-primary rounded-lg bg-maisonan-navy p-2 text-white disabled:opacity-40" aria-label={t('Gửi câu hỏi', 'Send question')}><Send size={16} /></button>
    </form>
  </aside>;
}
