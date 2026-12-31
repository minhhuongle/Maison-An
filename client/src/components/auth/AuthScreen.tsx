import { identity } from '../../config/identity';
import { useLocale } from '../../config/language';
import { FormEvent, useEffect, useState } from 'react';
import { Crown, Eye, EyeOff, Loader2 } from 'lucide-react';
import { hospitalityMedia } from '../../data/hospitalityMedia';
import { AuthenticatedUser, AuthError, authApi } from '../../services/auth';
import { HospitalityPhoto } from '../media/HospitalityPhoto';
import { apiUrl } from '../../services/apiOrigin';

const input = 'w-full rounded-lg border border-maisonan-line bg-white px-3 py-2.5 text-sm text-[#111B33] outline-none focus:ring-2 focus:ring-[#B8860B]/55';
const field = 'grid gap-1.5 text-xs font-semibold text-[#111B33]';
const localDemo = __MAISONAN_DEMO_PICKERS__;
type DemoAccount = { fullName: string; email: string; title: string; department: string; scope: string; property?: string; brand?: string };

export function AuthScreen({ register, navigate, onLogin, onUnavailable }: {
  register: boolean;
  navigate: (path: string, message?: string) => void;
  onLogin: (user: AuthenticatedUser) => void;
  onUnavailable: (message: string) => void;
}) {
  const { t, text, label } = useLocale();
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof authApi.catalog>>>();
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [desiredRole, setDesiredRole] = useState('');
  const [department, setDepartment] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const strength = [password.length >= 10, /[A-Z]/.test(password) && /[a-z]/.test(password), /\d/.test(password), /[^\p{L}\p{N}]/u.test(password)].filter(Boolean).length;
  useEffect(() => {
    if (!register) return;
    let active = true;
    authApi.catalog().then((value) => { if (active) setCatalog(value); }).catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [register]);
  useEffect(() => {
    if (!localDemo || register) return;
    const controller = new AbortController();
    void fetch(apiUrl('/api/auth/demo-accounts'), { cache: 'no-store', signal: controller.signal }).then((result) =>
      result.ok ? result.json() : []).then(setDemoAccounts).catch(() => {});
    return () => controller.abort();
  }, [register]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? '');
    if (register && password !== value('confirmation')) { setError('Mật khẩu xác nhận chưa khớp.'); return; }
    if (new TextEncoder().encode(password).length > 72) { setError('Mật khẩu vượt quá 72 byte.'); return; }
    setError('');
    setBusy(true);
    try {
      if (register) {
        const result = await authApi.register({ fullName: value('name'), email: value('email'), password, propertyId: value('property'), department, requestedRoleCode: desiredRole.split('|')[0], enrollmentCode: value('enrollmentCode') });
        navigate('/login', result.message);
      } else {
        const result = await authApi.login({ email: value('email'), password, remember: data.has('remember') });
        onLogin(result.user);
      }
    } catch (err) {
      if (err instanceof AuthError && (err.status === 0 || err.status >= 500)) onUnavailable(err.message);
      else setError((err as Error).message);
    }
    finally { setBusy(false); }
  }

  return <main className="grid min-h-dvh bg-maisonan-canvas lg:grid-cols-[minmax(0,1fr)_minmax(410px,1fr)]">
    <div className="relative isolate hidden min-h-dvh overflow-hidden bg-[#111B33] lg:block">
      <HospitalityPhoto image={hospitalityMedia.roomTypes.executiveKing.image} eager className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 bg-gradient-to-br from-[#111B33]/90 via-[#111B33]/25 to-[#111B33]/50" />
      <div className="absolute left-12 top-12 flex items-center gap-3 text-maisonan-champagne">
        <Crown size={35} className="rounded-lg border border-maisonan-champagne/60 p-1.5" />
        <span className="text-2xl font-extrabold tracking-[0.12em]">{identity.product}</span>
      </div>
    </div>
    <section className="flex items-center justify-center px-5 pb-8 pt-16 sm:px-10 lg:py-8">
      <div className="w-full max-w-[430px]">
        <div className="mb-5 flex items-center gap-2 text-sm font-extrabold tracking-[0.12em] text-[#111B33] lg:hidden"><Crown size={18} className="text-maisonan-gold" /> Aurelia Grand Saigon</div>
        <h1 className="mb-5 text-3xl font-extrabold tracking-tight text-[#111B33]">{register ? t('Đăng ký tài khoản', 'Register') : t('Đăng nhập', 'Sign in')}</h1>
        {error && <p role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{text(error)}</p>}
        <form onSubmit={(event) => void submit(event)} className="maisonan-surface space-y-3 p-5 sm:p-6">
          {register && <label className={field}>{t('Họ và tên', 'Full name')}<input name="name" autoComplete="name" className={input} minLength={2} maxLength={120} required /></label>}
          <label className={field}>{t('Email', 'Email')}<input name="email" type="email" placeholder="ten@aurelia.vn" autoComplete="username" className={input} maxLength={150} value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <div className="grid gap-1.5">
            <label htmlFor="auth-password" className={field}>{t('Mật khẩu', 'Password')}</label>
            <div className="relative">
              <input id="auth-password" type={show ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'}
                className={input + ' pr-11'} required value={password} minLength={register ? 10 : undefined} maxLength={72} onChange={(event) => setPassword(event.target.value)} />
              <button type="button" aria-label={show ? t('Ẩn mật khẩu', 'Hide password') : t('Hiện mật khẩu', 'Show password')} className="absolute inset-y-0 right-0 px-3 text-slate-600" onClick={() => setShow((value) => !value)}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {register && <div className="space-y-1">
              <progress aria-label={t('Độ mạnh mật khẩu', 'Password strength')} value={strength} max={4} className="h-1.5 w-full accent-maisonan-gold" />
              <p className="text-xs text-slate-600">{t('Ít nhất 10 ký tự.', 'At least 10 characters.')} {password && [t('Yếu', 'Weak'), t('Yếu', 'Weak'), t('Trung bình', 'Fair'), t('Khá', 'Good'), t('Mạnh', 'Strong')][strength]}</p>
            </div>}
          </div>
          {register ? <>
            <label className={field}>{t('Xác nhận mật khẩu', 'Confirm password')}<input name="confirmation" type={show ? 'text' : 'password'} autoComplete="new-password" className={input} maxLength={72} required /></label>
            <label className={field}>{t('Vai trò mong muốn', 'Requested role')}<select name="requestedRole" className={input} required value={desiredRole} onChange={(event) => {
              setDesiredRole(event.target.value); setDepartment(event.target.value.split('|')[1] ?? '');
            }}><option value="" disabled>{t('Chọn vai trò', 'Select a role')}</option>
              {catalog?.roles.flatMap((role) => role.id === 'STAFF' ? [
                { id: role.id, name: 'Lễ tân', department: 'Front Office' },
                { id: role.id, name: 'Buồng phòng', department: 'Housekeeping' },
                { id: role.id, name: 'Nhân viên dịch vụ', department: 'Food & Beverage' },
              ] : [role]).map((role) => <option key={role.id + '|' + role.department} value={role.id + '|' + role.department}>{role.id === 'STAFF' ? text(role.name) : label(role.id)}</option>)}
            </select></label>
            <label className={field}>{t('Cơ sở làm việc', 'Work property')}<select name="property" className={input} required defaultValue=""><option value="" disabled>{t('Chọn cơ sở', 'Select a property')}</option>
              {catalog?.properties.map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}</select></label>
            <label className={field}>{t('Bộ phận', 'Department')}<select name="department" className={input} required value={department} onChange={(event) => setDepartment(event.target.value)}><option value="" disabled>{t('Chọn bộ phận', 'Select a department')}</option>
              {catalog?.departments.map((department) => <option key={department} value={department}>{text(department)}</option>)}</select></label>
            {catalog?.requiresCode && <label className={field}>{t('Mã đăng ký nội bộ', 'Enrollment code')}<input name="enrollmentCode" type="password" className={input} required /></label>}
          </> : <label className="flex items-center gap-2 text-sm text-slate-600"><input name="remember" type="checkbox" className="accent-maisonan-gold" /> {t('Ghi nhớ đăng nhập', 'Remember me')}</label>}
          <button className="maisonan-primary flex w-full items-center justify-center gap-2 rounded-lg bg-[#111B33] px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            disabled={busy || (register && !catalog)}>
            {busy && <Loader2 size={16} className="animate-spin" />}{register ? t('Tạo tài khoản', 'Create an account') : t('Đăng nhập', 'Sign in')}
          </button>
          {localDemo && !register && demoAccounts.length > 0 && <button type="button" className="w-full rounded-lg border border-maisonan-line px-3 py-2.5 text-sm font-semibold text-[#805d15] focus-visible:outline focus-visible:outline-2" onClick={() => {
            void import('./demoAccountPicker').then(({ openDemoAccountPicker }) => openDemoAccountPicker(demoAccounts.map((account) => ({
              name: account.fullName, email: account.email, details: [account.title, text(account.department), account.property ?? account.brand ?? '', label(account.scope)],
            })), { title: t('Tài khoản trải nghiệm', 'Demo accounts'), use: t('Sử dụng tài khoản', 'Use account'), close: t('Đóng', 'Close') },
            (address, secret) => { setEmail(address); setPassword(secret); setShow(false); setError(''); })).catch(() => setError(t('Không thể mở danh sách tài khoản mẫu.', 'Could not open demo accounts.')));
          }}>{t('Tài khoản trải nghiệm', 'Demo accounts')}</button>}
        </form>
        <a href={register ? '/login' : '/register'} className="mt-4 inline-block text-sm font-semibold text-[#805d15] underline decoration-maisonan-line underline-offset-4"
          onClick={(event) => { if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigate(register ? '/login' : '/register'); }}>
          {register ? t('Quay lại đăng nhập', 'Back to sign in') : t('Đăng ký tài khoản', 'Register')}
        </a>
      </div>
    </section>
  </main>;
}

