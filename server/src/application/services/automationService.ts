import { randomUUID } from 'node:crypto';
import { runWorkspace, workspace, workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { HousekeepingTask, OperationalAlert, Property, RefundRecord, RoleCode, Room } from '../../domain/entities/hospitality';
import { ResolvedScope, ROLE_DEFINITIONS, hasPermission } from '../../domain/services/rbacPolicy';
import { confirmReviewer, intelligenceControl } from '../../intelligence/intelligenceControl';
import { addDays, businessDate } from '../../intelligence/operatingSignals';
import { automationEnabled, automationState, auditAutomation, canManageAutomation, canReviewRefunds, configureAutomation, logAutomation, Rule, rules } from './automationState';
import { BusinessInput, choice, field, integer, optionalField } from './businessValidation';
import { ForbiddenError } from './dashboardService';
import { integrationService } from './integrationService';
import { guestService } from './guestService';
import { assertPropertyInScope, assertWritePermission, NotFoundError, operationsService, ValidationError } from './operationsService';
import { refreshTeaCoverage } from './teaCoverageService';
import { housekeepingOnDuty } from './workforceService';

interface HeldRefund {
  id: string;
  propertyId: string;
  folioId: string;
  folioNumber: string;
  currency: string;
  input: { amount: number; method: RefundRecord['method']; reason: string; paymentId?: string };
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requester: string;
  requestedBy: string;
  createdAt: string;
  reviewer?: string;
  reviewedAt?: string;
}
const heldRefunds = () => workspaceAttribute('automation/refunds', () => [] as HeldRefund[]);
const receivables = () => workspaceAttribute('automation/receivables', () => new Map<string, {
  propertyId: string; folioId: string; at?: string; document?: { generatedAt: string };
}>());
const methods: ReadonlyArray<RefundRecord['method']> = ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAY'];
const elapsed = (date: string) => Date.now() - Date.parse(date);
const overlaps = (from: string, to: string, otherFrom: string, otherTo: string) => from < otherTo && to > otherFrom;
const highView = (room: Room) => /sea|ocean|bay|river|panoram|biển|sông|vịnh/i.test(room.viewType) ? 1 : 0;

function systemScope(property: Property): ResolvedScope {
  return {
    user: {
      id: 'maisonan-automation', fullName: 'Tự động hóa Aurelia Grand Saigon', email: '', title: '', department: '', roleCode: 'GROUP_OWNER',
      scopeLevel: 'PROPERTY', hotelGroupId: property.hotelGroupId, brandId: property.brandId, propertyId: property.id,
      permissions: ROLE_DEFINITIONS.GROUP_OWNER.permissions,
    },
    effectiveScopeLevel: 'PROPERTY', requested: { propertyId: property.id }, allowedPropertyIds: [property.id],
    allowedBrandIds: [property.brandId], isClamped: false,
  };
}

function addAlert(propertyId: string, category: OperationalAlert['category'], title: string, description: string, recipientRoles: RoleCode[]) {
  workspace().dataset.alerts.unshift({ id: randomUUID(), propertyId, category, title, description,
    severity: 'WARNING', status: 'OPEN', recipientRoles, createdAt: new Date().toISOString() });
}

class AutomationService {
  public view(scope: ResolvedScope) {
    const manage = canManageAutomation(scope), reviewRefunds = canReviewRefunds(scope);
    const ids = scope.allowedPropertyIds;
    const properties = repo.getProperties().filter((property) => ids.includes(property.id)).map(({ id, name }) => ({
      id, name, rules: rules.map((rule) => ({ rule, enabled: automationEnabled(id, rule) })),
    }));
    return {
      manage, reviewRefunds, properties,
      logs: automationState().logs.filter((row) => ids.includes(row.propertyId) &&
        (manage || reviewRefunds || !['REFUNDS', 'PAYROLL', 'RECEIVABLES'].includes(row.rule))).slice(0, 80),
      approvals: reviewRefunds ? heldRefunds().filter((row) => ids.includes(row.propertyId)).slice(0, 100) : [],
      receivables: hasPermission(scope.user, 'finance:read') ? [...receivables().values()].flatMap((row) => {
        const folio = ids.includes(row.propertyId) ? repo.findFolioById(row.folioId) : undefined;
        return folio && folio.status !== 'VOID' && folio.balance > 0 ? [{ propertyId: folio.propertyId, folioId: folio.id,
          folioNumber: folio.folioNumber, guestName: folio.guestName, balance: folio.balance, currency: folio.currency }] : [];
      }) : [],
    };
  }

  public toggle(scope: ResolvedScope, input: BusinessInput) {
    if (!canManageAutomation(scope)) throw new ForbiddenError('Cần quyền quản lý cơ sở.');
    const propertyId = field(input, 'propertyId'), rule = choice(input, 'rule', rules);
    assertPropertyInScope(scope, propertyId);
    if (typeof input.enabled !== 'boolean') throw new ValidationError('Chọn bật hoặc tắt quy tắc.');
    configureAutomation(propertyId, rule, input.enabled);
    auditAutomation(scope, propertyId, input.enabled ? 'AUTOMATION_ENABLED' : 'AUTOMATION_DISABLED', rule);
    logAutomation(propertyId, rule, input.enabled ? 'Quản lý đã bật quy tắc.' : 'Quản lý đã tắt quy tắc.');
    if (rule === 'OTA_STOP_SELL' && input.enabled && !integrationService.stopSellReady()) {
      logAutomation(propertyId, rule, 'Đang chờ cấu hình cầu nối Booking.com hoặc Agoda.', 'WAITING');
    }
    return { enabled: input.enabled };
  }

  public requestRefund(scope: ResolvedScope, folioId: string, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền thực hiện hoàn tiền.');
    const folio = repo.findFolioById(folioId);
    if (!folio) throw new NotFoundError('Không tìm thấy hồ sơ thanh toán.');
    assertPropertyInScope(scope, folio.propertyId);
    const refund = { amount: integer(input, 'amount', 1, 1_000_000_000_000), method: choice(input, 'method', methods),
      reason: field(input, 'reason', 500), paymentId: optionalField(input, 'paymentId', 100) || undefined };
    if (folio.status === 'VOID' || refund.amount > folio.totalPayments - folio.totalRefunds ||
      (refund.paymentId && !folio.payments.some((payment) => payment.id === refund.paymentId && payment.method === refund.method))) {
      throw new ValidationError('Khoản hoàn vượt số đã thu hoặc khoản thanh toán không hợp lệ.');
    }
    const pending = heldRefunds().filter((row) => row.folioId === folioId && row.status === 'PENDING');
    const duplicate = pending.find((row) => row.requester === scope.user.id && row.input.amount === refund.amount &&
      row.input.paymentId === refund.paymentId && row.input.method === refund.method && row.input.reason === refund.reason);
    if (duplicate) return { folio, pendingApproval: true };
    const held = pending.reduce((sum, row) => sum + row.input.amount, 0);
    if (refund.paymentId) {
      const payment = folio.payments.find((entry) => entry.id === refund.paymentId)!;
      const reserved = pending.filter((row) => row.input.paymentId === payment.id).reduce((sum, row) => sum + row.input.amount, 0);
      const issued = folio.refunds.filter((row) => row.paymentId === payment.id).reduce((sum, row) => sum + row.amount, 0);
      if (refund.amount + reserved + issued > payment.amount) throw new ValidationError('Số tiền vượt phần còn được hoàn của giao dịch đã chọn.');
    }
    if (refund.amount + held > folio.totalPayments - folio.totalRefunds) throw new ValidationError('Một phần số tiền đã được giữ để chờ phê duyệt.');
    const isAbnormal = (folio.currency === 'VND' && refund.amount >= 10_000_000) || refund.amount >= folio.totalPayments * 0.3;
    if (!automationEnabled(folio.propertyId, 'REFUNDS') || !isAbnormal) {
      return { folio: operationsService.postFolioRefund(scope, folio.id, refund), pendingApproval: false };
    }
    const row: HeldRefund = { id: randomUUID(), folioId, folioNumber: folio.folioNumber, currency: folio.currency, propertyId: folio.propertyId,
      input: refund, requester: scope.user.id, requestedBy: scope.user.fullName, status: 'PENDING', createdAt: new Date().toISOString() };
    heldRefunds().unshift(row);
    auditAutomation(scope, folio.propertyId, 'REFUND_HELD', row.id);
    logAutomation(folio.propertyId, 'REFUNDS', 'Khoản hoàn tiền đã được giữ để kế toán kiểm tra.', 'WAITING');
    return { folio, pendingApproval: true };
  }

  public decideRefund(scope: ResolvedScope, input: BusinessInput, credential?: string) {
    if (!canReviewRefunds(scope)) throw new ForbiddenError('Cần quyền kiểm toán tài chính.');
    const row = heldRefunds().find((item) => item.id === field(input, 'id'));
    if (!row) throw new NotFoundError('Không tìm thấy yêu cầu hoàn tiền.');
    assertPropertyInScope(scope, row.propertyId);
    if (row.requester === scope.user.id) throw new ForbiddenError('Yêu cầu cần một người duyệt khác.');
    if (row.status !== 'PENDING') throw new ValidationError('Yêu cầu đã có quyết định.');
    confirmReviewer(scope, credential);
    const decision = choice(input, 'decision', ['APPROVE', 'REJECT']);
    if (decision === 'APPROVE') {
      const folio = repo.findFolioById(row.folioId);
      if (!folio || folio.status === 'VOID') throw new ValidationError('Hồ sơ thanh toán không còn hiệu lực.');
      operationsService.postFolioRefund({ ...scope, user: { ...scope.user, permissions: [...scope.user.permissions ?? [], 'operations:write'] } },
        row.folioId, row.input);
    }
    row.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    row.reviewer = scope.user.fullName;
    row.reviewedAt = new Date().toISOString();
    auditAutomation(scope, row.propertyId, 'REFUND_' + row.status, row.id);
    logAutomation(row.propertyId, 'REFUNDS', decision === 'APPROVE' ? 'Kế toán đã duyệt và ghi nhận khoản hoàn.' : 'Kế toán đã từ chối yêu cầu hoàn.');
    return { status: row.status };
  }

  public async assignTurnover(task: HousekeepingTask) {
    if (!automationEnabled(task.propertyId, 'TURNOVER') || task.taskType !== 'TURNOVER' || task.status !== 'PENDING' || task.assignedTo) return;
    const room = repo.findRoomById(task.roomId);
    if (!room || room.occupancyStatus !== 'VACANT' || room.housekeepingStatus !== 'DIRTY') return;
    const busy = new Set(repo.getHousekeepingTasks([task.propertyId]).filter((row) => row.status === 'PENDING' || row.status === 'IN_PROGRESS')
      .flatMap((row) => row.assignedTo ? [row.assignedTo] : []));
    const employee = await housekeepingOnDuty(task.propertyId, room.floorId, busy);
    if (employee) {
      task.assignedTo = employee.fullName;
      task.assigneeId = employee.id;
      const hour = (new Date().getUTCHours() + 7) % 24;
      task.shift = hour >= 6 && hour < 14 ? 'MORNING' : hour >= 14 && hour < 22 ? 'AFTERNOON' : 'NIGHT';
      logAutomation(task.propertyId, 'TURNOVER', 'Đã giao việc dọn phòng ' + room.roomNumber + ' cho nhân viên rảnh cùng tầng.');
    }
  }

  private assignRooms(scope: ResolvedScope, property: Property, today: string) {
    const ids = scope.allowedPropertyIds;
    const reservations = repo.getReservations(ids).filter((row) => row.status === 'CONFIRMED' || row.status === 'CHECKED_IN');
    const rooms = repo.getRooms(ids).filter((row) => row.availabilityStatus === 'OPEN' && row.occupancyStatus === 'VACANT' && row.housekeepingStatus === 'INSPECTED');
    const floors = new Map(repo.getFloors(ids).map((row) => [row.id, row.floorNumber]));
    const blocks = repo.getRoomBlocks(ids).filter((row) => row.status === 'ACTIVE');
    const profiles = new Map(guestService.workspace(scope).guests.map((guest) => [guest.id, guest.preferences]));
    const bookings = reservations.filter((row) => row.checkInDate >= today && row.checkInDate <= addDays(today, 1))
      .sort((a, b) => b.vipLevel - a.vipLevel || a.checkInDate.localeCompare(b.checkInDate));
    for (const reservation of bookings) {
      const preferredView = profiles.get(reservation.guestId)?.room ?? '';
      const wantsHighFloor = /tầng cao|high floor/i.test(preferredView);
      const wantsView = /sea|ocean|bay|river|biển|sông|vịnh/i.test(preferredView);
      const members = reservation.allotmentId ? reservations.filter((row) => row.allotmentId === reservation.allotmentId) : [reservation];
      const assigned = members.flatMap((row) => row.rooms.filter((item) => item.status === 'RESERVED' || item.status === 'CHECKED_IN'))
        .map((item) => item.roomId ? repo.findRoomById(item.roomId) : undefined).filter((room): room is Room => Boolean(room));
      for (const item of reservation.rooms.filter((row) => row.status === 'RESERVED' && !row.roomId)) {
        const candidates = rooms.filter((room) => room.roomTypeId === item.roomTypeId &&
          !blocks.some((row) => row.roomId === room.id && overlaps(reservation.checkInDate, reservation.checkOutDate, row.startDate, row.endDate)) &&
          !reservations.some((row) => overlaps(reservation.checkInDate, reservation.checkOutDate, row.checkInDate, row.checkOutDate) &&
            row.rooms.some((entry) => entry.roomId === room.id && (entry.status === 'RESERVED' || entry.status === 'CHECKED_IN'))));
        const score = (room: Room) => {
          const group = reservation.reservationType === 'GROUP' || reservation.allotmentId;
          const proximity = group && assigned.some((other) => other.floorId === room.floorId) ? 1000 :
            group && assigned.some((other) => other.buildingId === room.buildingId) ? 500 : 0;
          const view = reservation.vipLevel >= 2 || wantsView ? highView(room) * 50 : 0;
          const floor = reservation.vipLevel >= 2 || wantsHighFloor ? floors.get(room.floorId) ?? 0 : 0;
          return proximity + view + floor;
        };
        const room = candidates.sort((a, b) => score(b) - score(a) || a.roomNumber.localeCompare(b.roomNumber))[0];
        if (!room) continue;
        item.roomId = room.id;
        item.roomNumber = room.roomNumber;
        assigned.push(room);
        logAutomation(property.id, 'ROOM_ASSIGNMENT', `Đã gán phòng ${room.roomNumber} cho đặt phòng ${reservation.confirmationCode}.`);
      }
    }
  }

  private escalate(scope: ResolvedScope, propertyId: string) {
    const completed = automationState().completed;
    for (const ticket of guestService.workspace(scope).tickets) {
      const key = 'ticket/' + ticket.id;
      if (ticket.status === 'RESOLVED' || elapsed(ticket.createdAt) < 15 * 60000 || completed.has(key)) continue;
      addAlert(propertyId, 'CHECKOUT', 'Yêu cầu của khách đã chờ quá 15 phút', 'Quản lý ca cần kiểm tra danh sách yêu cầu đang mở trong hồ sơ khách.', ['GROUP_OWNER', 'PROPERTY_GM', 'DEPARTMENT_MANAGER']);
      logAutomation(propertyId, 'GUEST_ESCALATION', 'Đã gửi cảnh báo cho quản lý ca về yêu cầu chưa được xử lý.');
      completed.set(key, new Date().toISOString());
    }
  }

  private remindReceivables(propertyId: string, today: string) {
    const reservations = new Map(repo.getReservations([propertyId]).map((item) => [item.id, item]));
    for (const folio of repo.getFolios([propertyId])) {
      const reservation = reservations.get(folio.reservationId);
      if (folio.status === 'VOID' || folio.balance <= 0 || !folio.items.length || !reservation || reservation.checkOutDate >= today ||
        (reservation.reservationType !== 'GROUP' && reservation.bookingChannel !== 'CORPORATE_MICE')) continue;
      const saved = receivables().get(folio.id);
      const remindedAt = saved?.at ?? saved?.document?.generatedAt;
      if (remindedAt && elapsed(remindedAt) < 7 * 86400000) continue;
      receivables().set(folio.id, { propertyId, folioId: folio.id, at: new Date().toISOString() });
      addAlert(propertyId, 'REVENUE', 'Công nợ khách đoàn hoặc doanh nghiệp đã quá hạn', 'Bộ phận tài chính có thể kiểm tra số dư trong Hóa đơn & Thanh toán.', ['GROUP_OWNER', 'PROPERTY_GM', 'FINANCE_AUDITOR']);
      logAutomation(propertyId, 'RECEIVABLES', 'Đã gửi nhắc thu công nợ.');
    }
  }

  public async tick() {
    const today = businessDate();
    for (const property of repo.getProperties()) {
      const scope = systemScope(property);
      refreshTeaCoverage(property);
      if (automationEnabled(property.id, 'ROOM_ASSIGNMENT')) this.assignRooms(scope, property, today);
      if (automationEnabled(property.id, 'TURNOVER')) {
        for (const task of repo.getHousekeepingTasks([property.id])) await this.assignTurnover(task);
      }
      if (automationEnabled(property.id, 'GUEST_ESCALATION')) this.escalate(scope, property.id);
      if (automationEnabled(property.id, 'RECEIVABLES')) this.remindReceivables(property.id, today);
      if (automationEnabled(property.id, 'PRICING') || automationEnabled(property.id, 'STOCK')) {
        const marker = 'recommend/' + property.id;
        const last = automationState().completed.get(marker);
        if (!last || elapsed(last) >= 5 * 60_000) {
          intelligenceControl.recommendations(scope);
          automationState().completed.set(marker, new Date().toISOString());
        }
      }
    }
  }

  public start() {
    let running = false;
    const run = () => {
      if (running) return;
      running = true;
      void runWorkspace(undefined, () => this.tick()).catch((error: unknown) => console.error('Automation scheduler failed', error))
        .finally(() => { running = false; });
    };
    setInterval(run, 15_000).unref();
  }
}

export const automationService = new AutomationService();

