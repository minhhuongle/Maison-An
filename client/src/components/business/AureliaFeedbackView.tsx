import { useLocale } from '../../config/language';
import type { PulseWorkspace } from '../../types/experiences';
import { buttonClass, Field, Form, inputClass, Panel, Select, str, useBusinessFormat } from './BusinessControls';
import type { ViewProps } from './BusinessWorkspace';

const categories: Record<string, [string, string]> = {
  ROOM_QUALITY: ['Chất lượng phòng nghỉ', 'Room quality'], STAFF: ['Thái độ nhân viên', 'Staff service'],
  HOUSEKEEPING: ['Dịch vụ buồng phòng', 'Housekeeping'], TEA: ['Trà chiều', 'Afternoon tea'], POOL: ['Hồ bơi', 'Pool'],
  SKY_BAR: ['Sky Bar', 'Sky Bar'], BILLING: ['Hóa đơn', 'Billing'], AMENITIES: ['Tiện nghi', 'Amenities'],
  SUPPORT: ['Yêu cầu hỗ trợ', 'Support request'], COMPLAINT: ['Khiếu nại khác', 'Other complaint'],
};
const statuses: Record<string, [string, string]> = {
  SUBMITTED: ['Chờ tiếp nhận', 'Awaiting acknowledgment'], RECEIVED: ['Đã tiếp nhận', 'Received'], ASSIGNED: ['Đã phân công', 'Assigned'],
  IN_PROGRESS: ['Đang xử lý', 'In progress'], MANAGER_REVIEW: ['Chờ quản lý duyệt', 'Awaiting manager review'],
  COMPLETED: ['Chờ khách xác nhận', 'Awaiting guest confirmation'], CONFIRMED: ['Đã đóng', 'Closed'],
};

type FeedbackViewProps = Pick<ViewProps<PulseWorkspace>, 'data' | 'canWrite' | 'busy' | 'act'> & { propertyId: string };

export function AureliaFeedbackView({ data, canWrite, busy, act, propertyId }: FeedbackViewProps) {
  const { t, locale } = useLocale();
  const { when } = useBusinessFormat();
  const rows = data.requests.filter((row) => row.feedback && row.propertyId === propertyId);
  const report = data.feedbackReport.find((row) => row.propertyId === propertyId);
  const number = (value: number | null) => value === null ? '—' : value.toLocaleString(locale, { maximumFractionDigits: 1 });
  return <Panel title={t('Điều phối phản hồi Aurelia', 'Aurelia feedback desk')}>
    {report && <>
      <dl className="grid gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {[[t('Tổng phản hồi', 'Total feedback'), number(report.total)], [t('Chưa hoàn thành', 'Open'), number(report.open)],
          [t('Đã hoàn thành', 'Completed'), number(report.completed)], [t('Hài lòng trung bình', 'Average satisfaction'), report.averageRating === null ? '—' : `${number(report.averageRating)} / 5`],
          [t('Thời gian xử lý trung bình', 'Average resolution time'), report.averageMinutes === null ? '—' : `${number(report.averageMinutes)} ${t('phút', 'min')}`]].map(([label, value]) =>
          <div key={label} className="rounded-lg border border-maisonan-line bg-white p-3"><dt className="text-xs text-slate-600">{label}</dt><dd className="text-lg font-bold">{value}</dd></div>)}
      </dl>
      {report.departments.length > 0 && <ul className="my-3 flex flex-wrap gap-2" aria-label={t('Phản hồi theo bộ phận', 'Feedback by department')}>
        {report.departments.map(({ department, count }) => <li key={department} className="rounded border border-maisonan-line px-2 py-1 text-xs">{department} · {number(count)}</li>)}
      </ul>}
    </>}
    {!rows.length && <p className="mt-3 text-sm text-slate-600">{t('Chưa có phản hồi từ cổng khách Aurelia.', 'No feedback from Aurelia guests yet.')}</p>}
    <div className="mt-3 grid gap-3">
      {rows.map((row) => {
        const feedback = row.feedback!;
        const assignees = data.requestAssignees.filter((employee) => employee.assignment?.propertyId === row.propertyId);
        const manages = data.managesProperty || (data.viewerDepartment === feedback.department && assignees.length > 0);
        const ownsTask = row.task?.employeeId === data.viewerId;
        const update = (action: string, fields?: Record<string, string>) => void act('request-task', { id: row.id, action, ...fields });
        return <article key={row.id} className="grid gap-3 rounded-xl border border-maisonan-line bg-white p-4 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2"><strong>{t(...categories[feedback.category])}</strong>
              <span className={'rounded px-2 py-1 text-xs font-semibold ' + (feedback.priority === 'HIGH' ? 'bg-rose-100 text-rose-900' : 'bg-maisonan-canvas text-[#805d15]')}>
                {feedback.priority === 'HIGH' ? t('Ưu tiên cao', 'High priority') : t('Thông thường', 'Normal priority')}</span></div>
            <p className="text-xs text-slate-600">{row.guestName || t('Khách', 'Guest')} · {when(row.createdAt)} · {row.id}</p>
            <p className="whitespace-pre-wrap break-words">{row.message}</p>
            <p className="text-xs text-slate-600">{[feedback.department, row.task?.employeeName, feedback.related?.label, feedback.rating === undefined ? '' : `${number(feedback.rating)} / 5`].filter(Boolean).join(' · ')}</p>
            {feedback.result && <p className="whitespace-pre-wrap break-words"><strong>{t('Kết quả xử lý', 'Resolution')}</strong> {feedback.result}</p>}
          </div>
          <div className="space-y-2">
            <p className="font-semibold">{t(...statuses[row.status])}</p>
            {canWrite && data.canReceiveFeedback && row.status === 'SUBMITTED' &&
              <button type="button" className={buttonClass} disabled={busy} onClick={() => update('RECEIVE')}>{t('Tiếp nhận', 'Acknowledge')}</button>}
            {canWrite && manages && assignees.length > 0 && ['RECEIVED', 'ASSIGNED'].includes(row.status) &&
              <Form busy={busy} label={t('Phân công', 'Assign')} onSubmit={(form) => update('ASSIGN', { assigneeId: str(form, 'assigneeId') })}>
                <Select name="assigneeId" label={t('Nhân viên thực hiện', 'Assigned employee')} options={assignees.map((employee) => ({
                  id: employee.id, name: employee.fullName + ' · ' + employee.department,
                }))} />
              </Form>}
            {canWrite && ownsTask && row.status === 'ASSIGNED' &&
              <button type="button" className={buttonClass} disabled={busy} onClick={() => update('START')}>{t('Bắt đầu xử lý', 'Start work')}</button>}
            {canWrite && ownsTask && row.status === 'IN_PROGRESS' &&
              <Form busy={busy} label={t('Hoàn tất xử lý', 'Complete work')} onSubmit={(form) => update('COMPLETE', { result: str(form, 'result') })}>
                <Field label={t('Kết quả xử lý', 'Resolution')}><textarea name="result" className={inputClass} required maxLength={1000} rows={2} /></Field>
              </Form>}
            {canWrite && manages && row.status === 'MANAGER_REVIEW' &&
              <button type="button" className={buttonClass} disabled={busy} onClick={() => update('REVIEW')}>{t('Duyệt kết quả', 'Approve resolution')}</button>}
          </div>
        </article>;
      })}
    </div>
  </Panel>;
}
