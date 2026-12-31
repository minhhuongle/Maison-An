import { identity } from '../../config/identity';
import { useLocale } from '../../config/language';
import { FormEvent, useState } from 'react';
import { Building2, Check, Crown, Loader2 } from 'lucide-react';
import { AuthenticatedUser, AuthError, authApi, SetupDetails } from '../../services/auth';

const input = 'w-full rounded-lg border border-maisonan-line bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#B8860B]/50';
const label = 'grid gap-1.5 text-xs font-semibold text-[#111B33]';
const button = 'rounded-lg bg-[#111B33] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';

export function SetupWizard({ requiresCode, onLogin, navigate }: {
  requiresCode: boolean; onLogin: (user: AuthenticatedUser) => void;
  navigate: (path: string, notice?: string) => void;
}) {
  const { t, text } = useLocale();
  const steps = [t('Tài khoản & Pháp nhân', 'Account & legal entity'), t('Cơ sở đầu tiên', 'First property'), t('Hoàn tất', 'Finish')];
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [account, setAccount] = useState({ fullName: '', email: '', password: '', setupCode: '' });
  const [setup, setSetup] = useState<SetupDetails>({
    groupName: '', brandName: '', propertyName: '', city: '', propertyType: 'CITY_HOTEL', roomCount: 20,
  });
  function update<K extends keyof SetupDetails>(key: K, value: SetupDetails[K]) { setSetup((current) => ({ ...current, [key]: value })); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (step < 2) { setStep(step + 1); return; }
    setBusy(true);
    try {
      const result = await authApi.setup({ ...account, setup });
      onLogin(result.user);
    } catch (err) {
      if (err instanceof AuthError && err.code === 'SETUP_ALREADY_COMPLETED') {
        navigate('/register', err.message);
      } else setError((err as Error).message);
    } finally { setBusy(false); }
  }

  return <main className="maisonan-shell min-h-dvh px-4 py-7 sm:px-8">
    <div className="mx-auto max-w-2xl">
      <button type="button" onClick={() => navigate('/welcome')} className="mb-5 flex items-center gap-3 text-sm font-extrabold tracking-[0.12em] text-[#805d15]"><Crown size={22} /> Aurelia Grand Saigon</button>
      <h1 className="mb-4 text-3xl font-extrabold text-[#111B33]">{t('Khởi tạo hệ thống', 'System setup')}</h1>
      <ol className="mb-4 grid grid-cols-3 gap-2" aria-label={t('Tiến độ khởi tạo', 'Setup progress')}>
        {steps.map((item, index) => <li key={item} aria-current={index === step ? 'step' : undefined}
          className={`flex flex-col items-start gap-1.5 rounded-lg border p-2 text-[11px] font-semibold sm:flex-row sm:items-center sm:p-3 sm:text-xs ${index === step ? 'border-[#B8860B] bg-[#FBEDD1] text-[#745410]' : 'border-maisonan-line bg-white/80 text-slate-600'}`}>
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#111B33] text-white">{index < step ? <Check size={14} /> : index + 1}</span>{item}
        </li>)}
      </ol>
      <form onSubmit={(event) => void submit(event)} className="maisonan-surface space-y-4 p-4 sm:p-6">
        <h2 className="text-lg font-bold text-[#111B33]">{steps[step]}</h2>
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-2 text-sm text-rose-800">{text(error)}</p>}
        {step === 0 && <>
          <label className={label}>{t('Họ và tên', 'Full name')}<input className={input} autoComplete="name" minLength={2} maxLength={120} required value={account.fullName} onChange={(e) => setAccount({ ...account, fullName: e.target.value })} /></label>
          <label className={label}>{t('Email', 'Email')}<input className={input} type="email" autoComplete="username" maxLength={150} required value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} /></label>
          <label className={label}>{t('Mật khẩu', 'Password')}<input className={input} type="password" autoComplete="new-password" minLength={10} maxLength={72} required value={account.password}
            onChange={(e) => { e.currentTarget.setCustomValidity(new TextEncoder().encode(e.target.value).length > 72 ? t('Mật khẩu tối đa 72 byte.', 'Password must be 72 bytes or less.') : ''); setAccount({ ...account, password: e.target.value }); }} /></label>
          <label className={label}>{t('Tên tập đoàn', 'Group name')}<input className={input} placeholder={identity.group} minLength={2} maxLength={120} required value={setup.groupName} onChange={(e) => update('groupName', e.target.value)} /></label>
          {requiresCode && <label className={label}>{t('Mã khởi tạo', 'Setup code')}<input className={input} type="password" autoComplete="off" required value={account.setupCode} onChange={(e) => setAccount({ ...account, setupCode: e.target.value })} /></label>}
        </>}
        {step === 1 && <>
          <label className={label}>{t('Thương hiệu đầu tiên', 'First brand')}<input className={input} minLength={2} maxLength={120} required value={setup.brandName} onChange={(e) => update('brandName', e.target.value)} /></label>
          <label className={label}>{t('Tên khách sạn / resort', 'Hotel or resort name')}<input className={input} minLength={2} maxLength={120} required value={setup.propertyName} onChange={(e) => update('propertyName', e.target.value)} /></label>
          <label className={label}>{t('Loại cơ sở', 'Property type')}<select className={input} value={setup.propertyType} onChange={(e) => update('propertyType', e.target.value as SetupDetails['propertyType'])}>
            <option value="CITY_HOTEL">{t('Khách sạn đô thị', 'City hotel')}</option><option value="RESORT">{t('Khu nghỉ dưỡng', 'Resort')}</option><option value="BOUTIQUE">{t('Khách sạn boutique', 'Boutique hotel')}</option>
          </select></label>
          <label className={label}>{t('Địa điểm', 'Location')}<input className={input} minLength={2} maxLength={120} required value={setup.city} onChange={(e) => update('city', e.target.value)} /></label>
          <label className={label}>{t('Số lượng phòng', 'Room count')}<input className={input} type="number" min={1} max={1000} step={1} required value={setup.roomCount || ''} onChange={(e) => update('roomCount', Number(e.target.value))} /></label>
        </>}
        {step === 2 && <div className="rounded-xl border border-maisonan-line bg-maisonan-canvas/70 p-4 text-sm">
          <div className="mb-3 flex gap-2 font-bold"><Building2 size={18} className="text-maisonan-gold" /> {setup.groupName}</div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-xs text-slate-600">{t('Quản trị viên tối cao · Tập đoàn', 'Super administrator · Group')}</dt><dd className="break-all font-semibold">{account.email}</dd></div>
            <div><dt className="text-xs text-slate-600">{t('Thương hiệu', 'Brand')}</dt><dd className="font-semibold">{setup.brandName}</dd></div>
            <div><dt className="text-xs text-slate-600">{t('Cơ sở', 'Property')}</dt><dd className="font-semibold">{setup.propertyName} · {setup.city}</dd></div>
            <div><dt className="text-xs text-slate-600">{t('Số lượng phòng', 'Room count')}</dt><dd className="font-semibold">{setup.roomCount}</dd></div>
          </dl>
        </div>}
        <div className="flex flex-wrap justify-end gap-2">
          {step > 0 && <button type="button" disabled={busy} className="rounded-lg border border-maisonan-line px-4 py-2 text-sm" onClick={() => setStep(step - 1)}>{t('Quay lại', 'Back')}</button>}
          <button disabled={busy} className={button + ' flex items-center gap-2'}>{busy && <Loader2 className="animate-spin" size={16} />}
            {step === 2 ? t('Khởi tạo và đăng nhập', 'Set up and sign in') : t('Tiếp theo', 'Next')}
          </button>
        </div>
      </form>
    </div>
  </main>;
}

