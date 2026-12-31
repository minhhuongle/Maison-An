import { useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { useLocale } from '../../config/language';
import { maisonanApi } from '../../services/api';
import { PulseWorkspace, Review } from '../../types/experiences';
import { ScopeParams } from '../../types/maisonan';
import { buttonClass, Field, Form, Input, inputClass, Panel, Select, str, Table, Tabs, useBusinessFormat } from './BusinessControls';
import type { ViewProps } from './BusinessWorkspace';
import { AureliaFeedbackView } from './AureliaFeedbackView';

const labels: Record<string, [string, string]> = {
  INTERNAL: ['Nội bộ', 'Internal'], GOOGLE: ['Google Maps', 'Google Maps'], BOOKING: ['Booking.com', 'Booking.com'], AGODA: ['Agoda', 'Agoda'],
  IN_STAY: ['Đang lưu trú', 'In stay'], POST_STAY: ['Sau trả phòng', 'Post-stay'], EXPERIENCE: ['Sau trải nghiệm', 'After experience'],
  NEGATIVE: ['Tiêu cực', 'Negative'], NEUTRAL: ['Trung lập', 'Neutral'], POSITIVE: ['Tích cực', 'Positive'],
  QUEUED: ['Chờ gửi', 'Queued'], SENT: ['Đã gửi', 'Sent'], SUBMITTED: ['Đã phản hồi', 'Submitted'],
};

function usePulseLabels() {
  const { t } = useLocale();
  return (code?: string) => code && labels[code] ? t(...labels[code]) : code || '—';
}

function UrgentReviews({ reviews, action }: { reviews: Review[]; action?: (id: string, action: 'ACK' | 'RESOLVE') => void }) {
  const { t, locale } = useLocale();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!reviews.length) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [reviews.length]);
  if (!reviews.length) return null;
  return <section aria-label={t('Phản hồi cần xử lý gấp', 'Urgent guest feedback')} className="space-y-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-950">
    <h2 className="flex items-center gap-2 font-bold"><AlertTriangle size={17} />{t('Phản hồi cần xử lý gấp', 'Urgent guest feedback')}</h2>
    {reviews.map((row) => {
      const seconds = Math.ceil((Date.parse(row.dueAt!) - now) / 1000);
      const elapsed = Math.abs(seconds);
      const clock = String(Math.floor(elapsed / 60)).padStart(2, '0') + ':' + String(elapsed % 60).padStart(2, '0');
      return <article key={row.id} className="rounded-lg border border-rose-200 bg-white p-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{row.guestName ?? t('Khách', 'Guest')} · {row.rating.toLocaleString(locale)} / 5</strong>
          <strong className="tabular-nums">{seconds <= 0 ? t('Quá hạn', 'Overdue') : t('Còn', 'Remaining')} {clock}</strong></div>
        {row.comment && <p className="mt-1 whitespace-pre-wrap break-words">{row.comment}</p>}
        {row.workflowId && <p className="mt-1 text-xs">{t('Tiếp nhận trong Điều phối phản hồi Aurelia.', 'Acknowledge in the Aurelia feedback desk.')}</p>}
        {action && !row.workflowId && <div className="mt-2 flex flex-wrap gap-2">
          {!row.acknowledgedAt && <button type="button" className="rounded-lg border border-rose-200 px-3 py-1.5" onClick={() => action(row.id, 'ACK')}>{t('Tiếp nhận', 'Acknowledge')}</button>}
          <button type="button" className="rounded-lg bg-rose-800 px-3 py-1.5 text-white" onClick={() => action(row.id, 'RESOLVE')}>{t('Đã xử lý', 'Resolve')}</button>
        </div>}
      </article>;
    })}
  </section>;
}

export function FrontDeskPulse({ scope, canWrite }: { scope: ScopeParams; canWrite: boolean }) {
  const { t } = useLocale();
  const [urgent, setUrgent] = useState<Review[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let open = true;
    const refresh = () => void maisonanApi.getBusiness(scope, 'pulse').then((result) => {
      if (open) setUrgent(result.reviews.filter((row) => row.dueAt && !row.resolvedAt));
    }).catch(() => {});
    refresh();
    const timer = window.setInterval(refresh, 7000);
    return () => { open = false; window.clearInterval(timer); };
  }, [scope]);
  return <>
    <UrgentReviews reviews={urgent} action={canWrite ? (id, action) => {
      setError(false);
      void maisonanApi.businessAction(scope, 'pulse', 'handle', { id, action }).then((result) => {
        const updated = result as Review;
        setUrgent((current) => current.flatMap((row) => row.id === id ? updated.resolvedAt ? [] : [{ ...row, ...updated }] : [row]));
      }).catch(() => setError(true));
    } : undefined} />
    {error && <p role="alert" className="text-sm text-rose-900">{t('Chưa thể cập nhật phản hồi. Vui lòng thử lại.', 'Could not update feedback. Please try again.')}</p>}
  </>;
}

const keywords = ['khách sạn 5 sao Quận 1', 'trà chiều sang trọng Sài Gòn', 'resort biển Phú Quốc'];
export function PulseView({ data, canWrite, busy, act }: ViewProps<PulseWorkspace>) {
  const { t, locale } = useLocale();
  const classify = usePulseLabels();
  const { when } = useBusinessFormat();
  const [tab, setTab] = useState<'feedback' | 'seo'>('feedback');
  const [selectedProperty, setProperty] = useState('');
  const [source, setSource] = useState('');
  const property = data.seo.find((row) => row.propertyId === selectedProperty) ?? data.seo[0];
  const propertyId = property?.propertyId ?? '';
  const scoped = (row: { propertyId: string }) => !propertyId || row.propertyId === propertyId;
  const pick = data.seo.map(({ propertyId: id, propertyName: name }) => ({ id, name }));
  const starOptions = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((score) => ({ id: String(score), name: score.toLocaleString(locale) + ' / 5' }));
  return <>
    <Tabs value={tab} onChange={setTab} items={[['feedback', t('Phản hồi khách hàng', 'Guest Feedback')], ['seo', t('Tăng trưởng & SEO Google', 'Google Growth & SEO')]]} />
    <Panel title={t('Cơ sở', 'Property')}><Select name="property" label={t('Cơ sở', 'Property')} value={propertyId} options={pick} onChange={setProperty} /></Panel>
    {tab === 'feedback' && <>
      <UrgentReviews reviews={data.reviews.filter((row) => scoped(row) && row.dueAt && !row.resolvedAt)}
        action={canWrite ? (id, action) => void act('handle', { id, action }) : undefined} />
      <AureliaFeedbackView data={data} canWrite={canWrite} busy={busy} act={act} propertyId={propertyId} />
      <Panel title={t('Hộp thư phản hồi', 'Feedback inbox')}>
        <Select name="source" label={t('Kênh phản hồi', 'Feedback source')} required={false} value={source} onChange={setSource}
          placeholder={t('Tất cả kênh', 'All sources')} options={['INTERNAL', 'GOOGLE', 'BOOKING', 'AGODA'].map((id) => ({ id, name: classify(id) }))} />
        <Table columns={[t('Khách', 'Guest'), t('Kênh phản hồi', 'Feedback source'), t('Điểm', 'Score'), t('Cảm xúc', 'Sentiment'), t('Nội dung', 'Details'), t('Thời điểm', 'Timestamp'), t('Thao tác', 'Actions')]}
          rows={data.reviews.filter((row) => scoped(row) && (!source || row.source === source)).map((row) => ({
            id: row.id, alert: row.sentiment === 'NEGATIVE' && !row.resolvedAt, cells: [row.guestName || '—',
              classify(row.source) + ' · ' + classify(row.context), row.rating.toLocaleString(locale), classify(row.sentiment), row.comment || '—', when(row.createdAt), row.resolvedAt ? t('Đã xử lý', 'Resolved') : row.workflowId ? t('Điều phối Aurelia', 'Aurelia feedback desk') :
                canWrite && row.sentiment === 'NEGATIVE' ? <button type="button" className={buttonClass} disabled={busy}
                  onClick={() => void act('handle', { id: row.id, action: 'RESOLVE' })}>{t('Đã xử lý', 'Resolve')}</button> : '—'],
          }))} />
      </Panel>
      <Panel title={t('Yêu cầu từ Concierge', 'Concierge requests')}>
        <Table columns={[t('Khách', 'Guest'), t('Nội dung', 'Details'), t('Thời điểm', 'Timestamp'), t('Người thực hiện', 'Assignee'), t('Thao tác', 'Actions')]}
          rows={data.requests.filter((row) => scoped(row) && !row.feedback).map((row) => {
            const task = row.task;
            const assignees = data.requestAssignees.filter((employee) => employee.assignment?.propertyId === row.propertyId)
              .map(({ id, fullName, department }) => ({ id, name: fullName + ' · ' + department }));
            return { id: row.id, cells: [row.guestName || '—', row.message, when(row.createdAt), task?.employeeName ?? '—',
              row.resolvedAt ? t('Đã đóng yêu cầu', 'Request closed') : task?.status === 'COMPLETED' ? t('Chờ khách xác nhận', 'Awaiting guest confirmation') :
                <div className="space-y-2">
                  {canWrite && assignees.length > 0 && (!task || task.status === 'ASSIGNED') &&
                    <Form busy={busy} label={t('Phân công', 'Assign')} onSubmit={(form) => void act('request-task', {
                      id: row.id, action: 'ASSIGN', assigneeId: str(form, 'assigneeId'),
                    })}>
                      <Select name="assigneeId" label={t('Nhân viên thực hiện', 'Assigned employee')} options={assignees}
                        value={undefined} placeholder={t('Chọn nhân viên', 'Choose an employee')} />
                    </Form>}
                  {canWrite && task?.employeeId === data.viewerId &&
                    <button type="button" className={buttonClass} disabled={busy} onClick={() => void act('request-task', {
                      id: row.id, action: task.status === 'ASSIGNED' ? 'START' : 'COMPLETE',
                    })}>{task.status === 'ASSIGNED' ? t('Bắt đầu xử lý', 'Start work') : t('Đã hoàn tất', 'Complete request')}</button>}
                  {task?.status === 'IN_PROGRESS' && task.employeeId !== data.viewerId && t('Đang xử lý', 'In progress')}
                  {!task && !assignees.length && t('Chờ phân công', 'Awaiting assignment')}
                </div>,
            ] };
          })} />
      </Panel>
      <Panel title={t('Hàng đợi khảo sát', 'Survey queue')}>
        {!data.bridgeConfigured && <p className="mb-2 text-sm text-slate-600">{t('Có thể chia sẻ liên kết khảo sát trực tiếp khi cầu nối gửi tin chưa cấu hình.', 'Survey links can be shared directly while the delivery connector is unconfigured.')}</p>}
        <Table columns={[t('Khách', 'Guest'), t('Trạng thái', 'Status'), t('Thời điểm', 'Timestamp'), t('Khảo sát', 'Survey')]}
          rows={data.invites.filter(scoped).map((row) => ({ id: row.id, cells: [row.guestName || '—', classify(row.status) + ' · ' + classify(row.context), when(row.createdAt),
            row.link ? <a className="inline-flex items-center gap-1 underline" href={row.link} target="_blank" rel="noreferrer">{t('Mở liên kết', 'Open link')} <ExternalLink size={13} /></a> : '—'] }))} />
      </Panel>
      {canWrite && propertyId && <Panel title={t('Nhập đánh giá bên ngoài', 'Import an external review')}>
        {data.reviewFeedConfigured && data.canManageSeo && <button type="button" className={buttonClass} disabled={busy} onClick={() => void act('sync', { propertyId })}>{t('Đồng bộ từ cầu nối', 'Sync from connector')}</button>}
        <Form busy={busy} label={t('Lưu phản hồi', 'Save feedback')} onSubmit={(form) => void act('import', { propertyId,
          source: str(form, 'source'), reference: str(form, 'reference'), confirmationCode: str(form, 'confirmationCode'), rating: Number(str(form, 'rating')), comment: str(form, 'comment') })}>
          <Select name="source" label={t('Kênh phản hồi', 'Feedback source')} options={['GOOGLE', 'BOOKING', 'AGODA'].map((id) => ({ id, name: classify(id) }))} />
          <Input name="reference" label={t('Mã đánh giá gốc', 'Original review ID')} maxLength={160} />
          <Input name="confirmationCode" label={t('Mã đặt phòng đã đối chiếu', 'Verified reservation reference')} required={false} maxLength={100} />
          <Select name="rating" label={t('Điểm', 'Score')} options={starOptions} defaultValue="5" />
          <Field label={t('Nội dung', 'Details')}><textarea className={inputClass} name="comment" maxLength={3000} rows={3} /></Field>
        </Form>
      </Panel>}
    </>}
    {tab === 'seo' && property && <>
      <Panel title="Google Maps">
        {property.google ? <p className="text-sm"><strong className="text-2xl text-maisonan-navy">{property.google.average.toLocaleString(locale, { maximumFractionDigits: 2 })} / 5</strong>
          {' · '}{property.google.count.toLocaleString(locale)} {t('đánh giá đã đồng bộ hoặc nhập', 'synced or imported reviews')} · {when(property.google.at)}</p>
          : <p>{t('Chưa có điểm Google của cơ sở.', 'No Google rating data for this property yet.')}</p>}
        {property.reviewUrl && <a className="mt-2 inline-flex items-center gap-1 underline" href={property.reviewUrl} target="_blank" rel="noreferrer">{t('Mở trang đánh giá', 'Open review page')} <ExternalLink size={13} /></a>}
      </Panel>
      <Panel title={t('Thứ hạng tìm kiếm địa phương', 'Local search rankings')}>
        <ul className="mb-3 grid gap-1 text-sm">{keywords.map((word) => {
          const latest = property.rank.find((row) => row.keyword.toLocaleLowerCase('vi-VN') === word.toLocaleLowerCase('vi-VN'));
          return <li key={word} className="rounded-lg bg-maisonan-canvas px-3 py-2">{word} · {latest ? '#' + latest.position : t('Chưa đo', 'Not measured')}</li>;
        })}</ul>
        <Table columns={[t('Từ khóa', 'Keyword'), t('Vị trí', 'Position'), t('Khu vực', 'Area'), t('Nguồn', 'Source'), t('Ngày đo', 'Observation date')]}
          rows={property.rank.map((row, index) => ({ id: row.at + index, cells: [row.keyword, row.position, row.location, row.source, when(row.at)] }))} />
        {canWrite && data.canManageSeo && <Form busy={busy} label={t('Ghi nhận thứ hạng', 'Record ranking')} onSubmit={(form) => void act('rank', {
          propertyId, keyword: str(form, 'keyword'), position: Number(str(form, 'position')), location: str(form, 'location'), source: str(form, 'source'),
        })}>
          <Input name="keyword" label={t('Từ khóa', 'Keyword')} />
          <Input name="position" type="number" min={1} max={100} label={t('Vị trí', 'Position')} />
          <Input name="location" label={t('Khu vực đo', 'Search location')} />
          <Input name="source" label={t('Nguồn đo', 'Measurement source')} />
        </Form>}
      </Panel>
      <Panel title={t('Nội dung SEO trang đặt trải nghiệm', 'Booking page SEO content')}>
        <a href={'/guest?property=' + encodeURIComponent(propertyId)} target="_blank" rel="noreferrer" className="mb-2 inline-block text-sm underline">{t('Xem trang đặt trải nghiệm', 'View experience booking page')}</a>
        {canWrite && data.canManageSeo ? <Form key={propertyId} busy={busy} label={t('Lưu nội dung SEO', 'Save SEO content')} onSubmit={(form) => void act('seo', {
          propertyId, reviewUrl: str(form, 'reviewUrl'), title: str(form, 'title'), description: str(form, 'description'), content: str(form, 'content'),
        })}>
          <Input name="reviewUrl" type="url" maxLength={400} defaultValue={property.reviewUrl} label={t('Liên kết đánh giá Google Maps', 'Google Maps review link')} required={false} />
          <Input name="title" maxLength={100} defaultValue={property.title} label={t('Tiêu đề SEO', 'SEO title')} required={false} />
          <Input name="description" maxLength={200} defaultValue={property.description} label={t('Mô tả tìm kiếm', 'Search description')} required={false} />
          <Field label={t('Nội dung trang', 'Page content')}><textarea className={inputClass} name="content" rows={5} maxLength={12000} defaultValue={property.content} /></Field>
        </Form> : <p>{property.title} · {property.description}</p>}
      </Panel>
    </>}
  </>;
}
