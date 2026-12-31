import { LocaleText, useLocale } from '../../config/language';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Loader2, ShieldCheck, X } from 'lucide-react';
import { formatShortTime } from '../../utils/formatters';
import { maisonanApi } from '../../services/api';
import { Account, AccountAction, AccountDraft, AccountsData, AccountScope, AccountStatus } from '../../types/accounts';

const statuses: Record<AccountStatus, string> = { ACTIVE: 'Đang hoạt động', PENDING: 'Chờ phê duyệt', SUSPENDED: 'Đã khóa' };
const tones: Record<AccountStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-800', PENDING: 'bg-amber-50 text-amber-900', SUSPENDED: 'bg-rose-50 text-rose-800',
};
const actionLabels: Record<AccountAction, string> = {
  update: 'Chỉnh sửa phân quyền', approve: 'Phê duyệt đăng ký', reject: 'Từ chối đăng ký',
  suspend: 'Đá / Khóa tài khoản', delete: 'Xóa tài khoản', reactivate: 'Mở khóa tài khoản',
};
const actionConfirm: Record<AccountAction, string> = {
  update: 'Lưu thay đổi', approve: 'Phê duyệt', reject: 'Xác nhận từ chối',
  suspend: 'Xác nhận khóa', delete: 'Xác nhận xóa', reactivate: 'Xác nhận mở khóa',
};
const fieldClass = 'grid gap-1.5 text-xs font-semibold text-[#111B33]';
const inputClass = 'w-full min-w-0 rounded-lg border border-maisonan-line bg-white px-3 py-2 text-sm';
const secondary = 'rounded-lg border border-maisonan-line px-2.5 py-1.5 text-xs font-semibold hover:bg-maisonan-canvas';
const roleLabel = (data: AccountsData, code: string) => code === 'GROUP_OWNER' ? 'Super Admin (Group Owner)' : data.roles.find((role) => role.code === code)?.name ?? code;

function initialDraft(account: Account, action: AccountAction): AccountDraft {
  const { roleCode, scopeLevel, brandId, propertyId } = account.assignment;
  const requested = action === 'approve' ? account.requestedRoleCode ?? roleCode : roleCode;
  return {
    fullName: account.fullName, email: account.email, title: account.title, department: account.department, roleCode: requested,
    scopeLevel: action === 'approve' && requested === 'BRAND_MANAGER' ? 'BRAND' : scopeLevel,
    brandId: brandId ?? '', propertyId: propertyId ?? '',
  };
}

function AccountDialog({ account, action, data, onClose, onSaved }: {
  account: Account; action: AccountAction; data: AccountsData;
  onClose: () => void; onSaved: (account: Account) => void;
}) {
  const { text, label: localizedRole } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(() => initialDraft(account, action));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const editing = action === 'update' || action === 'approve';
  const danger = action === 'reject' || action === 'suspend' || action === 'delete';
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);
  const set = <K extends keyof AccountDraft>(key: K, value: AccountDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await maisonanApi.changeAccount(account.id, action, editing ? draft : undefined);
      onSaved(result);
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  }

  return <dialog ref={dialog} aria-labelledby="account-dialog-title" className="maisonan-surface w-[calc(100%-2rem)] max-w-lg text-[#111B33] backdrop:bg-[#111B33]/55"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form onSubmit={(event) => void submit(event)} className="space-y-4 p-4 sm:p-5">
      <header className="flex items-center justify-between gap-3">
        <div><h2 id="account-dialog-title" className="text-lg font-bold">{text(actionLabels[action])}</h2><p className="break-all text-xs text-slate-600">{account.email}</p></div>
        <button type="button" aria-label={text('Đóng')} disabled={busy} onClick={onClose} className={secondary}><X size={17} /></button>
      </header>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{text(error)}</p>}
      {editing ? <div className="grid gap-3 sm:grid-cols-2">
        {([['fullName', 'Họ và tên'], ['email', 'Email'], ['title', 'Chức danh'], ['department', 'Bộ phận']] as const).map(([key, label]) => <label className={fieldClass} key={key}>{text(label)}
          <input type={key === 'email' ? 'email' : 'text'} required minLength={2} maxLength={key === 'email' ? 150 : 120} className={inputClass} value={draft[key]}
            onChange={(event) => set(key, event.target.value)} />
        </label>)}
        <label className={fieldClass}><LocaleText vi={"Vai trò"} en={"Role"} /><select required className={inputClass} value={draft.roleCode} onChange={(event) => {
          const roleCode = event.target.value;
          setDraft((current) => ({ ...current, roleCode, scopeLevel: roleCode === 'GROUP_OWNER' ? 'GROUP' : current.scopeLevel }));
        }}>{data.roles.map((role) => <option key={role.code} value={role.code}>{localizedRole(role.code) === role.code ? roleLabel(data, role.code) : localizedRole(role.code)}</option>)}</select></label>
        <label className={fieldClass}><LocaleText vi={"Phạm vi dữ liệu"} en={"Data scope"} /><select required className={inputClass} value={draft.scopeLevel} onChange={(event) => set('scopeLevel', event.target.value as AccountScope)}>
          <option value="GROUP"><LocaleText vi={"Tập đoàn"} en={"Group"} /></option>
          <option value="BRAND" disabled={draft.roleCode === 'GROUP_OWNER'}><LocaleText vi={"Thương hiệu"} en={"Brand"} /></option>
          <option value="PROPERTY" disabled={draft.roleCode === 'GROUP_OWNER'}><LocaleText vi={"Cơ sở"} en={"Property"} /></option>
        </select></label>
        {draft.scopeLevel === 'BRAND' && <label className={fieldClass}><LocaleText vi={"Thương hiệu"} en={"Brand"} /><select required className={inputClass} value={draft.brandId} onChange={(event) => set('brandId', event.target.value)}>
          <option value=""><LocaleText vi={"Chọn thương hiệu"} en={"Select a brand"} /></option>{data.brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></label>}
        {draft.scopeLevel === 'PROPERTY' && <label className={fieldClass}><LocaleText vi={"Cơ sở"} en={"Property"} /><select required className={inputClass} value={draft.propertyId} onChange={(event) => set('propertyId', event.target.value)}>
          <option value=""><LocaleText vi={"Chọn cơ sở"} en={"Select a property"} /></option>{data.properties.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      </div> : <p className="rounded-lg bg-maisonan-canvas p-3 text-sm">
        {text(action === 'reactivate' ? 'Tài khoản có thể đăng nhập lại với phân quyền đã lưu.'
          : action === 'reject' ? 'Yêu cầu đăng ký sẽ bị từ chối và tài khoản sẽ được lưu ở trạng thái đã khóa.'
          : 'Tài khoản sẽ bị khóa, mọi phiên hiện tại bị thu hồi và hồ sơ kiểm toán được lưu.')}
      </p>}
      <footer className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={secondary}><LocaleText vi={"Hủy"} en={"Cancel"} /></button>
        <button type="submit" disabled={busy} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-white disabled:opacity-50 ${danger ? 'bg-rose-800' : 'bg-[#111B33]'}`}>
          {busy && <Loader2 size={14} className="animate-spin" />}{text(actionConfirm[action])}
        </button>
      </footer>
    </form>
  </dialog>;
}

export function AccountsView() {
  const { text, label: localizedRole, locale, t } = useLocale();
  const [data, setData] = useState<AccountsData>();
  const [filter, setFilter] = useState<AccountStatus | 'ALL'>('ALL');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0);
  const [target, setTarget] = useState<{ account: Account; action: AccountAction }>();
  useEffect(() => {
    let active = true;
    setError('');
    maisonanApi.getAccounts().then((value) => { if (active) setData(value); })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [revision]);
  const rows = data?.accounts.filter((account) => filter === 'ALL' || account.status === filter) ?? [];

  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="flex items-center gap-2 text-xl font-extrabold text-[#111B33]"><ShieldCheck size={23} className="text-maisonan-gold" /><LocaleText vi={"Quản trị Tài khoản & Phân quyền"} en={"Account & Access Administration"} /></h1>
      <button type="button" className={secondary} onClick={() => setRevision((value) => value + 1)}><LocaleText vi={"Làm mới"} en={"Refresh"} /></button>
    </header>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{text(error)}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {!data && !error && <Loader2 size={20} className="animate-spin text-maisonan-gold" aria-label={text('Đang tải tài khoản')} />}
    {data && <section className="maisonan-surface min-w-0 overflow-hidden">
      <div className="flex flex-wrap gap-2 border-b border-maisonan-line p-3" aria-label={text('Lọc tài khoản theo trạng thái')}>
        {(['ALL', 'ACTIVE', 'PENDING', 'SUSPENDED'] as const).map((status) => <button type="button" key={status} aria-pressed={filter === status}
          onClick={() => setFilter(status)} className={`${secondary} ${filter === status ? 'bg-[#F6EAD0] text-[#644409]' : 'text-slate-600'}`}>
          {text(status === 'ALL' ? 'Tất cả' : statuses[status])} · {status === 'ALL' ? data.accounts.length : data.accounts.filter((account) => account.status === status).length}
        </button>)}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[690px] text-left text-sm">
          <thead className="bg-maisonan-canvas text-xs font-bold text-slate-600"><tr>{['Tài khoản', 'Vai trò & phạm vi', 'Trạng thái', 'Thao tác'].map((title) => <th scope="col" key={title} className="px-3 py-2.5">{text(title)}</th>)}</tr></thead>
          <tbody className="divide-y divide-maisonan-line">{rows.map((account) => {
            const access = account.assignment;
            const scopeName = access.scopeLevel === 'PROPERTY' ? data.properties.find((row) => row.id === access.propertyId)?.name
              : access.scopeLevel === 'BRAND' ? data.brands.find((row) => row.id === access.brandId)?.name : undefined;
            const actionButton = (action: AccountAction, label: string, extra = '') =>
              <button type="button" className={secondary + ' ' + extra} onClick={() => { setMessage(''); setTarget({ account, action }); }}>{text(label)}</button>;
            return <tr key={account.id}>
              <td className="px-3 py-3 align-top"><strong className="block text-[#111B33]">{account.fullName}</strong><span className="break-all text-xs text-slate-600">{account.email}</span>
                <span className="block text-xs text-slate-600">{account.title} · {text(account.department)}</span></td>
              <td className="px-3 py-3 align-top">
                <div className="font-semibold">{localizedRole(account.status === 'PENDING' ? account.requestedRoleCode ?? access.roleCode : access.roleCode)}</div>
                <div className="text-xs text-slate-600">{account.status === 'PENDING' ? text('Đề nghị') + ' · ' : ''}{({ GROUP: t('Tập đoàn', 'Group'), BRAND: t('Thương hiệu', 'Brand'), PROPERTY: t('Cơ sở', 'Property') })[access.scopeLevel]}{scopeName ? ` · ${scopeName}` : ''}</div>
              </td>
              <td className="px-3 py-3 align-top"><span className={`maisonan-badge inline-block whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ${tones[account.status]}`}>{text(statuses[account.status])}</span>
                <div className="mt-1 text-xs text-slate-600">{formatShortTime(account.createdAt, locale)}</div></td>
              <td className="px-3 py-3 align-top"><div className="flex flex-wrap gap-1.5">
                {account.status === 'PENDING' && <>{actionButton('approve', 'Phê duyệt')}{actionButton('reject', 'Từ chối', 'text-rose-800')}</>}
                {account.status === 'ACTIVE' && <>{actionButton('suspend', 'Đá / Khóa tài khoản', 'text-rose-800')}{actionButton('delete', 'Xóa', 'text-rose-800')}</>}
                {account.status === 'SUSPENDED' && actionButton('reactivate', 'Mở khóa')}
                {actionButton('update', 'Chỉnh sửa')}
              </div></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {!rows.length && <p className="p-4 text-sm text-slate-600"><LocaleText vi={"Chưa có tài khoản theo trạng thái này."} en={"No accounts have this status."} /></p>}
    </section>}
    {target && data && <AccountDialog key={target.account.id + target.action} {...target} data={data} onClose={() => setTarget(undefined)}
      onSaved={(account) => {
        setMessage(`${text(actionLabels[target.action])} · ${account.fullName}`);
        setTarget(undefined);
        setRevision((value) => value + 1);
      }} />}
  </div>;
}

