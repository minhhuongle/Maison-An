import { randomUUID } from 'node:crypto';
import { workspace } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import type { GuestRequest } from '../../domain/entities/experience';
import type { Property } from '../../domain/entities/hospitality';
import type { ResolvedScope } from '../../domain/services/rbacPolicy';
import { choice, field, type BusinessInput } from './businessValidation';
import { ForbiddenError } from './dashboardService';
import { experienceState } from './experienceState';
import { assertPropertyInScope, assertWritePermission, NotFoundError, ValidationError } from './operationsService';

function assignmentScope(scope: ResolvedScope) {
  if (['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode)) return {};
  if (scope.user.roleCode === 'DEPARTMENT_MANAGER') return { department: scope.user.department };
}
const management = (scope: ResolvedScope) => ['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode);
export const canReceiveFeedback = (scope: ResolvedScope) => management(scope) || scope.user.department === 'Front Office';
const canManageFeedback = (scope: ResolvedScope, request: GuestRequest) => management(scope) ||
  scope.user.roleCode === 'DEPARTMENT_MANAGER' && scope.user.department === request.feedback?.department;

export async function requestAssignees(scope: ResolvedScope) {
  const department = assignmentScope(scope);
  return department ? workspace().tx.user.findMany({
    where: { ...department, isActive: true, status: 'ACTIVE', assignment: { propertyId: { in: scope.allowedPropertyIds } } },
    select: { id: true, fullName: true, department: true, assignment: { select: { propertyId: true } } },
    orderBy: { fullName: 'asc' },
  }) : [];
}

function staffAudit(scope: ResolvedScope, request: GuestRequest, action: string) {
  repo.appendAuditLog({ id: randomUUID(), action, actorName: scope.user.fullName, actorRole: scope.user.roleCode,
    resourceType: 'GuestServiceTask', resourceId: request.task?.id ?? request.id, scopeContext: request.propertyId,
    details: request.id, createdAt: new Date().toISOString() });
}

export async function progressGuestRequest(scope: ResolvedScope, input: BusinessInput) {
  assertWritePermission(scope, 'Không có quyền cập nhật yêu cầu.');
  const id = field(input, 'id', 100);
  const request = experienceState().requests.find((row) => row.id === id);
  if (!request) throw new NotFoundError('Không tìm thấy yêu cầu.');
  assertPropertyInScope(scope, request.propertyId);
  if (request.resolvedAt) throw new ValidationError('Yêu cầu đã kết thúc.');
  const action = choice(input, 'action', ['RECEIVE', 'ASSIGN', 'START', 'COMPLETE', 'REVIEW'] as const);
  const now = new Date().toISOString();
  const feedback = request.feedback;
  if (action === 'RECEIVE') {
    if (!feedback || !canReceiveFeedback(scope)) throw new ForbiddenError('Chỉ Lễ tân hoặc quản lý cơ sở được tiếp nhận phản hồi.');
    if (feedback.receivedAt) return request;
    feedback.receivedAt = now;
    feedback.receivedBy = scope.user.fullName;
    const review = experienceState().reviews.find((row) => row.id === feedback.reviewId);
    if (review) { review.acknowledgedAt = now; review.handledBy = scope.user.fullName; }
    const alert = workspace().dataset.alerts.find((row) => row.id === 'concierge-' + request.id);
    if (alert) { alert.status = 'ACKNOWLEDGED'; alert.acknowledgedBy = scope.user.fullName; }
  } else if (action === 'REVIEW') {
    if (!feedback?.reviewRequired || request.task?.status !== 'COMPLETED' || feedback.reviewedAt) throw new ValidationError('Phản hồi chưa đến bước duyệt.');
    if (!canManageFeedback(scope, request)) throw new ForbiddenError('Cần quyền quản lý phụ trách để duyệt kết quả.');
    feedback.reviewedAt = now;
    feedback.reviewedBy = scope.user.fullName;
  } else if (action === 'ASSIGN') {
    if (!assignmentScope(scope)) throw new ForbiddenError('Cần quyền quản lý để phân công yêu cầu.');
    if (feedback && !canManageFeedback(scope, request)) throw new ForbiddenError('Chỉ quản lý phụ trách được phân công phản hồi.');
    if (feedback && !feedback.receivedAt) throw new ValidationError('Cần tiếp nhận phản hồi trước khi phân công.');
    if (request.task && request.task.status !== 'ASSIGNED') throw new ValidationError('Tác vụ đã được tiếp nhận.');
    const employee = (await requestAssignees(scope)).find((row) =>
      row.id === input.assigneeId && row.assignment?.propertyId === request.propertyId);
    if (!employee) throw new ValidationError('Chọn nhân viên đang hoạt động thuộc bộ phận và cơ sở được phép.');
    request.task = { id: request.task?.id ?? randomUUID(), employeeId: employee.id, employeeName: employee.fullName,
      status: 'ASSIGNED', assignedAt: now };
    if (feedback) feedback.department = employee.department;
  } else {
    const task = request.task;
    if (!task || task.employeeId !== scope.user.id) throw new ForbiddenError('Chỉ nhân viên được giao mới có thể cập nhật tác vụ.');
    const required = action === 'START' ? 'ASSIGNED' : 'IN_PROGRESS';
    if (task.status !== required) throw new ValidationError('Tác vụ đang ở trạng thái khác.');
    task.status = action === 'START' ? 'IN_PROGRESS' : 'COMPLETED';
    if (action === 'START') task.startedAt = now;
    else {
      if (feedback) feedback.result = field(input, 'result', 1000);
      task.completedAt = now;
    }
  }
  staffAudit(scope, request, 'GUEST_SERVICE_TASK_' + action);
  return request;
}

export async function confirmGuestRequest(property: Property, guestId: string, id: string) {
  const request = experienceState().requests.find((row) =>
    row.id === id && row.guestId === guestId && row.propertyId === property.id);
  if (!request?.task) throw new NotFoundError('Không tìm thấy tác vụ trong phiên khách.');
  if (request.task.status === 'CONFIRMED') return { confirmed: true };
  if (request.task.status !== 'COMPLETED' || (request.feedback?.reviewRequired && !request.feedback.reviewedAt)) {
    throw new ValidationError('Tác vụ đang được xử lý.');
  }
  request.resolvedAt = new Date().toISOString();
  request.task.status = 'CONFIRMED';
  const review = experienceState().reviews.find((row) => row.id === request.feedback?.reviewId);
  if (review) review.resolvedAt = request.resolvedAt;
  const alert = workspace().dataset.alerts.find((row) => row.id === 'concierge-' + request.id);
  if (alert) alert.status = 'RESOLVED';
  await workspace().tx.auditLog.create({ data: {
    hotelGroupId: property.hotelGroupId, actorRole: 'GUEST', actorName: 'Verified guest',
    action: 'GUEST_SERVICE_TASK_CONFIRMED', resourceType: 'GuestServiceTask', resourceId: request.task.id,
    scopeContext: property.id, details: request.id,
  } });
  return { confirmed: true };
}

