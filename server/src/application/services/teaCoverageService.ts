import { randomUUID } from 'node:crypto';
import { workspace, workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { teaTables, teaTimes } from '../../domain/entities/experience';
import type { Property } from '../../domain/entities/hospitality';
import { addDays } from '../../domain/services/businessDate';
import type { ResolvedScope } from '../../domain/services/rbacPolicy';
import { auditAutomation, automationEnabled, canManageAutomation, logAutomation } from './automationState';
import { choice, field, type BusinessInput } from './businessValidation';
import { experienceState } from './experienceState';
import { localTime, overlaps, propertyDay } from './experienceOpsState';
import { ForbiddenError } from './dashboardService';
import { assertPropertyInScope, NotFoundError, ValidationError } from './operationsService';

interface DeskShift { id: string; propertyId: string; userId: string; day: string; start: string; end: string }
interface Cover {
  id: string; propertyId: string; day: string; start: string; end: string; occupancy: number; deskRooms: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED'; staffId?: string; staffName?: string; reviewedBy?: string; reviewedAt?: string;
}
const state = () => workspaceAttribute('teaCoverage', () => ({ shifts: [] as DeskShift[], proposals: [] as Cover[] }));
const eligibleDepartment = (department: string) => /front desk|front office|lễ tân/i.test(department);
const manager = (scope: ResolvedScope) => {
  if (!canManageAutomation(scope)) throw new ForbiddenError('Cần quyền quản lý cơ sở để phân ca.');
};
const interval = /^([01]\d|2[0-3]):[0-5]\d$/;

async function deskRoster(ids: string[]) {
  const staff = await workspace().tx.user.findMany({
    where: { isActive: true, status: 'ACTIVE', assignment: { propertyId: { in: ids } } },
    select: { id: true, fullName: true, department: true, assignment: { select: { propertyId: true } } },
    orderBy: { fullName: 'asc' },
  });
  return staff.filter((user) => eligibleDepartment(user.department))
    .map((user) => ({ id: user.id, name: user.fullName, propertyId: user.assignment!.propertyId! }));
}

export function teaPeaks(property: Property) {
  if (property.status !== 'OPERATIONAL' || property.currency !== 'VND' || !automationEnabled(property.id, 'TEA_STAFF_COVERAGE')) return [];
  const now = new Date().toISOString();
  const reservations = repo.getReservations([property.id]);
  const bookings = experienceState().bookings.filter((row) => row.propertyId === property.id && row.service === 'TEA' &&
    (row.status === 'CONFIRMED' || row.status === 'ARRIVED'));
  const today = propertyDay(property);
  const windows: Omit<Cover, 'id' | 'status'>[] = [];
  for (const day of [today, addDays(today, 1)]) {
    const arrivals = reservations.filter((row) => row.checkInDate === day && row.status === 'CONFIRMED')
      .reduce((total, row) => total + row.rooms.filter((room) => room.status === 'RESERVED').length, 0);
    const departures = reservations.filter((row) => row.checkOutDate === day && (row.status === 'CONFIRMED' || row.status === 'CHECKED_IN'))
      .reduce((total, row) => total + row.rooms.filter((room) => room.status === 'CHECKED_IN' || room.status === 'RESERVED').length, 0);
    const around = (clock: string) => interval.test(clock) ? Date.parse(localTime(day, clock)) : NaN;
    const arrivalTime = around(property.checkInTime), departureTime = around(property.checkOutTime);
    if (![arrivalTime, departureTime].every(Number.isFinite)) continue;
    const localBookings = bookings.filter((row) => row.day === day);
    for (const time of teaTimes) {
      const start = localTime(day, time);
      const end = new Date(Date.parse(start) + 30 * 60000).toISOString();
      if (end <= now) continue;
      const deskNear = (at: number) => Date.parse(start) < at + 30 * 60000 && Date.parse(end) > at - 30 * 60000;
      const deskRooms = (deskNear(arrivalTime) ? arrivals : 0) + (deskNear(departureTime) ? departures : 0);
      const tables = new Set(localBookings.filter((row) => row.resourceId && overlaps(row.start, row.end, start, end)).map((row) => row.resourceId));
      const occupancy = tables.size / teaTables.length * 100;
      if (occupancy <= 85 || deskRooms > 2) continue;
      const previous = windows.at(-1);
      if (previous?.day === day && previous.end === start) {
        previous.end = end;
        previous.occupancy = Math.min(previous.occupancy, Math.round(occupancy));
        previous.deskRooms = Math.max(previous.deskRooms, deskRooms);
      } else windows.push({ propertyId: property.id, day, start, end, occupancy: Math.round(occupancy), deskRooms });
    }
  }
  return windows;
}

export function refreshTeaCoverage(property: Property) {
  const data = state();
  const peaks = teaPeaks(property);
  const before = data.proposals.filter((row) => row.propertyId === property.id);
  const current = new Map(before.map((row) => [row.start + '/' + row.end, row]));
  data.proposals = data.proposals.filter((row) => row.propertyId !== property.id || row.status !== 'PENDING');
  for (const window of peaks) {
    if (before.some((row) => row.status === 'APPROVED' && overlaps(row.start, row.end, window.start, window.end))) continue;
    const existing = current.get(window.start + '/' + window.end);
    if (existing && existing.status !== 'PENDING') continue;
    data.proposals.unshift({ ...window, id: existing?.id ?? randomUUID(), status: 'PENDING' });
    if (!existing) logAutomation(property.id, 'TEA_STAFF_COVERAGE', 'Có khung giờ cần hỗ trợ Trà chiều; đang chờ quản lý duyệt.', 'WAITING');
  }
}

type DeskRoster = Awaited<ReturnType<typeof deskRoster>>;
function available(cover: Cover, roster: DeskRoster) {
  const data = state();
  const scheduled = new Set(data.shifts.filter((shift) => shift.propertyId === cover.propertyId && shift.start <= cover.start && shift.end >= cover.end).map((shift) => shift.userId));
  const staff = roster.filter((user) => user.propertyId === cover.propertyId && scheduled.has(user.id) &&
    !data.proposals.some((other) => other.status === 'APPROVED' && other.staffId === user.id && overlaps(other.start, other.end, cover.start, cover.end)));
  return staff.length >= 2 ? staff[0] : undefined;
}

export const teaCoverageService = {
  async view(scope: ResolvedScope) {
    const manage = canManageAutomation(scope);
    const ids = scope.allowedPropertyIds;
    const properties = repo.getProperties().filter((row) => ids.includes(row.id));
    if (manage) for (const property of properties) refreshTeaCoverage(property);
    const roster = manage ? await deskRoster(ids) : [];
    const now = new Date().toISOString();
    const byProperty = (id: string) => properties.find((row) => row.id === id)?.name;
    const visible = (row: Cover) => ids.includes(row.propertyId) && (manage || (row.status === 'APPROVED' && row.staffId === scope.user.id));
    return { manage, properties: properties.map((row) => ({ id: row.id, name: row.name, today: propertyDay(row) })), roster,
      shifts: state().shifts.filter((row) => row.end > now && ids.includes(row.propertyId) && (manage || row.userId === scope.user.id))
        .map((row) => ({ ...row, staffName: roster.find((user) => user.id === row.userId)?.name ?? scope.user.fullName, propertyName: byProperty(row.propertyId) })),
      proposals: state().proposals.filter((row) => visible(row) && (row.end > now || (row.reviewedAt && Date.now() - Date.parse(row.reviewedAt) < 7 * 86400000)))
        .map((row) => ({ ...row, propertyName: byProperty(row.propertyId), candidate: row.status === 'PENDING' ? available(row, roster) : undefined })),
    };
  },
  async plan(scope: ResolvedScope, input: BusinessInput) {
    manager(scope);
    const propertyId = field(input, 'propertyId'), userId = field(input, 'userId'), day = field(input, 'day', 10);
    assertPropertyInScope(scope, propertyId);
    const property = repo.getProperties().find((row) => row.id === propertyId);
    if (!property || !(await deskRoster([propertyId])).some((user) => user.id === userId)) throw new ValidationError('Chọn nhân viên lễ tân đang hoạt động tại cơ sở.');
    const from = field(input, 'start', 5), until = field(input, 'end', 5);
    const today = propertyDay(property);
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day)) || addDays(day, 0) !== day || day < today || day > addDays(today, 30) ||
      !interval.test(from) || !interval.test(until) || from >= until) throw new ValidationError('Chọn ngày và giờ ca hợp lệ.');
    const start = localTime(day, from), end = localTime(day, until);
    if (Date.parse(end) <= Date.now()) throw new ValidationError('Ca lễ tân đã kết thúc.');
    const existing = state().shifts.find((row) => row.userId === userId && overlaps(row.start, row.end, start, end));
    if (existing?.start === start && existing.end === end && existing.propertyId === propertyId) return existing;
    if (existing) throw new ValidationError('Nhân viên đã có ca trùng thời gian.');
    const row = { id: randomUUID(), propertyId, userId, day, start, end };
    state().shifts.unshift(row);
    auditAutomation(scope, propertyId, 'FRONT_DESK_SHIFT_PLANNED', row.id);
    return row;
  },
  async decide(scope: ResolvedScope, input: BusinessInput) {
    manager(scope);
    const id = field(input, 'id');
    const old = state().proposals.find((row) => row.id === id);
    if (!old) throw new NotFoundError('Không tìm thấy đề xuất điều chuyển.');
    assertPropertyInScope(scope, old.propertyId);
    const decision = choice(input, 'decision', ['APPROVE', 'REJECT'] as const);
    if (old.status !== 'PENDING') throw new ValidationError('Đề xuất đã được xử lý.');
    const property = repo.getProperties().find((row) => row.id === old.propertyId);
    if (!property) throw new NotFoundError('Không tìm thấy cơ sở.');
    refreshTeaCoverage(property);
    const proposal = state().proposals.find((row) => row.id === id);
    if (!proposal) throw new ValidationError('Nhu cầu đã thay đổi. Hãy tải lại đề xuất.');
    if (decision === 'APPROVE') {
      const staff = available(proposal, await deskRoster([property.id]));
      if (!staff) throw new ValidationError('Cần ít nhất hai nhân viên lễ tân có ca bao phủ khung giờ.');
      if (staff.id !== input.staffId) throw new ValidationError('Nhân viên có thể hỗ trợ đã thay đổi. Hãy tải lại đề xuất.');
      proposal.staffId = staff.id;
      proposal.staffName = staff.name;
    }
    proposal.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    proposal.reviewedBy = scope.user.fullName;
    proposal.reviewedAt = new Date().toISOString();
    auditAutomation(scope, property.id, 'TEA_STAFF_' + decision, id);
    logAutomation(property.id, 'TEA_STAFF_COVERAGE', decision === 'APPROVE' ? 'Đã duyệt ca hỗ trợ Trà chiều.' : 'Đã từ chối đề xuất hỗ trợ Trà chiều.');
    return proposal;
  },
};

