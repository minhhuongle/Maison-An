import { LocaleText, useLocale } from '../../config/language';
import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, ChartNoAxesCombined, Loader2, RefreshCw } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { maisonanApi } from '../../services/api';
import { Forecast, IntelligenceWorkspace } from '../../types/intelligence';
import { ContextBootstrap, ScopeParams } from '../../types/maisonan';
import { Panel, propertyName, secondaryClass, Select, Table, Tabs, useBusinessFormat } from '../business/BusinessControls';
import { ProposalCard, ReviewForm, toolMode, toolStatus } from './ReviewForm';

type Section = 'overview' | 'forecast' | 'risks';
const riskLabels = { REFUND: 'Hoàn tiền', DISCOUNT: 'Chênh lệch giá', OTA_CANCELLATION: 'Hủy OTA' };
const charts = [
  { key: 'occupancy', label: ['Công suất phòng', 'Occupancy'], color: '#B8860B', suffix: '%', upper: 100 },
  { key: 'revenue', label: ['Doanh thu dự kiến', 'Expected revenue'], color: '#14213D', suffix: '', upper: 'auto' },
  { key: 'staffing', label: ['Định biên vận hành/ngày', 'Daily staffing estimate'], color: '#147D70', suffix: ' người', upper: 'auto' },
] as const;
const events: Record<string, string> = {
  AI_PROPOSAL_APPROVED: 'Phê duyệt đề xuất', AI_PROPOSAL_REJECTED: 'Từ chối đề xuất',
  AI_PROPOSAL_APPLIED: 'Áp dụng đề xuất', AI_PROPOSAL_FAILED: 'Thực thi gặp lỗi', AI_RISK_REVIEWED: 'Kiểm tra tín hiệu',
};

function ForecastCharts({ forecast }: { forecast: Forecast }) {
  const { t, locale } = useLocale();
  const { money } = useBusinessFormat();
  const percent = (value: number) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(value / 100);
  return <Panel title={t('Dự báo 14 ngày', '14-day forecast') + ' · ' + forecast.name}>
    <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
      <span><LocaleText vi={"Dữ liệu gần nhất "} en={"Latest data "} />{forecast.latestActual ?? '—'}</span>
      <span>{forecast.accuracy === null ? t('Chưa đủ mẫu kiểm định', 'Not enough samples') : `${t('Độ chính xác dự báo công suất', 'Occupancy forecast accuracy')} ${percent(forecast.accuracy)} · ${t('Mẫu kiểm định', 'Validation samples')} ${forecast.samples.toLocaleString(locale)}`}</span>
    </div>
    {forecast.days.some((day) => day.occupancy !== null) ? <>
      <div className="grid gap-3 xl:grid-cols-3">
        {charts.map((chart) => <section key={chart.key} className="min-w-0 rounded-lg border border-slate-200 p-2" aria-label={t(chart.label[0], chart.label[1])}>
          <h3 className="px-2 text-sm font-semibold text-slate-700">{t(chart.label[0], chart.label[1])}</h3>
          <div className="h-48 min-w-0">
            <ResponsiveContainer>
              <LineChart data={forecast.days} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(5).split('-').reverse().join('/')} tick={{ fontSize: 10 }} minTickGap={19} />
                <YAxis width={48} domain={[0, chart.upper]} tick={{ fontSize: 10 }} tickFormatter={(value: number) => chart.key === 'revenue'
                  ? new Intl.NumberFormat(locale, { notation: 'compact' }).format(value) : `${value}${chart.key === 'occupancy' ? '%' : ''}`} />
                <Tooltip formatter={(value) => [chart.key === 'revenue' ? money(Number(value), forecast.currency) : chart.key === 'staffing' ? `${value} ${t('người', 'people')}` : percent(Number(value)), t(chart.label[0], chart.label[1])]} />
                <Line type="monotone" dataKey={chart.key} stroke={chart.color} strokeWidth={2.5} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>)}
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-slate-600"><LocaleText vi={"Xem số liệu từng ngày"} en={"View daily data"} /></summary>
        <Table columns={['Ngày', 'Đã đặt', 'Công suất', 'Doanh thu', 'Định biên']} rows={forecast.days.map((day) => ({
          id: day.date, cells: [day.date, day.onBooks, day.occupancy === null ? '—' : percent(day.occupancy),
            day.revenue === null ? '—' : money(day.revenue, forecast.currency), day.staffing ?? '—'],
        }))} />
      </details>
      <div className="mt-3 space-y-2 text-xs text-slate-600">
        <p>{t('Phiên bản và thời điểm dự báo', 'Forecast version and timestamp')} · {forecast.algorithm} · {new Date(forecast.generatedAt).toLocaleString(locale)}</p>
        <p>{t('Kiểm định chỉ dùng snapshot có trước từng mốc dự báo. MAE và RMSE tính theo điểm phần trăm. Dữ liệu demo dùng để kiểm tra pipeline.', 'Backtests use snapshots available before each forecast cutoff. MAE and RMSE are percentage points. Demo data checks the pipeline.')}</p>
        <Table columns={['Ngày dự báo', 'Mẫu kiểm định', 'MAE / RMSE', 'Trung bình trượt', 'Mốc gần nhất']} rows={forecast.validation.map((row) => ({
          id: String(row.leadDays), cells: [row.leadDays, row.samples, ...[row.seasonal, row.movingAverage, row.lastObserved].map((score) =>
            score ? `${score.mae.toLocaleString(locale)} / ${score.rmse.toLocaleString(locale)}` : '—')],
        }))} />
      </div>
    </> : <p className="text-sm text-slate-500"><LocaleText vi={"Chưa có dữ liệu lịch sử để lập dự báo cho cơ sở này."} en={"No historical data is available to forecast for this property."} /></p>}
  </Panel>;
}

export function IntelligenceCenter({ scope, context, revision, onDecision }: {
  scope: ScopeParams; context: ContextBootstrap; revision: number; onDecision: () => void;
}) {
  const { text } = useLocale();
  const { when } = useBusinessFormat();
  const [data, setData] = useState<IntelligenceWorkspace>();
  const [error, setError] = useState('');
  const [section, setSection] = useState<Section>('overview');
  const [propertyId, setProperty] = useState('');
  const [riskId, setRisk] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    maisonanApi.getIntelligenceWorkspace(scope)
      .then((result) => { if (current) setData(result); })
      .catch((err: Error) => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [scope, refresh, revision]);
  const properties = context.hierarchy.properties;
  const forecast = data?.forecasts.find((row) => row.propertyId === propertyId) ?? data?.forecasts[0];
  const risk = data?.risks.find((row) => row.id === riskId);
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
      <h1 className="flex items-center gap-2 text-xl font-bold text-[#14213D]"><ChartNoAxesCombined className="text-[#B8860B]" /><LocaleText vi={"Trung tâm Điều phối"} en={"Intelligence Center"} /></h1>
      <button className={secondaryClass + ' inline-flex items-center gap-2'} onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={15} /><LocaleText vi={" Làm mới"} en={" Refresh"} /></button>
    </header>
    {error && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{text(error)}</div>}
    {!data && !error && <Loader2 aria-label={text('Đang tải')} className="animate-spin text-[#B8860B]" />}
    {data && <>
      <Tabs value={section} onChange={setSection} items={data.showRisks
        ? [['overview', 'Tác nhân & Nhật ký'], ['forecast', 'Dự báo & Đề xuất'], ['risks', 'Phát hiện rủi ro']]
        : [['overview', 'Tác nhân & Nhật ký'], ['forecast', 'Dự báo & Đề xuất']]} />
      {section === 'overview' && <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {data.agents.map((agent) => <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm" key={agent.name}>
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h2 className="font-semibold text-[#14213D]">{agent.name}</h2><Activity size={15} className={agent.status === 'FAILED' ? 'text-rose-600' : 'text-[#B8860B]'} />
            </div>
            <p className="mt-1 text-xs text-slate-600">{agent.description}</p>
            <p className="mt-2 text-xs font-semibold text-slate-700">{text(toolStatus[agent.status])} · {agent.count}<LocaleText vi={" lượt gọi"} en={" calls"} /></p>
            <p className="text-xs text-slate-500"><LocaleText vi={"Gần nhất "} en={"Last run "} />{when(agent.lastRun)}</p>
          </article>)}
        </div>
        <Panel title="Độ chính xác dự báo công suất">
          <Table columns={['Cơ sở', 'Độ chính xác', 'Sai số trung bình', 'Mẫu kiểm định', 'Dữ liệu gần nhất']} rows={data.forecasts.map((row) => ({
            id: row.propertyId, cells: [row.name, row.accuracy === null ? 'Chưa đủ mẫu' : `${row.accuracy}%`, row.errorPoints === null ? '—' : `${row.errorPoints} điểm %`, row.samples, row.latestActual ?? '—'],
          }))} />
        </Panel>
        <Panel title="ToolExecutions">
          <Table columns={['Thời điểm', 'Tác nhân', 'API nội bộ', 'Chế độ', 'Kết quả', 'Người dùng', 'Thời lượng']} rows={data.toolExecutions.map((row) => ({
            id: row.id, alert: row.status === 'FAILED',
            cells: [when(row.startedAt), row.agent, <code>{row.api}</code>, text(toolMode[row.mode]), text(toolStatus[row.status]), row.actor, `${row.durationMs} ms`],
          }))} />
        </Panel>
        <Panel title="AuditLogs">
          <Table columns={['Thời điểm', 'Sự kiện', 'Cơ sở', 'Người duyệt', 'Tham chiếu', 'Ghi chú']} rows={data.auditLogs.map((row) => ({
            id: row.id, cells: [when(row.createdAt), text(events[row.event] ?? row.event), propertyName(properties, row.propertyId), row.actor, row.reference, row.detail || '—'],
          }))} />
        </Panel>
      </>}
      {section === 'forecast' && <>
        {forecast && <>
          <Select name="forecastProperty" label="Cơ sở dự báo" options={data.forecasts.map(({ propertyId: id, name }) => ({ id, name }))} value={forecast.propertyId} onChange={setProperty} />
          <ForecastCharts forecast={forecast} />
        </>}
        <Panel title="Đề xuất hành động">
          <div className="grid gap-2">
            {!data.proposals.length && <p className="text-sm text-slate-500"><LocaleText vi={"Chưa có đề xuất trong phạm vi hiện tại."} en={"No recommendations in this scope."} /></p>}
            {data.proposals.map((proposal) => <ProposalCard key={proposal.id} proposal={proposal} property={propertyName(properties, proposal.propertyId)}
              onDecide={async (id, decision, reason, key) => {
                const result = await maisonanApi.decideIntelligence(scope, id, decision, reason, key);
                setData((previous) => previous && { ...previous, proposals: previous.proposals.map((item) => item.id === id ? result : item) });
                onDecision();
              }} />)}
          </div>
        </Panel>
      </>}
      {section === 'risks' && data.showRisks && <Panel title="Tín hiệu cần Finance/Auditor kiểm tra">
        <Table columns={['Tín hiệu', 'Cơ sở', 'Tham chiếu', 'Ghi nhận', 'Kiểm tra']} rows={data.risks.map((row) => ({
          id: row.id, alert: !row.review,
          cells: [<div><strong className="flex items-center gap-1"><AlertTriangle size={14} />{row.title}</strong><p className="text-xs">{row.detail}</p></div>,
            propertyName(properties, row.propertyId), <div>{row.reference}<p className="text-xs">{text(riskLabels[row.type])}</p></div>, row.detectedAt.length > 10 ? when(row.detectedAt) : row.detectedAt,
            row.review ? <div>{row.review.by} · {when(row.review.at)}<p className="text-xs">{row.review.reason}</p></div>
              : data.canReviewRisks ? <button type="button" className={secondaryClass} onClick={() => setRisk(row.id)}><LocaleText vi={"Ghi nhận kiểm tra"} en={"Record review"} /></button> : text('Chờ kiểm tra')],
        }))} />
        {risk && !risk.review && <div className="mt-3"><ReviewForm key={risk.id} heading={risk.title} confirmText="Lưu kết quả kiểm tra"
          reasonRequired onCancel={() => setRisk('')} onConfirm={async (reason, key) => {
            await maisonanApi.reviewIntelligenceRisk(scope, risk.id, reason, key);
            setRisk('');
            onDecision();
          }} /></div>}
      </Panel>}
    </>}
  </div>;
}

