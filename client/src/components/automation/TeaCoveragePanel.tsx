import { useEffect, useState } from 'react';
import { UsersRound } from 'lucide-react';
import { useLocale } from '../../config/language';
import { maisonanApi } from '../../services/api';
import type { TeaCoverage } from '../../types/experienceOps';
import type { ScopeParams } from '../../types/maisonan';
import { Field, Form, Input, Panel, Select, buttonClass, inputClass, secondaryClass, str, useBusinessFormat } from '../business/BusinessControls';

export function TeaCoveragePanel({ scope, showPlanning = false }: { scope: ScopeParams; showPlanning?: boolean }) {
  const { t, label, locale } = useLocale();
  const { when } = useBusinessFormat();
  const [data, setData] = useState<TeaCoverage>();
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setData(undefined);
    const read = () => void maisonanApi.teaCoverage(scope).then((result) => { if (active) setData(result); })
      .catch((err: Error) => { if (active) setError(err.message); });
    read();
    const interval = window.setInterval(read, 15_000);
    return () => { active = false; window.clearInterval(interval); };
  }, [scope]);

  async function act(action: string, input: object) {
    setBusy(true);
    setError('');
    try { await maisonanApi.workforceAction(scope, action, input); setData(await maisonanApi.teaCoverage(scope)); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  if (!data || (!data.manage && !data.proposals.length && !data.shifts.length)) return error ? <p role="alert" className="text-sm text-rose-800">{error}</p> : null;
  const property = data.properties.find((row) => row.id === selected) ?? data.properties[0];
  const roster = data.roster.filter((row) => row.propertyId === property?.id);
  return <Panel title={t('Điều chuyển hỗ trợ Trà chiều', 'Afternoon Tea cross-team coverage')}>
    {error && <p role="alert" className="mb-2 rounded bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
    {showPlanning && data.manage && property && <details className="mb-3 rounded-lg border border-maisonan-line p-3">
      <summary className="cursor-pointer font-semibold">{t('Lập lịch trực lễ tân', 'Plan front desk coverage')}</summary>
      <p className="my-2 text-sm text-slate-600">{t('Mỗi khung giờ điều chuyển cần hai nhân viên lễ tân trực để luôn có người ở quầy.',
        'Schedule at least two front desk employees during the coverage window so one remains at reception.')}</p>
      <Form key={property.id} busy={busy} submitDisabled={!roster.length} label={t('Lưu lịch trực', 'Save desk shift')} onSubmit={(form) =>
        void act('tea-shift', { propertyId: property.id, userId: str(form, 'userId'), day: str(form, 'day'), start: str(form, 'start'), end: str(form, 'end') })}>
        <Select name="coverageProperty" label={t('Cơ sở', 'Property')} value={property.id} onChange={setSelected} options={data.properties} />
        <Select name="userId" label={t('Nhân viên lễ tân', 'Front desk employee')} options={roster} />
        <Field label={t('Ngày', 'Date')}><input name="day" className={inputClass} type="date" min={property.today} defaultValue={property.today} required /></Field>
        <Input name="start" type="time" defaultValue="14:00" label={t('Bắt đầu', 'Start')} />
        <Input name="end" type="time" defaultValue="18:00" label={t('Kết thúc', 'End')} />
      </Form>
    </details>}
    {showPlanning && data.shifts.length > 0 && <ul className="mb-3 space-y-1 text-sm">
      {data.shifts.map((row) => <li key={row.id}>{row.staffName} · {row.propertyName} · {when(row.start)} – {when(row.end)}</li>)}
    </ul>}
    <div className="grid gap-3 lg:grid-cols-2">
      {data.proposals.map((row) => <article key={row.id} className="space-y-2 rounded-lg border border-maisonan-line bg-white p-3 text-sm">
        <h3 className="flex items-center gap-2 font-semibold"><UsersRound size={16} className="text-maisonan-gold" />{row.propertyName} · {label(row.status)}</h3>
        <p>{when(row.start)} – {when(row.end)}</p>
        <p>{t('Công suất bàn Trà chiều', 'Afternoon Tea table occupancy')} <strong>{row.occupancy.toLocaleString(locale)}%</strong>
          {' · '}{t('Lượt phòng đến/đi dự kiến', 'Expected room arrivals/departures')} <strong>{row.deskRooms}</strong></p>
        {(row.candidate || row.staffName) && <p>{row.staffName ?? row.candidate?.name} · {t('Hỗ trợ Lounge', 'Lounge support')}</p>}
        {row.reviewedBy && <p className="text-xs text-slate-600">{t('Người duyệt', 'Reviewer')} · {row.reviewedBy}</p>}
        {data.manage && row.status === 'PENDING' && <>
          {!row.candidate && <p className="text-amber-900">{t('Cần bổ sung lịch trực lễ tân cho khung giờ này.', 'Additional front desk coverage is needed for this window.')}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={!row.candidate || busy}
              onClick={() => void act('tea-decision', { id: row.id, decision: 'APPROVE', staffId: row.candidate?.id })}>{t('Duyệt 1 chạm', 'Approve coverage')}</button>
            <button type="button" className={secondaryClass} disabled={busy}
              onClick={() => void act('tea-decision', { id: row.id, decision: 'REJECT' })}>{t('Từ chối', 'Reject')}</button>
          </div>
        </>}
      </article>)}
    </div>
    {!data.proposals.length && <p className="text-sm text-slate-600">{t('Chưa có khung giờ cần điều chuyển.', 'No windows currently require cross-team coverage.')}</p>}
  </Panel>;
}

