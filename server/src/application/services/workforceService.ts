import { randomUUID } from 'node:crypto';
import { workspace, workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { ResolvedScope, hasPermission } from '../../domain/services/rbacPolicy';
import { ForbiddenError } from './dashboardService';
import { assertPropertyInScope, NotFoundError, ValidationError } from './operationsService';
import { automationEnabled, logAutomation } from './automationState';
import { BusinessInput, field, integer } from './businessValidation';
import { businessDate } from '../../intelligence/operatingSignals';

interface Shift { id: string; userId: string; propertyId: string; start: string; end?: string; floorId?: string }
interface PayrollPolicy {
  monthlyBase: number; standardMinutes: number; shiftMinutes: number; overtimePct: number; nightPct: number;
  roomBonus: number; upsellPct: number; insurance: number; tax: number;
}
const policyFields = ['monthlyBase', 'standardMinutes', 'shiftMinutes', 'overtimePct', 'nightPct', 'roomBonus', 'upsellPct', 'insurance', 'tax'] as const;
interface PayrollRow {
  userId: string; name: string; workDays: number; regular: number; overtime: number; night: number; rooms: number; upsell: number; base: number;
  overtimePay: number; nightPay: number; productivity: number; serviceCharge: number; insurance: number; tax: number; gross: number; net: number;
}
interface PayrollDraft {
  id: string; propertyId: string; period: string; currency: string; revenue: number; pool: number; rows: PayrollRow[];
  createdAt: string; manager?: string; accountant?: string;
  attendanceLockedAt?: string;
  attendanceReview?: AttendanceReview[];
}

type AttendanceException = 'NO_WORK' | 'UNPAID_LEAVE' | 'EXITED';
interface AttendanceReview {
  userId: string; name: string;
  status: AttendanceException | 'MISSING' | 'OPEN_SHIFT' | 'NEW_EMPLOYEE' | 'INACTIVE_ACCOUNT' | 'MISSING_POLICY' | 'EARNINGS_REVIEW';
  blocksApproval: boolean;
}

const state = () => workspaceAttribute('workforce', () => ({
  shifts: [] as Shift[], policies: new Map<string, PayrollPolicy>(), drafts: [] as PayrollDraft[],
  upsell: new Map<string, { userId: string; propertyId: string }>(),
  attendanceExceptions: new Map<string, AttendanceException>(),
}));
const scopeKey = (propertyId: string, userId: string) => `${propertyId}/${userId}`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const currentMonth = () => businessDate().slice(0, 7);
const localDay = (value: string) => new Date(Date.parse(value) + 7 * 3600000).toISOString().slice(0, 10);
const midnight = (date: string) => Date.parse(date + 'T00:00:00+07:00');
const dayMs = 86400000;
const minute = 60000;
const nextMonth = (period: string) => {
  const next = new Date(period + '-01T00:00:00Z');
  next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString().slice(0, 7);
};
const touches = (start: string, end: string | undefined, period: string) =>
  Date.parse(start) < midnight(nextMonth(period) + '-01') && (!end || Date.parse(end) > midnight(period + '-01'));
const exceptionKey = (propertyId: string, period: string, userId: string) => `${propertyId}/${period}/${userId}`;
function assertUnlocked(propertyId: string, start: string, end?: string) {
  if (state().drafts.some((draft) => draft.propertyId === propertyId && (draft.attendanceLockedAt || draft.manager) &&
      touches(start, end, draft.period))) throw new ValidationError('Kỳ chấm công đã khóa.');
}
const periodValue = (input: BusinessInput) => {
  const value = field(input, 'period', 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value) || value > currentMonth()) throw new ValidationError('Chọn kỳ lương hợp lệ.');
  return value;
};
const manager = (scope: ResolvedScope) => ['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode) && hasPermission(scope.user, 'operations:write');
const accountant = (scope: ResolvedScope) => scope.user.roleCode === 'FINANCE_AUDITOR' && hasPermission(scope.user, 'finance:audit');
const enforceManager = (scope: ResolvedScope) => { if (!manager(scope)) throw new ForbiddenError('Cần quyền quản lý cơ sở.'); };
const audit = (scope: ResolvedScope, action: string, id: string, propertyId: string) => repo.appendAuditLog({
  id: randomUUID(), action, actorName: scope.user.fullName, actorRole: scope.user.roleCode, resourceType: 'Payroll', resourceId: id,
  scopeContext: propertyId, createdAt: new Date().toISOString(),
});

export async function workforceRoster(propertyIds: string[]) {
  return workspace().tx.user.findMany({
    where: { isActive: true, status: 'ACTIVE', assignment: { propertyId: { in: propertyIds } } },
    select: { id: true, fullName: true, department: true, assignment: { select: { propertyId: true } } },
    orderBy: { fullName: 'asc' },
  });
}

const payrollRoster = (propertyId: string) => workspace().tx.user.findMany({
  where: { assignment: { propertyId }, status: { in: ['ACTIVE', 'SUSPENDED'] } },
  select: { id: true, fullName: true, createdAt: true, isActive: true, status: true },
  orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
});

export async function housekeepingOnDuty(propertyId: string, floorId: string, freeNames: Set<string>) {
  const roster = await workforceRoster([propertyId]);
  const duty = new Set(state().shifts.filter((shift) => shift.propertyId === propertyId && shift.floorId === floorId &&
    !shift.end && Date.now() - Date.parse(shift.start) < 16 * 3600000).map((shift) => shift.userId));
  return roster.find((user) => /housekeeping|buồng phòng/i.test(user.department) && duty.has(user.id) && !freeNames.has(user.fullName));
}

function attendance(shifts: Shift[], policy: PayrollPolicy, period: string) {
  const daily = new Map<string, { worked: number; night: number }>();
  for (const shift of shifts) {
    if (!shift.end) continue;
    const start = Date.parse(shift.start), end = Date.parse(shift.end);
    for (let date = midnight(localDay(shift.start)); date < end; date += dayMs) {
      const label = localDay(new Date(date).toISOString());
      if (!label.startsWith(period)) continue;
      const from = Math.max(start, date), until = Math.min(end, date + dayMs);
      const overlap = (low: number, high: number) => Math.max(0, Math.min(until, high) - Math.max(from, low));
      const totals = daily.get(label) ?? { worked: 0, night: 0 };
      totals.worked += (until - from) / minute;
      totals.night += (overlap(date, date + 6 * 3600000) + overlap(date + 22 * 3600000, date + dayMs)) / minute;
      daily.set(label, totals);
    }
  }
  const blocks = [...daily.values()];
  return {
    workDays: blocks.length, regular: Math.round(sum(blocks.map((row) => Math.min(row.worked, policy.shiftMinutes)))),
    overtime: Math.round(sum(blocks.map((row) => Math.max(0, row.worked - policy.shiftMinutes)))),
    night: Math.round(sum(blocks.map((row) => row.night))),
  };
}

class WorkforceService {
  public myEstimate(scope: ResolvedScope) {
    const draft = state().drafts.find((item) => item.period === currentMonth() && scope.allowedPropertyIds.includes(item.propertyId) &&
      item.rows.some((row) => row.userId === scope.user.id));
    const row = draft?.rows.find((line) => line.userId === scope.user.id);
    return row && draft ? { net: row.net, currency: draft.currency, period: draft.period, finalized: Boolean(draft.manager && draft.accountant) } : null;
  }

  public async view(scope: ResolvedScope) {
    const allowed = new Set(scope.allowedPropertyIds);
    const manage = manager(scope), finance = accountant(scope);
    const properties = repo.getProperties().filter((property) => allowed.has(property.id)).map(({ id, name, currency }) => ({ id, name, currency }));
    return {
      manage, finance, period: currentMonth(), propertyId: scope.user.propertyId, properties,
      floors: repo.getFloors(scope.allowedPropertyIds).map(({ id, propertyId, name }) => ({ id, propertyId, name })),
      roster: manage ? await workforceRoster(scope.allowedPropertyIds) : [],
      policies: manage ? [...state().policies].filter(([key]) => allowed.has(key.split('/')[0])).map(([key, policy]) => ({ key, ...policy })) : [],
      shifts: state().shifts.filter((shift) => allowed.has(shift.propertyId) && shift.userId === scope.user.id).slice(0, 30),
      upsellItems: manage ? repo.getFolios(scope.allowedPropertyIds).filter((folio) => folio.status !== 'VOID' && folio.balance <= 0)
        .flatMap((folio) => folio.items.filter((line) => line.category !== 'ROOM_CHARGE' && line.amount > 0 && localDay(line.postedAt).startsWith(currentMonth()) &&
          !state().upsell.has(line.id)).map((line) => ({ id: line.id, label: line.description, amount: line.amount, propertyId: folio.propertyId }))) : [],
      drafts: state().drafts.filter((draft) => allowed.has(draft.propertyId))
        .map((draft) => ({
          ...draft, rows: draft.rows.filter((row) => manage || finance || row.userId === scope.user.id),
          attendanceReview: draft.attendanceReview?.filter((row) => manage || finance || row.userId === scope.user.id),
        }))
        .filter((draft) => draft.rows.length > 0 || draft.attendanceReview?.length)
        .map((draft) => manage || finance ? draft : { ...draft, revenue: 0, pool: 0 }),
    };
  }

  public punch(scope: ResolvedScope, input: BusinessInput) {
    const propertyId = scope.user.propertyId;
    if (!propertyId) throw new ForbiddenError('Cần được phân công tại một cơ sở để chấm công.');
    assertPropertyInScope(scope, propertyId);
    const active = state().shifts.find((row) => row.userId === scope.user.id && !row.end);
    const now = new Date().toISOString();
    if (input.action === 'OUT') {
      if (!active || active.propertyId !== propertyId) throw new ValidationError('Bạn chưa chấm công vào ca tại cơ sở này.');
      if (Date.parse(now) - Date.parse(active.start) > 24 * 3600000) throw new ValidationError('Ca vượt quá 24 giờ. Quản lý cần xác nhận giờ kết thúc ca.');
      assertUnlocked(propertyId, active.start, now);
      active.end = now;
      return active;
    }
    if (input.action !== 'IN' || active) throw new ValidationError('Bạn đang có ca làm chưa kết thúc hoặc thao tác không hợp lệ.');
    assertUnlocked(propertyId, now, new Date(Date.now() + 1).toISOString());
    const floorId = typeof input.floorId === 'string' && input.floorId ? input.floorId : undefined;
    if (floorId && !repo.getFloors([propertyId]).some((floor) => floor.id === floorId)) throw new ValidationError('Tầng không thuộc cơ sở hiện tại.');
    const shift = { id: randomUUID(), userId: scope.user.id, propertyId, start: now, floorId };
    state().shifts.unshift(shift);
    return shift;
  }

  public async correctShift(scope: ResolvedScope, input: BusinessInput) {
    enforceManager(scope);
    const propertyId = field(input, 'propertyId'), userId = field(input, 'userId');
    assertPropertyInScope(scope, propertyId);
    const start = field(input, 'start'), end = field(input, 'end');
    if (![start, end].every((value) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value))) ||
      Date.parse(end) <= Date.parse(start) || Date.parse(end) - Date.parse(start) > dayMs || Date.parse(end) > Date.now()) {
      throw new ValidationError('Nhập giờ vào và ra hợp lệ, trong cùng một ca tối đa 24 giờ.');
    }
    assertUnlocked(propertyId, start, end);
    if (!(await payrollRoster(propertyId)).some((user) => user.id === userId)) throw new NotFoundError('Không tìm thấy nhân viên thuộc cơ sở.');
    const active = state().shifts.find((shift) => shift.propertyId === propertyId && shift.userId === userId && !shift.end);
    if (active) assertUnlocked(propertyId, active.start);
    if (state().shifts.some((shift) => shift !== active && shift.userId === userId && Date.parse(shift.start) < Date.parse(end) &&
      (!shift.end || Date.parse(shift.end) > Date.parse(start)))) throw new ValidationError('Ca đã trùng với bản ghi chấm công.');
    const line = active ?? { id: randomUUID(), propertyId, userId, start };
    Object.assign(line, { start, end });
    if (!active) state().shifts.unshift(line);
    audit(scope, 'ATTENDANCE_CORRECTED', line.id, propertyId);
    return line;
  }

  public async savePolicy(scope: ResolvedScope, input: BusinessInput) {
    enforceManager(scope);
    const propertyId = field(input, 'propertyId'), userId = field(input, 'userId');
    assertPropertyInScope(scope, propertyId);
    if (!(await workforceRoster([propertyId])).some((user) => user.id === userId)) throw new NotFoundError('Không tìm thấy nhân viên thuộc cơ sở.');
    const limits = { monthlyBase: 1e9, standardMinutes: 44640, shiftMinutes: 1440, overtimePct: 500, nightPct: 500, roomBonus: 1e7, upsellPct: 100, insurance: 1e9, tax: 1e9 };
    const rule = Object.fromEntries(policyFields.map((key) => [key, integer(input, key, key === 'shiftMinutes' || key === 'standardMinutes' ? 1 : 0, limits[key])])) as unknown as PayrollPolicy;
    state().policies.set(scopeKey(propertyId, userId), rule);
    audit(scope, 'PAYROLL_POLICY_UPDATED', userId, propertyId);
    return rule;
  }

  public async attributeUpsell(scope: ResolvedScope, input: BusinessInput) {
    enforceManager(scope);
    const propertyId = field(input, 'propertyId'), userId = field(input, 'userId'), itemId = field(input, 'itemId');
    assertPropertyInScope(scope, propertyId);
    const user = (await workforceRoster([propertyId])).find((row) => row.id === userId);
    const folio = repo.getFolios([propertyId]).find((row) => row.items.some((item) => item.id === itemId && item.category !== 'ROOM_CHARGE' && item.amount > 0));
    if (!user || !/front office|lễ tân/i.test(user.department) || !folio || folio.status === 'VOID' || folio.balance > 0 || state().upsell.has(itemId)) {
      throw new ValidationError('Chọn giao dịch đã thu đủ, chưa ghi thưởng và nhân viên lễ tân của cơ sở.');
    }
    state().upsell.set(itemId, { propertyId, userId });
    audit(scope, 'UPSELL_ATTRIBUTED', itemId, propertyId);
    return { recorded: true };
  }

  public async run(scope: ResolvedScope, input: BusinessInput) {
    enforceManager(scope);
    const propertyId = field(input, 'propertyId'), period = periodValue(input);
    assertPropertyInScope(scope, propertyId);
    if (!automationEnabled(propertyId, 'PAYROLL')) throw new ValidationError('Cần bật quy tắc tính lương tự động cho cơ sở.');
    const property = repo.getProperties().find((row) => row.id === propertyId);
    if (!property) throw new NotFoundError('Không tìm thấy cơ sở.');
    const old = state().drafts.find((item) => item.propertyId === propertyId && item.period === period);
    if (old?.manager || old?.accountant || old?.attendanceLockedAt) throw new ValidationError('Kỳ lương đã khóa hoặc đã có người duyệt.');
    const propertyShifts = state().shifts.filter((shift) => shift.propertyId === propertyId && touches(shift.start, shift.end, period));
    const shiftsByEmployee = new Map<string, Shift[]>();
    for (const shift of propertyShifts) {
      const shifts = shiftsByEmployee.get(shift.userId);
      if (shifts) shifts.push(shift);
      else shiftsByEmployee.set(shift.userId, [shift]);
    }
    const roster = (await payrollRoster(propertyId)).filter((user) => shiftsByEmployee.has(user.id) ||
      localDay(user.createdAt.toISOString()).slice(0, 7) <= period && (user.isActive || state().policies.has(scopeKey(propertyId, user.id))));
    if (!roster.length) throw new ValidationError('Cơ sở chưa có nhân sự được phân công.');
    const folios = repo.getFolios([propertyId]).filter((folio) => folio.currency === property.currency && folio.status !== 'VOID');
    const revenue = Math.max(0, sum(folios.flatMap((folio) => [
      ...folio.payments.filter((row) => localDay(row.createdAt).startsWith(period)).map((row) => row.amount),
      ...folio.refunds.filter((row) => localDay(row.createdAt).startsWith(period)).map((row) => -row.amount),
    ])));
    const pool = Math.round(revenue * 0.05);
    const tasks = repo.getHousekeepingTasks([propertyId]).filter((task) => task.status === 'INSPECTED' && task.taskType !== 'INSPECTION' &&
      task.inspectedAt && localDay(task.inspectedAt).startsWith(period));
    const names = new Map<string, number>();
    for (const user of roster) names.set(user.fullName, (names.get(user.fullName) ?? 0) + 1);
    const attributedUpsell = new Map<string, number>();
    for (const folio of folios.filter((row) => row.balance <= 0)) {
      for (const item of folio.items) {
        const userId = state().upsell.get(item.id)?.userId;
        if (userId && localDay(item.postedAt).startsWith(period)) {
          attributedUpsell.set(userId, (attributedUpsell.get(userId) ?? 0) + item.amount);
        }
      }
    }
    const attendanceReview: AttendanceReview[] = [];
    const rows = roster.flatMap((user) => {
      const review = (status: AttendanceReview['status'], blocksApproval = true) => {
        attendanceReview.push({ userId: user.id, name: user.fullName, status, blocksApproval });
        return [];
      };
      const shifts = shiftsByEmployee.get(user.id) ?? [];
      const rooms = tasks.filter((task) => task.assigneeId === user.id ||
        (!task.assigneeId && names.get(user.fullName) === 1 && task.assignedTo === user.fullName)).length;
      const upsell = attributedUpsell.get(user.id) ?? 0;
      const policy = state().policies.get(scopeKey(propertyId, user.id));
      if (shifts.some((shift) => !shift.end)) return review('OPEN_SHIFT');
      if (!shifts.length) {
        const confirmed = state().attendanceExceptions?.get(exceptionKey(propertyId, period, user.id));
        if (confirmed && (rooms * (policy?.roomBonus ?? 1) || upsell * (policy?.upsellPct ?? 1))) return review('EARNINGS_REVIEW');
        if (confirmed) return review(confirmed, false);
        if (!user.isActive || user.status === 'SUSPENDED') return review('INACTIVE_ACCOUNT');
        if (localDay(user.createdAt.toISOString()).startsWith(period)) return review('NEW_EMPLOYEE');
        return review('MISSING');
      }
      if (!policy) return review('MISSING_POLICY');
      const hours = attendance(shifts, policy, period);
      const minuteRate = policy.monthlyBase / policy.standardMinutes;
      return [{
        userId: user.id, name: user.fullName, ...hours, rooms, upsell, base: Math.round(hours.regular * minuteRate),
        overtimePay: Math.round(hours.overtime * minuteRate * policy.overtimePct / 100),
        nightPay: Math.round(hours.night * minuteRate * policy.nightPct / 100),
        productivity: rooms * policy.roomBonus + Math.round(upsell * policy.upsellPct / 100), insurance: policy.insurance, tax: policy.tax,
      }];
    });
    const totalMinutes = sum(rows.map((row) => row.regular));
    let accumulated = 0;
    const calculated = rows.map((row) => {
      const allocated = totalMinutes ? Math.round(pool * (accumulated + row.regular) / totalMinutes) - Math.round(pool * accumulated / totalMinutes) : 0;
      accumulated += row.regular;
      const gross = row.base + row.overtimePay + row.nightPay + row.productivity + allocated;
      return { ...row, serviceCharge: allocated, gross, net: gross - row.insurance - row.tax };
    });
    const draft: PayrollDraft = { id: old?.id ?? randomUUID(), propertyId, period, currency: property.currency, revenue, pool,
      rows: calculated, attendanceReview, createdAt: new Date().toISOString() };
    if (old) state().drafts.splice(state().drafts.indexOf(old), 1);
    state().drafts.unshift(draft);
    audit(scope, 'PAYROLL_DRAFT_CREATED', draft.id, propertyId);
    logAutomation(propertyId, 'PAYROLL', 'Đã tạo bảng lương nháp kỳ ' + period + '.', 'WAITING');
    return draft;
  }

  public async confirmAttendance(scope: ResolvedScope, input: BusinessInput) {
    enforceManager(scope);
    const propertyId = field(input, 'propertyId'), userId = field(input, 'userId'), period = periodValue(input);
    assertPropertyInScope(scope, propertyId);
    assertUnlocked(propertyId, period + '-01T00:00:00+07:00', nextMonth(period) + '-01T00:00:00+07:00');
    const status = field(input, 'status');
    if (status !== 'NO_WORK' && status !== 'UNPAID_LEAVE' && status !== 'EXITED') throw new ValidationError('Chọn lý do xác nhận không phát sinh công.');
    const reason = field(input, 'reason', 300);
    if (!(await payrollRoster(propertyId)).some((user) => user.id === userId)) throw new NotFoundError('Không tìm thấy nhân viên thuộc cơ sở.');
    if (state().shifts.some((shift) => shift.propertyId === propertyId && shift.userId === userId && touches(shift.start, shift.end, period))) {
      throw new ValidationError('Nhân viên có ca ghi nhận trong kỳ. Kiểm tra giờ công trước khi xác nhận.');
    }
    const workforce = state();
    (workforce.attendanceExceptions ??= new Map()).set(exceptionKey(propertyId, period, userId), status);
    repo.appendAuditLog({ id: randomUUID(), action: 'ATTENDANCE_EXCEPTION_CONFIRMED', actorName: scope.user.fullName,
      actorRole: scope.user.roleCode, resourceType: 'Payroll', resourceId: userId, scopeContext: propertyId, details: `${period} · ${status} · ${reason}`,
      createdAt: new Date().toISOString() });
    return { confirmed: true };
  }

  public async lockAttendance(scope: ResolvedScope, input: BusinessInput) {
    enforceManager(scope);
    const period = periodValue(input);
    if (period >= currentMonth()) throw new ValidationError('Chỉ khóa chấm công sau khi kỳ lương kết thúc.');
    const draft = await this.run(scope, input);
    if (draft.attendanceReview?.some((entry) => entry.blocksApproval)) {
      throw new ValidationError('Chấm công chưa đủ. Bổ sung các dòng cần xử lý rồi tính lại trước khi khóa.');
    }
    draft.attendanceLockedAt = new Date().toISOString();
    audit(scope, 'ATTENDANCE_PERIOD_LOCKED', draft.id, draft.propertyId);
    return draft;
  }

  public reopenAttendance(scope: ResolvedScope, input: BusinessInput) {
    enforceManager(scope);
    const draft = state().drafts.find((item) => item.id === field(input, 'id'));
    if (!draft) throw new NotFoundError('Không tìm thấy bảng lương.');
    assertPropertyInScope(scope, draft.propertyId);
    if (!draft.attendanceLockedAt || draft.manager || draft.accountant) throw new ValidationError('Chỉ mở lại kỳ đã khóa và chưa được duyệt.');
    delete draft.attendanceLockedAt;
    audit(scope, 'ATTENDANCE_PERIOD_REOPENED', draft.id, draft.propertyId);
    return { reopened: true };
  }

  public approve(scope: ResolvedScope, input: BusinessInput) {
    const id = field(input, 'id');
    const draft = state().drafts.find((row) => row.id === id);
    if (!draft) throw new NotFoundError('Không tìm thấy bảng lương.');
    assertPropertyInScope(scope, draft.propertyId);
    if (!manager(scope) && !accountant(scope) || accountant(scope) && !draft.manager) {
      throw new ForbiddenError('Cần quản lý duyệt trước và kế toán xác nhận ở bước kế tiếp.');
    }
    if (!draft.attendanceLockedAt && !draft.manager) throw new ValidationError('Cần khóa chấm công trước khi duyệt bảng lương.');
    if (draft.rows.some((row) => row.net < 0)) throw new ValidationError('Cần rà soát các dòng có số tiền thực nhận âm trước khi duyệt.');
    if (manager(scope) && !draft.manager && draft.accountant !== scope.user.id) draft.manager = scope.user.id;
    else if (accountant(scope) && draft.manager && !draft.accountant && draft.manager !== scope.user.id) draft.accountant = scope.user.id;
    else throw new ForbiddenError('Cần quản lý duyệt trước và kế toán xác nhận ở bước kế tiếp.');
    audit(scope, draft.accountant ? 'PAYROLL_FINANCE_APPROVED' : 'PAYROLL_MANAGER_APPROVED', id, draft.propertyId);
    logAutomation(draft.propertyId, 'PAYROLL', draft.accountant ? 'Kế toán đã duyệt bảng lương.' : 'Quản lý đã duyệt bảng lương, chờ kế toán.', draft.accountant ? 'DONE' : 'WAITING');
    return { approved: Boolean(draft.manager && draft.accountant) };
  }
}

export const workforceService = new WorkforceService();

