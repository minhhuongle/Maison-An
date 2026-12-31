import { useCallback, useEffect, useState } from 'react';
import { Crown, MessageCircle, Send, ShieldCheck } from 'lucide-react';
import { useLocale, useLanguage } from '../../config/language';
import { guestApi, GuestCatalog, GuestChat } from '../../services/guestApi';
import { Availability } from '../../types/experiences';
import { buttonClass, Field, Form, Input, inputClass, Panel, Select, str, useBusinessFormat } from '../business/BusinessControls';
import { ExperienceFields, experienceInput } from '../business/ExperiencesView';
import { GuestTouchpoint } from './GuestTouchpoint';
import { LanguageSwitcher } from '../layout/LanguageSwitcher';

const params = () => new URLSearchParams(window.location.search);
const callout = 'rounded-xl border border-maisonan-line bg-white p-4 text-sm text-maisonan-navy';
const replyStyle = 'max-w-[95%] whitespace-pre-wrap rounded-2xl bg-maisonan-canvas px-3 py-2 text-sm';

function GuestSurvey() {
  const { t, locale } = useLocale();
  const ticket = params().get('ticket') ?? '';
  const [data, setData] = useState<Awaited<ReturnType<typeof guestApi.survey>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    guestApi.survey(ticket).then((row) => { if (active) setData(row); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [ticket]);
  return <div className="space-y-3">
    <h1 className="text-2xl font-bold text-maisonan-navy">{data?.property || 'Aurelia'}</h1>
    {error && <p role="alert" className="text-sm text-rose-800">{t('Chưa thể mở hoặc lưu khảo sát. Vui lòng thử lại.', 'The survey could not be opened or saved. Please try again.')}</p>}
    {data && <Panel title={t('Trải nghiệm của bạn', 'Your experience')}>
      {data.submitted ? <p>{t('Cảm ơn bạn đã chia sẻ trải nghiệm với Aurelia.', 'Thank you for sharing your experience with Aurelia.')}</p> :
        <Form busy={busy} label={t('Gửi phản hồi', 'Send feedback')} onSubmit={async (form) => {
          setBusy(true); setError(false);
          try { setData(await guestApi.submitSurvey(ticket, Number(str(form, 'rating')), form.has('complaint'), str(form, 'comment'))); }
          catch { setError(true); } finally { setBusy(false); }
        }}>
          <Select name="rating" label={t('Điểm trải nghiệm', 'Experience rating')} options={[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((score) =>
            ({ id: String(score), name: score.toLocaleString(locale) + ' / 5' }))} />
          <Field label={t('Góp ý của bạn', 'Your comments')}><textarea name="comment" className={inputClass} rows={4} maxLength={3000} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="complaint" />{t('Tôi cần đội ngũ hỗ trợ', 'I need help from the property team')}</label>
        </Form>}
      {data.reviewUrl && <a href={data.reviewUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-semibold underline">
        {t('Chia sẻ đánh giá trung thực trên Google Maps', 'Share an honest review on Google Maps')}
      </a>}
    </Panel>}
  </div>;
}

function Concierge({ preview }: { preview: boolean }) {
  const { t, language } = useLocale();
  const { money } = useBusinessFormat();
  const [catalog, setCatalog] = useState<GuestCatalog>();
  const [propertyId, setProperty] = useState(() => params().get('property') ?? '');
  const [date, setDate] = useState('');
  const [bookingDate, setBookingDate] = useState('');
  const [availability, setAvailability] = useState<Availability>();
  const [reply, setReply] = useState<GuestChat>();
  const [messages, setMessages] = useState<{ question: string; response: GuestChat }[]>([]);
  const [action, setAction] = useState<GuestChat['action']>();
  const [guest, setGuest] = useState<{ name?: string; offer?: string }>({});
  const [challenge, setChallenge] = useState('');
  const [supportDraft, setSupportDraft] = useState('');
  const [formText, setFormText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ label: 'BOOKED' | 'SUPPORT'; value: string }>();
  const property = catalog?.properties.find((row) => row.id === propertyId) ?? catalog?.properties[0];
  const id = property?.id ?? '';
  const day = bookingDate || property?.today || '';

  useEffect(() => { guestApi.catalog().then(setCatalog).catch(() => setError('GENERAL')); }, []);
  useEffect(() => {
    if (!id) return;
    let active = true;
    const load = async () => {
      const current = preview ? {} : await guestApi.session(id);
      if (active) setGuest(current);
    };
    void load().catch(() => {});
    return () => { active = false; };
  }, [id, preview]);
  useEffect(() => {
    if (!id) return;
    let active = true;
    const greet = (initial = false) => void guestApi.chat(id, language, '', '', preview)
      .then((value) => { if (active) setReply(value); }).catch(() => { if (active && initial) setError('GENERAL'); });
    greet(true);
    const timer = guest.name && !preview ? window.setInterval(greet, 60_000) : undefined;
    return () => { active = false; window.clearInterval(timer); };
  }, [id, language, guest.name, preview]);
  useEffect(() => {
    if (!property?.title) return;
    document.title = property.title + ' · Aurelia';
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'description');
    meta.content = property.description;
    document.head.append(meta);
    return () => { meta.remove(); };
  }, [property?.title, property?.description, language]);

  const refresh = useCallback(async () => {
    if (!day || !id) return;
    try { setAvailability(await guestApi.availability(id, day)); }
    catch { setError('GENERAL'); }
  }, [id, day]);
  useEffect(() => { if (action === 'TEA' || action === 'POOL') void refresh(); }, [action, refresh]);

  async function run(work: () => Promise<void>) {
    setBusy(true); setError(''); setNotice(undefined);
    try { await work(); } catch (error) { setError(language === 'vi' ? (error as Error).message : 'GENERAL'); }
    finally { setBusy(false); }
  }
  async function ask(question: string) {
    if (!question.trim() || !id || busy) return;
    setFormText('');
    await run(async () => {
      const response = await guestApi.chat(id, language, question, date || property?.today, preview);
      setMessages((previous) => [...previous, { question, response }]);
      if (response.action) setAction(response.action);
    });
  }

  const buttons = [
    { id: 'TEA', label: t('Đặt trà chiều', 'Book afternoon tea') },
    { id: 'POOL', label: t('Đặt hồ bơi hoặc Cabana', 'Book pool or cabana') },
    { id: 'RATES', label: t('Xem giá phòng', 'View room rates') },
    { id: 'SUPPORT', label: t('Cần hỗ trợ', 'Need help') },
  ] as const;
  const choices = catalog?.properties.map(({ id, name }) => ({ id, name })) ?? [];
  const currentAvailability = availability?.day === day && availability.propertyId === id ? availability : undefined;
  const answer = (row: GuestChat) => <div className={replyStyle}><p>{row.answer}</p>
    {row.rates && <ul className="mt-2 space-y-1 border-t border-maisonan-line pt-2">{row.rates.map((rate) => <li key={rate.name} className="flex justify-between gap-2">
      <span>{rate.name}</span><strong>{money(rate.amount, rate.currency)}</strong></li>)}</ul>}
  </div>;
  return <>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="flex items-center gap-2 text-2xl font-bold text-maisonan-navy"><MessageCircle className="text-maisonan-gold" />Aurelia Concierge</h1>
        {preview && <p className="mt-1 text-sm text-slate-600">{t('Chế độ xem thử của đội ngũ', 'Staff preview mode')}</p>}</div>
      {guest.name && <button type="button" className="rounded-lg border border-maisonan-line px-3 py-2 text-sm" onClick={() => void run(async () => {
        await guestApi.signout(); setGuest({}); setMessages([]); setChallenge('');
      })}>{t('Đăng xuất', 'Sign out')}</button>}
    </div>
    {choices.length > 0 && <div className={callout}>
      <Select name="property" label={t('Cơ sở', 'Property')} value={id} onChange={(value) => {
        const next = params(); next.set('property', value); window.history.replaceState({}, '', '?' + next);
        setProperty(value); setDate(''); setBookingDate(''); setAvailability(undefined); setMessages([]); setReply(undefined); setChallenge(''); setSupportDraft('');
      }} options={choices} />
      {property?.description && <p className="mt-2 text-sm text-slate-700">{property.description}</p>}
      {property?.content && <details className="mt-2 text-sm"><summary className="cursor-pointer">{t('Thông tin cơ sở', 'Property Information')}</summary>
        <p className="mt-2 whitespace-pre-wrap">{property.content}</p></details>}
    </div>}
    {preview && <p className={callout}>{t('Bạn có thể thử trò chuyện và luồng đặt chỗ trên màn hình này.', 'Try the conversation and booking flow on this screen.')}</p>}
    {error && error !== 'CODE' && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{error === 'GENERAL' ? t('Chưa thể hoàn tất yêu cầu. Vui lòng thử lại.', 'Could not complete your request. Please try again.') : error}</p>}
    {reply && <div role="log" aria-label={t('Cuộc trò chuyện', 'Conversation')} className="space-y-2 rounded-xl border border-maisonan-line bg-white p-3">
      {answer(reply)}
      {reply.suggestions?.map((item) => <article key={item.kind} className="rounded-xl border border-maisonan-line bg-amber-50/40 p-3 text-sm text-maisonan-navy">
        <p>{item.message}</p>
        <button type="button" className={buttonClass + ' mt-2'} onClick={() => {
          setSupportDraft(item.kind === 'ANNIVERSARY' ? t('Vui lòng tư vấn Combo Kỷ niệm Riêng tư.', 'Please tell me about the Private Celebration Package.')
            : t('Vui lòng tư vấn bàn ăn tối hoặc dịch vụ thư giãn tối nay.', 'Please suggest dinner or an evening relaxation service.'));
          setAction('SUPPORT');
          setNotice(undefined);
        }}>
          {t('Trao đổi với đội ngũ', 'Ask the property team')}
        </button>
      </article>)}
      {messages.map((message, index) => <div key={index} className="space-y-2">
        <p className="ml-auto max-w-[88%] break-words rounded-xl bg-maisonan-navy px-3 py-2 text-sm text-white">{message.question}</p>{answer(message.response)}
      </div>)}
    </div>}
    {id && <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void ask(formText); }}>
      <input aria-label={t('Câu hỏi của bạn', 'Your question')} className={inputClass} value={formText} onChange={(event) => setFormText(event.target.value)} maxLength={500}
        placeholder={t('Nhắn cho Aurelia Concierge…', 'Message Aurelia Concierge…')} />
      <button type="submit" disabled={busy || !formText.trim()} className={buttonClass} aria-label={t('Gửi câu hỏi', 'Send question')}><Send size={16} /></button>
    </form>}
    {id && <section className="flex flex-wrap items-end gap-2">
      {buttons.map((button) => <button type="button" key={button.id} disabled={busy} className="rounded-full border border-maisonan-line bg-white px-3 py-2 text-xs font-semibold"
        onClick={() => {
          if (button.id === 'RATES') void ask(button.label);
          else { setAction(button.id); setNotice(undefined); }
        }}>{button.label}</button>)}
      {property && <label className="grid gap-1 text-xs">{t('Ngày nhận phòng', 'Check-in date')}<input type="date" className={inputClass} value={date || property.today} min={property.today} onChange={(event) => setDate(event.target.value)} /></label>}
    </section>}
    {!preview && action && !guest.name && <Panel title={t('Xác minh thông tin liên hệ', 'Verify your contact details')}>
      <p className="mb-3 text-sm text-slate-600">{catalog?.verificationAvailable
        ? t('Nhập email, số điện thoại hoặc mã đặt chỗ để nhận mã xác minh.', 'Enter an email, phone number or reservation reference to receive a verification code.')
        : t('Xác minh trực tuyến tạm thời chưa khả dụng. Vui lòng liên hệ cơ sở.', 'Online verification is currently unavailable. Please contact the property.')}</p>
      {catalog?.verificationAvailable && (challenge ? <Form busy={busy} label={t('Xác minh', 'Verify')} onSubmit={(form) =>
        void run(async () => {
          const value = await guestApi.verify(challenge, str(form, 'code'));
          if (!value.verified) { setError('CODE'); return; }
          setGuest(value); setChallenge('');
        })}>
        <Input name="code" label={t('Mã xác minh', 'Verification code')} maxLength={6} />
        <button type="button" className="text-left text-sm underline" onClick={() => setChallenge('')}>{t('Dùng thông tin khác', 'Use a different contact')}</button>
      </Form> : <Form busy={busy} label={t('Gửi mã xác minh', 'Send verification code')} onSubmit={(form) =>
        void run(async () => setChallenge((await guestApi.challenge(id, str(form, 'lookup'), str(form, 'name'), language)).id))}>
        <Input name="lookup" label={t('Email, điện thoại hoặc mã đặt chỗ', 'Email, phone or reservation reference')} maxLength={150} />
        <Input name="name" label={t('Tên của bạn nếu là khách mới', 'Your name if this is your first visit')} maxLength={120} required={false} />
      </Form>)}
      {error === 'CODE' && <p role="alert" className="mt-2 text-sm text-rose-800">{t('Mã sai hoặc đã hết hạn.', 'The code is invalid or has expired.')}</p>}
    </Panel>}
    {guest.offer && <div className={callout}><ShieldCheck className="mb-1 text-emerald-800" size={18} />
      {t('Ưu đãi quay lại 10%', '10% return offer')} <strong>{guest.offer}</strong></div>}
    {id && property && (preview || guest.name) && (action === 'TEA' || action === 'POOL') && <Panel title={action === 'TEA' ? t('Đặt trà chiều', 'Book afternoon tea') : t('Đặt hồ bơi hoặc Cabana', 'Book pool or cabana')}>
      <Form key={action + id} busy={busy} submitDisabled={!currentAvailability} label={t('Xác nhận đặt chỗ', 'Confirm booking')} onSubmit={(form) => void run(async () => {
        if (preview) { setNotice({ label: 'BOOKED', value: t('Lượt đặt thử', 'Preview booking') }); return; }
        const value = await guestApi.reserve({ propertyId: id, ...experienceInput(form) });
        setNotice({ label: 'BOOKED', value: value.reference.slice(0, 12) + ' · ' + money(value.amount, value.currency) +
          (value.amount > 0 ? ' · ' + t('Thanh toán tại cơ sở', 'Pay at the property') : '') });
        await refresh();
      })}>
        <ExperienceFields key={action + id} packages={catalog?.packages ?? []} mode={action} day={day} onDay={setBookingDate}
          minimumDay={property.today} availability={currentAvailability} onCheck={() => void refresh()} busy={busy} />
      </Form>
    </Panel>}
    {id && action === 'SUPPORT' && (preview || guest.name) && <Panel title={t('Yêu cầu hỗ trợ', 'Request assistance')}>
      <Form busy={busy} label={t('Gửi yêu cầu', 'Send request')} onSubmit={(form) => void run(async () => {
        const value = preview ? { reference: t('Yêu cầu thử', 'Preview request') } : await guestApi.support(id, str(form, 'message'));
        setNotice({ label: 'SUPPORT', value: value.reference.slice(0, 12) });
      })}><Field label={t('Bạn cần hỗ trợ gì?', 'What can we help with?')}><textarea name="message" className={inputClass} rows={3} maxLength={500} value={supportDraft} onChange={(event) => setSupportDraft(event.target.value)} required /></Field></Form>
    </Panel>}
    {notice && <p key={notice.value} role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
      {notice.label === 'BOOKED' ? t('Đã giữ chỗ', 'Booking confirmed') : t('Đã chuyển yêu cầu cho cơ sở', 'Your request was sent to the property')} · {notice.value}
    </p>}
  </>;
}

export function GuestPortal() {
  const { language, setLanguage } = useLanguage();
  const preview = params().get('preview') === '1';
  return <main className="min-h-dvh bg-maisonan-canvas px-4 py-5 sm:px-8">
    <div className="mx-auto max-w-2xl space-y-4">
      <header className="flex items-center justify-between border-b border-maisonan-line pb-3">
        <span className="flex items-center gap-2 text-sm font-bold tracking-[0.16em] text-maisonan-navy"><Crown className="text-maisonan-gold" size={17} /> AURELIA</span>
        <LanguageSwitcher language={language} onChange={setLanguage} />
      </header>
      {window.location.pathname === '/guest/feedback' ? <GuestSurvey /> : window.location.pathname === '/guest/service'
        ? <GuestTouchpoint preview={preview} token={params().get('token') ?? ''} /> : <Concierge preview={preview} />}
    </div>
  </main>;
}
