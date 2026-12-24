import { workspace } from '../../dataAccess/prisma/workspaceStore';
import { issuanceFor } from './billingState';
import { customerLedger } from '../../domain/services/customerLedger';
import { experienceState } from './experienceState';
import { finalizeWalkInPayment, walkInOrders } from './walkInStore';
import { addDays, businessDate } from '../../domain/services/businessDate';
import { randomUUID } from 'node:crypto';
import { hospitalityRepository } from '../../dataAccess/repositories/hospitalityRepository';
import {
  AvailabilityStatus,
  BillingBuyer,
  BookingChannel,
  Folio,
  FolioItem,
  GroupAllotment,
  GuestDocument,
  HousekeepingStatus,
  HousekeepingTask,
  MaintenanceTicket,
  OperationalStatus,
  PaymentRecord,
  RatePlan,
  RefundRecord,
  Reservation,
  ReservationRoomItem,
  RoomBlock,
  SeasonalRule,
  StayRecord,
} from '../../domain/entities/hospitality';
import { hasPermission, ResolvedScope } from '../../domain/services/rbacPolicy';
import { ForbiddenError } from './dashboardService';
import { propertyBusinessDate, roomAvailability } from './roomInventoryService';

function customerTiers(scope: ResolvedScope) {
  const data = workspace().dataset;
  const ids = data.properties.filter((property) => property.hotelGroupId === scope.user.hotelGroupId).map((property) => property.id);
  return new Map(customerLedger(data, experienceState(), ids).map((row) => [row.guestId, row.loyaltyTier]));
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export function assertWritePermission(scope: ResolvedScope, message: string): void {
  if (!hasPermission(scope.user, 'operations:write')) {
    throw new ForbiddenError(message);
  }
}

export function assertPropertyInScope(scope: ResolvedScope, propertyId: string): void {
  if (!scope.allowedPropertyIds.includes(propertyId)) {
    throw new ForbiddenError('Cơ sở không thuộc phạm vi dữ liệu được phép thao tác.');
  }
}

function diffNights(checkInDate: string, checkOutDate: string): number {
  const start = new Date(`${checkInDate}T00:00:00Z`).getTime();
  const end = new Date(`${checkOutDate}T00:00:00Z`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
      new Date(start).toISOString().slice(0, 10) !== checkInDate || new Date(end).toISOString().slice(0, 10) !== checkOutDate) {
    throw new ValidationError('Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm.');
  }
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function requireBookingInventory(propertyId: string, rooms: Pick<ReservationRoomItem, 'roomTypeId' | 'roomId'>[],
    from: string, until: string, allotmentId?: string, excludeReservationId?: string) {
  const property = hospitalityRepository.getProperties().find((row) => row.id === propertyId);
  if (!property) throw new NotFoundError('Không tìm thấy cơ sở.');
  const allotment = allotmentId ? hospitalityRepository.findAllotmentById(allotmentId) : undefined;
  if (allotmentId && (!allotment || allotment.propertyId !== propertyId || allotment.status !== 'ACTIVE' ||
      from < allotment.startDate || until > allotment.endDate || rooms.some((room) => room.roomTypeId !== allotment.roomTypeId))) {
    throw new ValidationError('Ngày hoặc hạng phòng nằm ngoài quỹ phòng đoàn.');
  }
  const assigned = rooms.flatMap((room) => room.roomId ? [room.roomId] : []);
  if (new Set(assigned).size !== assigned.length) throw new ValidationError('Một phòng không thể được gán hai lần trong cùng đặt chỗ.');
  for (const roomTypeId of new Set(rooms.map((room) => room.roomTypeId))) {
    const requested = rooms.filter((room) => room.roomTypeId === roomTypeId);
    const { available, assignable } = roomAvailability(property, roomTypeId, from, until, { useAllotmentId: allotmentId, excludeReservationId });
    if (requested.length > available || requested.some((room) => room.roomId && !assignable.has(room.roomId))) {
      throw new ValidationError('Quỹ phòng đã thay đổi hoặc phòng được chọn không khả dụng trong kỳ lưu trú.');
    }
  }
}

function isWeekendDate(dateStr: string): boolean {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return day === 5 || day === 6 || day === 0; // Fri, Sat, Sun
}

export function recalculateFolio(folio: Folio): void {
  folio.totalCharges = folio.items.reduce((s, i) => s + i.amount, 0);
  folio.totalPayments = folio.payments.reduce((s, p) => s + p.amount, 0);
  folio.totalRefunds = folio.refunds.reduce((s, r) => s + r.amount, 0);
  const netPaid = folio.totalPayments - folio.totalRefunds;
  folio.balance = folio.totalCharges - netPaid;
}

export class OperationsService {
  private logAudit(
    scope: ResolvedScope,
    action: string,
    resourceType: string,
    resourceId: string,
    propertyId: string,
    details: string
  ): void {
    const propName =
      hospitalityRepository.getProperties().find((p) => p.id === propertyId)?.name ??
      propertyId;
    hospitalityRepository.appendAuditLog({
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      actorName: scope.user.fullName,
      actorRole: scope.user.roleCode,
      action,
      resourceType,
      resourceId,
      scopeContext: propName,
      details,
      createdAt: new Date().toISOString(),
    });
  }

  // ============================================================================
  // 1. ROOMS & RATE PLANS
  // ============================================================================

  public getRoomRackAndRates(scope: ResolvedScope) {
    const propIds = scope.allowedPropertyIds;
    const properties = hospitalityRepository
      .getProperties()
      .filter((p) => propIds.includes(p.id));
    const buildings = hospitalityRepository.getBuildings(propIds);
    const floors = hospitalityRepository.getFloors(propIds);
    const roomTypes = hospitalityRepository.getRoomTypes(propIds);
    const rooms = hospitalityRepository.getRooms(propIds);
    const ratePlans = hospitalityRepository.getRatePlans(propIds);
    const seasonalRules = hospitalityRepository.getSeasonalRules(propIds);
    const activeBlocks = hospitalityRepository
      .getRoomBlocks(propIds)
      .filter((b) => b.status === 'ACTIVE');

    const rtMap = new Map(roomTypes.map((rt) => [rt.id, rt]));
    const blockByRoom = new Map(activeBlocks.map((b) => [b.roomId, b]));

    const rack = properties.map((prop) => {
      const propBuildings = buildings
        .filter((b) => b.propertyId === prop.id)
        .map((bld) => {
          const bldFloors = floors
            .filter((f) => f.buildingId === bld.id)
            .sort((a, b) => a.floorNumber - b.floorNumber)
            .map((flr) => {
              const flrRooms = rooms
                .filter((r) => r.floorId === flr.id)
                .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))
                .map((r) => ({
                  ...r,
                  roomTypeName: rtMap.get(r.roomTypeId)?.name ?? '',
                  roomTypeCode: rtMap.get(r.roomTypeId)?.code ?? '',
                  roomCategory: rtMap.get(r.roomTypeId)?.category ?? 'DELUXE',
                  activeBlock: blockByRoom.get(r.id) ?? null,
                }));
              return { ...flr, rooms: flrRooms };
            });
          return { ...bld, floors: bldFloors };
        });
      return { ...prop, buildings: propBuildings };
    });

    return {
      rack,
      roomTypes: roomTypes.map((rt) => ({
        ...rt,
        propertyName: properties.find((p) => p.id === rt.propertyId)?.name ?? '',
      })),
      ratePlans: ratePlans.map((rp) => ({
        ...rp,
        propertyName: properties.find((p) => p.id === rp.propertyId)?.name ?? '',
        roomTypeName: rtMap.get(rp.roomTypeId)?.name ?? '',
      })),
      seasonalRules: seasonalRules.map((sr) => ({
        ...sr,
        propertyName: properties.find((p) => p.id === sr.propertyId)?.name ?? '',
        ratePlanName: ratePlans.find((rp) => rp.id === sr.ratePlanId)?.name ?? '',
      })),
    };
  }

  public updateRoomThreeAxis(
    scope: ResolvedScope,
    roomId: string,
    patch: {
      occupancyStatus?: OperationalStatus;
      housekeepingStatus?: HousekeepingStatus;
      availabilityStatus?: AvailabilityStatus;
      notes?: string;
    }
  ) {
    assertWritePermission(scope, 'Vai trò hiện tại không có quyền cập nhật trạng thái phòng.');
    const room = hospitalityRepository.findRoomById(roomId);
    if (!room) throw new NotFoundError('Không tìm thấy phòng.');
    assertPropertyInScope(scope, room.propertyId);

    const activeBlock = hospitalityRepository
      .getRoomBlocks([room.propertyId])
      .find((b) => b.roomId === room.id && b.status === 'ACTIVE');

    if (patch.availabilityStatus === 'OPEN' && activeBlock) {
      throw new ValidationError(
        `Phòng ${room.roomNumber} đang có khóa phòng (${activeBlock.blockReason}). Hãy mở khóa trong mục Bảo trì/Room Blocks trước.`
      );
    }

    if (patch.occupancyStatus === 'OCCUPIED' && room.occupancyStatus !== 'OCCUPIED') {
      throw new ValidationError(
        'Không thể chuyển phòng sang Occupied thủ công. Vui lòng thực hiện Check-in tại màn hình Lễ tân.'
      );
    }

    if (room.occupancyStatus === 'OCCUPIED' && patch.occupancyStatus === 'OUT_OF_ORDER') {
      throw new ValidationError('Không thể chuyển phòng đang có khách sang Out of Order.');
    }

    const prevSummary = `${room.occupancyStatus}/${room.housekeepingStatus}/${room.availabilityStatus}`;
    const updated = hospitalityRepository.updateRoomStatus(roomId, patch)!;
    const nextSummary = `${updated.occupancyStatus}/${updated.housekeepingStatus}/${updated.availabilityStatus}`;

    this.logAudit(
      scope,
      'ROOM_3AXIS_STATUS_UPDATED',
      'Room',
      updated.roomNumber,
      updated.propertyId,
      `Trạng thái: ${prevSummary} → ${nextSummary}`
    );

    return updated;
  }

  public upsertRatePlan(
    scope: ResolvedScope,
    input: {
      id?: string;
      propertyId: string;
      roomTypeId: string;
      code: string;
      name: string;
      rateCategory: RatePlan['rateCategory'];
      weekdayRate: number;
      weekendRate: number;
      peakRate: number;
      packageInclusions?: string;
      cancellationPolicy: string;
    }
  ) {
    assertWritePermission(scope, 'Không có quyền cấu hình bảng giá.');
    assertPropertyInScope(scope, input.propertyId);

    if (!input.code?.trim() || !input.name?.trim()) {
      throw new ValidationError('Mã và tên Rate Plan không được để trống.');
    }
    if (input.weekdayRate <= 0 || input.weekendRate <= 0 || input.peakRate <= 0) {
      throw new ValidationError('Đơn giá ngày thường, cuối tuần và cao điểm phải lớn hơn 0.');
    }

    const previous = input.id ? hospitalityRepository.findRatePlanById(input.id) : undefined;
    if (previous) {
      assertPropertyInScope(scope, previous.propertyId);
      if (previous.propertyId !== input.propertyId) throw new ValidationError('Bảng giá đã thuộc cơ sở khác.');
    }
    if (!hospitalityRepository.getRoomTypes([input.propertyId]).some((type) => type.id === input.roomTypeId)) {
      throw new ValidationError('Hạng phòng không thuộc cơ sở đã chọn.');
    }
    const plan: RatePlan = {
      id: input.id || `rp-${Date.now()}`,
      propertyId: input.propertyId,
      roomTypeId: input.roomTypeId,
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      rateCategory: input.rateCategory || 'BAR',
      weekdayRate: Math.round(input.weekdayRate),
      weekendRate: Math.round(input.weekendRate),
      peakRate: Math.round(input.peakRate),
      packageInclusions: input.packageInclusions?.trim(),
      cancellationPolicy: input.cancellationPolicy?.trim() || 'Miễn phí hủy trước 24h',
      isActive: true,
    };

    const saved = hospitalityRepository.saveRatePlan(plan);
    this.logAudit(
      scope,
      input.id ? 'RATE_PLAN_UPDATED' : 'RATE_PLAN_CREATED',
      'RatePlan',
      saved.code,
      saved.propertyId,
      `${saved.name}: Thường ${saved.weekdayRate.toLocaleString('vi-VN')} / Cuối tuần ${saved.weekendRate.toLocaleString('vi-VN')} / Cao điểm ${saved.peakRate.toLocaleString('vi-VN')}`
    );
    return saved;
  }

  public upsertSeasonalRule(
    scope: ResolvedScope,
    input: {
      id?: string;
      propertyId: string;
      ratePlanId: string;
      name: string;
      seasonType: SeasonalRule['seasonType'];
      startDate: string;
      endDate: string;
      multiplierPct: number;
      overrideRate?: number;
      priority?: number;
    }
  ) {
    assertWritePermission(scope, 'Không có quyền cấu hình quy tắc giá theo mùa.');
    assertPropertyInScope(scope, input.propertyId);

    if (!input.name?.trim()) {
      throw new ValidationError('Tên quy tắc mùa không được để trống.');
    }
    if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
      throw new ValidationError('Khoảng thời gian áp dụng không hợp lệ.');
    }
    if (input.multiplierPct <= 0) {
      throw new ValidationError('Hệ số điều chỉnh (%) phải lớn hơn 0.');
    }

    const previous = input.id
      ? hospitalityRepository.getSeasonalRules().find((candidate) => candidate.id === input.id)
      : undefined;
    if (previous) {
      assertPropertyInScope(scope, previous.propertyId);
      if (previous.propertyId !== input.propertyId) throw new ValidationError('Quy tắc giá đã thuộc cơ sở khác.');
    }
    if (hospitalityRepository.findRatePlanById(input.ratePlanId)?.propertyId !== input.propertyId) {
      throw new ValidationError('Bảng giá không thuộc cơ sở đã chọn.');
    }
    const rule: SeasonalRule = {
      id: input.id || `sr-${Date.now()}`,
      propertyId: input.propertyId,
      ratePlanId: input.ratePlanId,
      name: input.name.trim(),
      seasonType: input.seasonType,
      startDate: input.startDate,
      endDate: input.endDate,
      multiplierPct: Number(input.multiplierPct),
      overrideRate: input.overrideRate ? Math.round(input.overrideRate) : undefined,
      priority: input.priority ?? 1,
      isActive: true,
    };

    const saved = hospitalityRepository.saveSeasonalRule(rule);
    this.logAudit(
      scope,
      'SEASONAL_RULE_SAVED',
      'SeasonalRule',
      saved.name,
      saved.propertyId,
      `${saved.seasonType} (${saved.startDate} → ${saved.endDate}), hệ số ${saved.multiplierPct}%`
    );
    return saved;
  }

  // ============================================================================
  // 2. RESERVATIONS (INDIVIDUAL, MULTI-ROOM & GROUP ALLOTMENTS)
  // ============================================================================

  public getReservationsWorkspace(scope: ResolvedScope) {
    const propIds = scope.allowedPropertyIds;
    const properties = new Map(
      hospitalityRepository.getProperties().map((p) => [p.id, p])
    );
    const roomTypes = hospitalityRepository.getRoomTypes(propIds);
    const rtMap = new Map(roomTypes.map((rt) => [rt.id, rt]));

    const tiers = customerTiers(scope);
    const reservations = hospitalityRepository.getReservations(propIds).map((r) => ({
      ...r, customerTier: tiers.get(r.guestId) ?? 'MEMBER' as const,
      propertyCode: properties.get(r.propertyId)?.code ?? '',
      propertyName: properties.get(r.propertyId)?.name ?? '',
    }));

    const allotments = hospitalityRepository.getGroupAllotments(propIds).map((a) => ({
      ...a,
      propertyCode: properties.get(a.propertyId)?.code ?? '',
      propertyName: properties.get(a.propertyId)?.name ?? '',
      roomTypeName: rtMap.get(a.roomTypeId)?.name ?? '',
      remainingRooms: Math.max(0, a.allocatedRooms - a.pickedUpRooms - a.releasedRooms),
    }));

    const ratePlans = hospitalityRepository.getRatePlans(propIds);
    const seasonalRules = hospitalityRepository.getSeasonalRules(propIds);
    const availableRooms = hospitalityRepository
      .getRooms(propIds)
      .filter((r) => r.occupancyStatus === 'VACANT' && r.availabilityStatus !== 'BLOCKED');

    return {
      reservations,
      allotments,
      roomTypes,
      ratePlans,
      seasonalRules,
      availableRooms,
    };
  }

  public resolveRateSnapshot(
    propertyId: string,
    roomTypeId: string,
    ratePlanId: string | undefined,
    checkInDate: string,
    allotment?: GroupAllotment
  ): { ratePlanCode: string; ratePlanName: string; nightlyRate: number } {
    if (allotment) {
      return {
        ratePlanCode: allotment.groupCode,
        ratePlanName: `Allotment · ${allotment.groupName}`,
        nightlyRate: allotment.contractedRate,
      };
    }

    const plans = hospitalityRepository.getRatePlans([propertyId]);
    const selectedPlan =
      (ratePlanId && plans.find((p) => p.id === ratePlanId)) ||
      plans.find((p) => p.roomTypeId === roomTypeId && p.isActive);

    if (!selectedPlan) {
      const rt = hospitalityRepository
        .getRoomTypes([propertyId])
        .find((t) => t.id === roomTypeId);
      if (!rt) throw new ValidationError('Hạng phòng không hợp lệ.');
      return {
        ratePlanCode: 'BAR-STD',
        ratePlanName: 'Standard Base Rate',
        nightlyRate: rt.baseRate,
      };
    }

    const rules = hospitalityRepository
      .getSeasonalRules([propertyId])
      .filter(
        (sr) =>
          sr.ratePlanId === selectedPlan.id &&
          sr.isActive &&
          checkInDate >= sr.startDate &&
          checkInDate <= sr.endDate
      )
      .sort((a, b) => a.priority - b.priority);

    let nightlyRate = isWeekendDate(checkInDate)
      ? selectedPlan.weekendRate
      : selectedPlan.weekdayRate;

    if (rules.length > 0) {
      const topRule = rules[0];
      if (topRule.overrideRate && topRule.overrideRate > 0) {
        nightlyRate = topRule.overrideRate;
      } else if (topRule.seasonType === 'PEAK_SEASON' || topRule.seasonType === 'HOLIDAY') {
        nightlyRate = Math.max(
          selectedPlan.peakRate,
          Math.round((selectedPlan.weekdayRate * topRule.multiplierPct) / 100)
        );
      } else {
        nightlyRate = Math.round((selectedPlan.weekdayRate * topRule.multiplierPct) / 100);
      }
    }

    return {
      ratePlanCode: selectedPlan.code,
      ratePlanName: selectedPlan.name,
      nightlyRate,
    };
  }

  public createReservation(
    scope: ResolvedScope,
    input: {
      propertyId: string;
      reservationType: 'INDIVIDUAL' | 'GROUP';
      allotmentId?: string;
      guestName: string;
      guestPhone?: string;
      guestEmail?: string;
      preferredPaymentMethod?: PaymentRecord['method'];
      billingBuyer?: BillingBuyer;
      vipLevel?: number;
      bookingChannel: BookingChannel;
      checkInDate: string;
      checkOutDate: string;
      adults?: number;
      children?: number;
      paidAmount?: number;
      specialRequests?: string;
      rooms: Array<{
        roomTypeId: string;
        ratePlanId?: string;
        roomId?: string;
      }>;
    },
    direct?: { guestId: string; confirmationCode: string },
  ) {
    assertWritePermission(scope, 'Không có quyền tạo đặt phòng.');
    assertPropertyInScope(scope, input.propertyId);

    if (!input.guestName?.trim()) {
      throw new ValidationError('Tên khách hàng hoặc trưởng đoàn không được để trống.');
    }
    const nights = diffNights(input.checkInDate, input.checkOutDate);
    if (!Array.isArray(input.rooms) || input.rooms.length === 0 || input.rooms.some((room) => !room || typeof room.roomTypeId !== 'string')) {
      throw new ValidationError('Đặt phòng phải có ít nhất 1 phòng.');
    }

    let allotment: GroupAllotment | undefined;
    if (input.allotmentId) {
      allotment = hospitalityRepository.findAllotmentById(input.allotmentId);
      if (!allotment || allotment.propertyId !== input.propertyId) {
        throw new ValidationError('Group Allotment không tồn tại ở cơ sở này.');
      }
      if (allotment.status !== 'ACTIVE') {
        throw new ValidationError('Group Allotment đã hết hạn hoặc đã giải phóng.');
      }
      const remaining =
        allotment.allocatedRooms - allotment.pickedUpRooms - allotment.releasedRooms;
      if (input.rooms.length > remaining) {
        throw new ValidationError(
          `Quỹ phòng đoàn ${allotment.groupCode} chỉ còn ${remaining} phòng khả dụng.`
        );
      }
    }

    requireBookingInventory(input.propertyId, input.rooms, input.checkInDate, input.checkOutDate, input.allotmentId);
    const prop = hospitalityRepository
      .getProperties()
      .find((p) => p.id === input.propertyId);
    const rtMap = new Map(
      hospitalityRepository.getRoomTypes([input.propertyId]).map((rt) => [rt.id, rt])
    );

    const reservationId = 'res-' + randomUUID();
    const nowIso = new Date().toISOString();

    const reservationRooms: ReservationRoomItem[] = input.rooms.map((rmReq, idx) => {
      const rt = rtMap.get(rmReq.roomTypeId);
      if (!rt) throw new ValidationError('Có hạng phòng không thuộc cơ sở đã chọn.');

      let assignedRoomNumber: string | undefined;
      if (rmReq.roomId) {
        const room = hospitalityRepository.findRoomById(rmReq.roomId);
        if (!room || room.propertyId !== input.propertyId) {
          throw new ValidationError('Phòng gán trước không hợp lệ.');
        }
        if (room.availabilityStatus === 'BLOCKED' || room.occupancyStatus === 'OUT_OF_ORDER') {
          throw new ValidationError(`Phòng ${room.roomNumber} đang bị khóa bảo trì.`);
        }
        assignedRoomNumber = room.roomNumber;
      }

      const rateSnap = this.resolveRateSnapshot(
        input.propertyId,
        rmReq.roomTypeId,
        rmReq.ratePlanId,
        input.checkInDate,
        allotment
      );

      return {
        id: 'resrm-' + reservationId + '-' + idx,
        reservationId,
        roomTypeId: rt.id,
        roomTypeName: rt.name,
        roomId: rmReq.roomId,
        roomNumber: assignedRoomNumber,
        ratePlanCode: rateSnap.ratePlanCode,
        ratePlanName: rateSnap.ratePlanName,
        nightlyRateSnapshot: rateSnap.nightlyRate,
        rateSnapshotAt: nowIso,
        status: 'RESERVED',
      };
    });

    const totalAmount = reservationRooms.reduce(
      (sum, item) => sum + item.nightlyRateSnapshot * nights,
      0
    );
    const paidAmount = Math.max(0, Math.round(input.paidAmount ?? 0));
    if (paidAmount > totalAmount) {
      throw new ValidationError('Số tiền đặt cọc không được vượt quá tổng giá trị đặt phòng.');
    }

    if (allotment) {
      allotment.pickedUpRooms += reservationRooms.length;
      hospitalityRepository.saveGroupAllotment(allotment);
    }

    const codePrefix = prop?.code ?? 'LUX';
    const confirmationCode = direct?.confirmationCode ?? `LUX-${codePrefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newRes: Reservation = {
      id: reservationId,
      propertyId: input.propertyId,
      guestId: direct?.guestId ?? hospitalityRepository.resolveGuestId(input.propertyId, input.guestName, input.guestEmail),
      allotmentId: allotment?.id,
      confirmationCode,
      reservationType: input.reservationType || (reservationRooms.length > 1 ? 'GROUP' : 'INDIVIDUAL'),
      guestName: input.guestName.trim(),
      guestPhone: input.guestPhone?.trim(),
      guestEmail: input.guestEmail?.trim(),
      preferredPaymentMethod: input.preferredPaymentMethod,
      billingBuyer: input.billingBuyer,
      loyaltyTier: 'CLASSIC',
      vipLevel: input.vipLevel ?? 0,
      bookingChannel: input.bookingChannel,
      status: 'CONFIRMED',
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      nights,
      adults: input.adults ?? 2,
      children: input.children ?? 0,
      totalAmount,
      paidAmount,
      cancellationPolicy: allotment
        ? `Chính sách đoàn · Cutoff ${allotment.cutoffDate}`
        : 'Miễn phí hủy trước 24h; no-show thu 100% đêm đầu',
      specialRequests: input.specialRequests?.trim(),
      rooms: reservationRooms,
      createdAt: nowIso,
    };

    hospitalityRepository.addReservation(newRes);
    this.logAudit(
      scope,
      'RESERVATION_CREATED',
      'Reservation',
      newRes.confirmationCode,
      newRes.propertyId,
      `${newRes.guestName} · ${newRes.rooms.length} phòng · ${nights} đêm · Snapshot ${totalAmount.toLocaleString('vi-VN')} ₫`
    );
    return newRes;
  }

  public updateReservationAction(
    scope: ResolvedScope,
    reservationId: string,
    action: 'CANCEL' | 'NO_SHOW' | 'MODIFY_DATES',
    payload?: { reason?: string; checkInDate?: string; checkOutDate?: string }
  ) {
    assertWritePermission(scope, 'Không có quyền cập nhật đặt phòng.');
    const res = hospitalityRepository.findReservationById(reservationId);
    if (!res) throw new NotFoundError('Không tìm thấy mã đặt phòng.');
    assertPropertyInScope(scope, res.propertyId);

    if (res.status !== 'CONFIRMED') {
      throw new ValidationError(
        `Chỉ có thể thao tác khi đặt phòng đang ở trạng thái CONFIRMED (hiện tại: ${res.status}).`
      );
    }

    const provisional = hospitalityRepository.getFolios([res.propertyId]).find((folio) => folio.reservationId === res.id && folio.provisional && folio.status === 'OPEN');
    if (provisional && (provisional.totalPayments > provisional.totalRefunds || issuanceFor(provisional.id))) {
      throw new ValidationError('Lượt đặt trực tuyến đã phát sinh thanh toán hoặc hóa đơn. Cần xử lý tài chính trước khi đổi hoặc hủy.');
    }
    if (action === 'CANCEL' || action === 'NO_SHOW') {
      const reason = payload?.reason?.trim();
      if (action === 'CANCEL' && !reason) {
        throw new ValidationError('Vui lòng nhập lý do hủy đặt phòng.');
      }
      res.status = action === 'CANCEL' ? 'CANCELLED' : 'NO_SHOW';
      res.cancellationReason = reason || 'Khách không đến (No-show)';
      res.cancelledAt = new Date().toISOString();
      if (provisional) provisional.status = 'VOID';
      res.rooms.forEach((r) => {
        r.status = 'CANCELLED';
      });

      if (res.allotmentId) {
        const allot = hospitalityRepository.findAllotmentById(res.allotmentId);
        if (allot) {
          allot.pickedUpRooms = Math.max(0, allot.pickedUpRooms - res.rooms.length);
          hospitalityRepository.saveGroupAllotment(allot);
        }
      }

      this.logAudit(
        scope,
        action === 'CANCEL' ? 'RESERVATION_CANCELLED' : 'RESERVATION_NO_SHOW',
        'Reservation',
        res.confirmationCode,
        res.propertyId,
        res.cancellationReason
      );
      return res;
    }

    if (action === 'MODIFY_DATES') {
      if (!payload?.checkInDate || !payload?.checkOutDate) {
        throw new ValidationError('Thiếu ngày nhận phòng hoặc ngày trả phòng mới.');
      }
      const newNights = diffNights(payload.checkInDate, payload.checkOutDate);
      requireBookingInventory(res.propertyId, res.rooms, payload.checkInDate, payload.checkOutDate, res.allotmentId, res.id);
      res.checkInDate = payload.checkInDate;
      res.checkOutDate = payload.checkOutDate;
      res.nights = newNights;
      // Preserve locked nightlyRateSnapshot at booking time
      res.totalAmount = res.rooms.reduce(
        (sum, r) => sum + r.nightlyRateSnapshot * newNights,
        0
      );

      if (provisional) {
        const room = provisional.items.find((item) => item.category === 'ROOM_CHARGE');
        const fee = provisional.items.find((item) => item.category === 'SERVICE_FEE');
        if (room) { room.quantity = newNights; room.amount = room.unitPrice * newNights; }
        if (fee) { fee.amount = Math.round(res.totalAmount * .05); fee.unitPrice = fee.amount; }
        recalculateFolio(provisional);
        res.totalAmount = provisional.totalCharges;
      }
      this.logAudit(
        scope,
        'RESERVATION_DATES_MODIFIED',
        'Reservation',
        res.confirmationCode,
        res.propertyId,
        `Đổi lịch ${res.checkInDate} → ${res.checkOutDate} (${newNights} đêm, giữ nguyên snapshot giá)`
      );
      return res;
    }

    throw new ValidationError('Hành động không được hỗ trợ.');
  }

  public createGroupAllotment(
    scope: ResolvedScope,
    input: {
      propertyId: string;
      roomTypeId: string;
      groupCode: string;
      groupName: string;
      organization: string;
      allocatedRooms: number;
      contractedRate: number;
      startDate: string;
      endDate: string;
      cutoffDate: string;
    }
  ) {
    assertWritePermission(scope, 'Không có quyền tạo Group Allotment.');
    assertPropertyInScope(scope, input.propertyId);

    if (!input.groupCode?.trim() || !input.groupName?.trim() || !input.organization?.trim()) {
      throw new ValidationError('Mã đoàn, tên đoàn và đơn vị tổ chức không được để trống.');
    }
    if (!Number.isSafeInteger(input.allocatedRooms) || input.allocatedRooms <= 0 || !Number.isFinite(input.contractedRate) || input.contractedRate <= 0) {
      throw new ValidationError('Số lượng phòng giữ quỹ và đơn giá hợp đồng phải lớn hơn 0.');
    }
    diffNights(input.startDate, input.endDate);

    if (!hospitalityRepository.getRoomTypes([input.propertyId]).some((type) => type.id === input.roomTypeId)) {
      throw new ValidationError('Hạng phòng không thuộc cơ sở đã chọn.');
    }
    const property = hospitalityRepository.getProperties().find((row) => row.id === input.propertyId);
    if (!property) throw new NotFoundError('Không tìm thấy cơ sở.');
    if (roomAvailability(property, input.roomTypeId, input.startDate, input.endDate).available < input.allocatedRooms) {
      throw new ValidationError('Quỹ phòng khả dụng không đủ để tạo giữ chỗ đoàn.');
    }
    const allotment: GroupAllotment = {
      id: `allot-${Date.now()}`,
      propertyId: input.propertyId,
      roomTypeId: input.roomTypeId,
      groupCode: input.groupCode.trim().toUpperCase(),
      groupName: input.groupName.trim(),
      organization: input.organization.trim(),
      allocatedRooms: Math.round(input.allocatedRooms),
      pickedUpRooms: 0,
      releasedRooms: 0,
      contractedRate: Math.round(input.contractedRate),
      startDate: input.startDate,
      endDate: input.endDate,
      cutoffDate: input.cutoffDate,
      status: 'ACTIVE',
    };

    const saved = hospitalityRepository.saveGroupAllotment(allotment);
    this.logAudit(
      scope,
      'GROUP_ALLOTMENT_CREATED',
      'GroupAllotment',
      saved.groupCode,
      saved.propertyId,
      `${saved.groupName} (${saved.allocatedRooms} phòng @ ${saved.contractedRate.toLocaleString('vi-VN')} ₫)`
    );
    return saved;
  }

  public releaseGroupAllotment(scope: ResolvedScope, allotmentId: string) {
    assertWritePermission(scope, 'Không có quyền giải phóng quỹ phòng đoàn.');
    const allot = hospitalityRepository.findAllotmentById(allotmentId);
    if (!allot) throw new NotFoundError('Không tìm thấy Group Allotment.');
    assertPropertyInScope(scope, allot.propertyId);

    const unused = Math.max(0, allot.allocatedRooms - allot.pickedUpRooms - allot.releasedRooms);
    allot.releasedRooms += unused;
    allot.status = 'RELEASED';
    hospitalityRepository.saveGroupAllotment(allot);

    this.logAudit(
      scope,
      'GROUP_ALLOTMENT_RELEASED',
      'GroupAllotment',
      allot.groupCode,
      allot.propertyId,
      `Giải phóng ${unused} phòng chưa sử dụng về quỹ phòng mở.`
    );
    return allot;
  }

  // ============================================================================
  // 3. FRONT DESK (CHECK-IN, FOLIO, PAYMENTS/REFUNDS, CHECK-OUT)
  // ============================================================================

  public getFrontDeskWorkspace(scope: ResolvedScope) {
    const propIds = scope.allowedPropertyIds;
    const properties = new Map(
      hospitalityRepository.getProperties().map((p) => [p.id, p])
    );

    const reservations = hospitalityRepository.getReservations(propIds);
    const stays = hospitalityRepository.getStayRecords(propIds);
    const folios = hospitalityRepository.getFolios(propIds);
    const rooms = hospitalityRepository.getRooms(propIds);
    const docs = hospitalityRepository.getGuestDocuments();

    const folioMap = new Map(folios.map((f) => [f.id, f]));
    const resMap = new Map(reservations.map((r) => [r.id, r]));

    const tiers = customerTiers(scope);
    const arrivals = reservations
      .filter(
        (r) =>
          (r.status === 'CONFIRMED' || r.status === 'CHECKED_IN') &&
          r.rooms.some((rm) => rm.status === 'RESERVED')
      )
      .map((r) => ({
        ...r, customerTier: tiers.get(r.guestId) ?? 'MEMBER' as const,
        propertyCode: properties.get(r.propertyId)?.code ?? '',
        propertyName: properties.get(r.propertyId)?.name ?? '',
      }));

    const inHouse = stays
      .filter((s) => s.status === 'CHECKED_IN')
      .map((s) => {
        const folio = folioMap.get(s.folioId);
        const res = resMap.get(s.reservationId);
        const guestDocs = docs.filter((d) => d.guestId === s.guestId && d.propertyId === s.propertyId);
        return {
          ...s,
          propertyCode: properties.get(s.propertyId)?.code ?? '',
          propertyName: properties.get(s.propertyId)?.name ?? '',
          confirmationCode: res?.confirmationCode ?? '',
          bookingChannel: res?.bookingChannel ?? '',
          folio,
          documents: guestDocs,
        };
      });

    const today = businessDate(hospitalityRepository.getHotelGroups().find((group) => group.id === scope.user.hotelGroupId)?.timezone);
    const departures = inHouse.filter((s) => s.checkOutDate <= today);

    const readyRooms = rooms.filter(
      (r) => r.occupancyStatus === 'VACANT' && r.availabilityStatus !== 'BLOCKED'
    );

    return {
      arrivals,
      inHouse,
      departures,
      readyRooms,
      recentFolios: folios.slice(0, 10),
    };
  }

  public checkInGuest(
    scope: ResolvedScope,
    input: {
      reservationId: string;
      reservationRoomId: string;
      roomId: string;
      documentType: GuestDocument['documentType'];
      documentNumber: string;
      issuingCountry: string;
      expiryDate?: string;
      depositAmount?: number;
      depositMethod?: PaymentRecord['method'];
    }
  ) {
    assertWritePermission(scope, 'Không có quyền thực hiện Check-in.');
    const res = hospitalityRepository.findReservationById(input.reservationId);
    if (!res) throw new NotFoundError('Không tìm thấy mã đặt phòng.');
    assertPropertyInScope(scope, res.propertyId);

    const awaitingPayment = [...walkInOrders().values()].some((order) =>
      order.kind === 'ROOM' && order.bookingId === res.id && order.state === 'HELD');
    if (awaitingPayment) throw new ValidationError('Lượt đặt Walk-in đang chờ thanh toán.');
    const resRoom = res.rooms.find((r) => r.id === input.reservationRoomId);
    if (!resRoom || resRoom.status !== 'RESERVED') {
      throw new ValidationError('Hạng mục phòng trong đặt chỗ này không ở trạng thái chờ Check-in.');
    }

    const room = hospitalityRepository.findRoomById(input.roomId);
    if (!room || room.propertyId !== res.propertyId) {
      throw new ValidationError('Phòng được chọn không thuộc cơ sở của đặt phòng.');
    }
    if (room.occupancyStatus !== 'VACANT') {
      throw new ValidationError(
        `Phòng ${room.roomNumber} hiện đang ${room.occupancyStatus}, không thể Check-in.`
      );
    }
    if (room.availabilityStatus === 'BLOCKED') {
      throw new ValidationError(`Phòng ${room.roomNumber} đang bị khóa (Blocked).`);
    }
    if (room.housekeepingStatus !== 'CLEAN' && room.housekeepingStatus !== 'INSPECTED') {
      throw new ValidationError(
        `Phòng ${room.roomNumber} đang ở trạng thái buồng phòng "${room.housekeepingStatus}". Chỉ được phép Check-in vào phòng CLEAN hoặc INSPECTED.`
      );
    }

    if (!input.documentNumber?.trim() || !input.issuingCountry?.trim()) {
      throw new ValidationError('Vui lòng nhập đầy đủ số giấy tờ (CCCD/Passport) và quốc gia cấp.');
    }

    const nowIso = new Date().toISOString();
    const doc: GuestDocument = {
      id: `doc-${Date.now()}`,
      propertyId: res.propertyId,
      guestId: res.guestId,
      documentType: input.documentType || 'CCCD',
      documentNumber: input.documentNumber.trim().toUpperCase(),
      issuingCountry: input.issuingCountry.trim(),
      expiryDate: input.expiryDate || undefined,
      verifiedBy: scope.user.fullName,
      verifiedAt: nowIso,
    };
    hospitalityRepository.addGuestDocument(doc);

    const stayId = `stay-${Date.now()}`;
    const provisional = hospitalityRepository.getFolios([res.propertyId]).find((item) =>
      item.reservationId === res.id && item.provisional && item.status === 'OPEN' && !item.stayId);
    const folioId = provisional?.id ?? 'fol-' + randomUUID();
    const propCode =
      hospitalityRepository.getProperties().find((p) => p.id === res.propertyId)?.code ??
      'LUX';

    const roomChargeAmount = resRoom.nightlyRateSnapshot * res.nights;
    const initialItems: FolioItem[] = [
      {
        id: `fi-${randomUUID()}`,
        folioId,
        category: 'ROOM_CHARGE',
        description: `${resRoom.roomTypeName} #${room.roomNumber} (${res.nights} đêm x ${resRoom.nightlyRateSnapshot.toLocaleString('vi-VN')} ₫)`,
        quantity: res.nights,
        unitPrice: resRoom.nightlyRateSnapshot,
        amount: roomChargeAmount,
        postedAt: nowIso,
      },
    ];

    const initialPayments: PaymentRecord[] = [];
    // Allocate reservation prepaid deposit proportionally on first check-in or explicit deposit
    const explicitDeposit = Math.max(0, Math.round(input.depositAmount ?? 0));
    const proportionalPrepaid =
      res.paidAmount > 0 && res.status === 'CONFIRMED'
        ? Math.min(roomChargeAmount, res.paidAmount)
        : 0;

    if (!provisional && proportionalPrepaid > 0) {
      initialPayments.push({
        id: `pay-${Date.now()}-pre`,
        propertyId: res.propertyId,
        folioId,
        amount: proportionalPrepaid,
        method: 'BANK_TRANSFER',
        referenceNo: `DEP-${res.confirmationCode}`,
        receivedBy: scope.user.fullName,
        notes: 'Chuyển từ tiền đặt cọc đặt phòng',
        createdAt: nowIso,
      });
    }
    if (explicitDeposit > 0) {
      initialPayments.push({
        id: `pay-${Date.now()}-ci`,
        propertyId: res.propertyId,
        folioId,
        amount: explicitDeposit,
        method: input.depositMethod ?? 'CARD',
        referenceNo: `CI-${Math.floor(10000 + Math.random() * 90000)}`,
        receivedBy: scope.user.fullName,
        notes: 'Thu thêm đặt cọc khi Check-in',
        createdAt: nowIso,
      });
    }

    const newFolio: Folio = provisional ?? {
      id: folioId,
      propertyId: res.propertyId,
      reservationId: res.id,
      stayId,
      guestId: res.guestId,
      guestName: res.guestName,
      folioNumber: `FOL-${propCode}-${Math.floor(100000 + Math.random() * 900000)}`,
      status: 'OPEN',
      totalCharges: 0,
      totalPayments: 0,
      totalRefunds: 0,
      balance: 0,
      currency: 'VND',
      items: initialItems,
      payments: initialPayments,
      refunds: [],
      createdAt: nowIso,
    };
    if (provisional) {
      provisional.stayId = stayId;
      provisional.provisional = false;
      provisional.payments.push(...initialPayments);
    } else hospitalityRepository.addFolio(newFolio);
    recalculateFolio(newFolio);

    const stay: StayRecord = {
      id: stayId,
      propertyId: res.propertyId,
      reservationId: res.id,
      reservationRoomId: resRoom.id,
      roomId: room.id,
      roomNumber: room.roomNumber,
      guestId: res.guestId,
      guestName: res.guestName,
      vipLevel: res.vipLevel,
      status: 'CHECKED_IN',
      keyCardCode: `KC-${propCode}-${room.roomNumber}`,
      checkOutDate: res.checkOutDate,
      checkedInAt: nowIso,
      checkedInBy: scope.user.fullName,
      folioId,
    };
    hospitalityRepository.addStayRecord(stay);

    resRoom.roomId = room.id;
    resRoom.roomNumber = room.roomNumber;
    resRoom.status = 'CHECKED_IN';
    res.status = 'CHECKED_IN';

    hospitalityRepository.updateRoomStatus(room.id, {
      occupancyStatus: 'OCCUPIED',
      availabilityStatus: 'OPEN',
      guestName: res.guestName,
      vipTier: res.vipLevel,
      checkOutDate: res.checkOutDate,
      notes: `Check-in từ mã ${res.confirmationCode}`,
    });

    this.logAudit(
      scope,
      'FRONT_DESK_CHECK_IN',
      'StayRecord',
      stay.id,
      res.propertyId,
      `Check-in ${res.guestName} vào phòng ${room.roomNumber} (${doc.documentType} ${doc.documentNumber}), tạo ${newFolio.folioNumber}`
    );

    return { stay, folio: newFolio, document: doc };
  }

  public postFolioCharge(
    scope: ResolvedScope,
    folioId: string,
    input: {
      category: FolioItem['category'];
      description: string;
      quantity: number;
      unitPrice: number;
    }
  ) {
    assertWritePermission(scope, 'Không có quyền ghi nhận chi phí lên Folio.');
    let folio = hospitalityRepository.findFolioById(folioId);
    if (!folio) throw new NotFoundError('Không tìm thấy Folio.');
    assertPropertyInScope(scope, folio.propertyId);

    if (folio.status !== 'OPEN') {
      throw new ValidationError('Folio đã tất toán, không thể ghi thêm chi phí.');
    }
    if (issuanceFor(folio.id)) {
      const stay = folio.stayId && hospitalityRepository.findStayById(folio.stayId);
      if (!stay || stay.status !== 'CHECKED_IN') throw new ValidationError('Folio đã khóa để phát hành hóa đơn.');
      const origin = folio.supplementFor ?? folio.id;
      const followUp = hospitalityRepository.getFolios([folio.propertyId]).find((row) =>
        row.stayId === stay.id && row.supplementFor === origin && row.status === 'OPEN' && !issuanceFor(row.id));
      if (followUp) folio = followUp;
      else {
        const id = randomUUID();
        folio = { ...folio, id, supplementFor: origin, folioNumber: 'F-' + id.replaceAll('-', '').toUpperCase(),
          items: [], payments: [], refunds: [], createdAt: new Date().toISOString() };
        recalculateFolio(folio);
        hospitalityRepository.addFolio(folio);
      }
    }
    if (!input.description?.trim() || input.quantity <= 0 || input.unitPrice <= 0) {
      throw new ValidationError('Mô tả, số lượng và đơn giá phải hợp lệ (> 0).');
    }

    const amount = Math.round(input.quantity * input.unitPrice);
    const item: FolioItem = {
      id: `fi-${randomUUID()}`,
      folioId: folio.id,
      category: input.category,
      description: input.description.trim(),
      quantity: Math.round(input.quantity),
      unitPrice: Math.round(input.unitPrice),
      amount,
      postedAt: new Date().toISOString(),
    };
    folio.items.push(item);
    recalculateFolio(folio);

    this.logAudit(
      scope,
      'FOLIO_CHARGE_POSTED',
      'Folio',
      folio.folioNumber,
      folio.propertyId,
      `+${amount.toLocaleString('vi-VN')} ₫ (${item.category}: ${item.description})`
    );
    return folio;
  }

  public postFolioPayment(
    scope: ResolvedScope,
    folioId: string,
    input: {
      amount: number;
      method: PaymentRecord['method'];
      referenceNo?: string;
      notes?: string;
      billingMode?: PaymentRecord['billingMode'];
    }
  ) {
    assertWritePermission(scope, 'Không có quyền thu tiền trên Folio.');
    const folio = hospitalityRepository.findFolioById(folioId);
    if (!folio) throw new NotFoundError('Không tìm thấy Folio.');
    assertPropertyInScope(scope, folio.propertyId);

    if (input.amount <= 0) {
      throw new ValidationError('Số tiền thanh toán phải lớn hơn 0.');
    }

    const payment: PaymentRecord = {
      id: `pay-${randomUUID()}`,
      propertyId: folio.propertyId,
      folioId: folio.id,
      amount: Math.round(input.amount),
      method: input.method,
      referenceNo:
        input.referenceNo?.trim() ||
        `TXN-${Math.floor(100000 + Math.random() * 900000)}`,
      receivedBy: scope.user.fullName,
      billingMode: input.billingMode,
      notes: input.notes?.trim(),
      createdAt: new Date().toISOString(),
    };

    folio.payments.push(payment);
    recalculateFolio(folio);
    finalizeWalkInPayment(folio);

    this.logAudit(
      scope,
      'FOLIO_PAYMENT_RECORDED',
      'Payment',
      payment.referenceNo,
      folio.propertyId,
      `Thu ${payment.amount.toLocaleString('vi-VN')} ₫ (${payment.method}) vào ${folio.folioNumber}`
    );
    return folio;
  }

  public postFolioRefund(
    scope: ResolvedScope,
    folioId: string,
    input: {
      paymentId?: string;
      amount: number;
      method: RefundRecord['method'];
      reason: string;
    }
  ) {
    assertWritePermission(scope, 'Không có quyền thực hiện hoàn tiền.');
    const folio = hospitalityRepository.findFolioById(folioId);
    if (!folio) throw new NotFoundError('Không tìm thấy Folio.');
    assertPropertyInScope(scope, folio.propertyId);

    if (input.amount <= 0) {
      throw new ValidationError('Số tiền hoàn trả phải lớn hơn 0.');
    }
    if (!input.reason?.trim()) {
      throw new ValidationError('Bắt buộc nhập lý do hoàn tiền để lưu vết kiểm toán.');
    }
    const maxRefundable = folio.totalPayments - folio.totalRefunds;
    if (input.amount > maxRefundable) {
      throw new ValidationError(
        `Số tiền hoàn (${input.amount.toLocaleString('vi-VN')} ₫) vượt quá số tiền đã thu ròng (${maxRefundable.toLocaleString('vi-VN')} ₫).`
      );
    }

    const refund: RefundRecord = {
      id: `ref-${Date.now()}`,
      propertyId: folio.propertyId,
      folioId: folio.id,
      paymentId: input.paymentId,
      amount: Math.round(input.amount),
      method: input.method,
      reason: input.reason.trim(),
      approvedBy: scope.user.fullName,
      createdAt: new Date().toISOString(),
    };

    // Immutable: append Refund record without deleting original Payment
    folio.refunds.push(refund);
    recalculateFolio(folio);

    this.logAudit(
      scope,
      'FOLIO_REFUND_ISSUED',
      'Refund',
      refund.id,
      folio.propertyId,
      `Hoàn ${refund.amount.toLocaleString('vi-VN')} ₫ trên ${folio.folioNumber} · Lý do: ${refund.reason}`
    );
    return folio;
  }

  public checkOutStay(scope: ResolvedScope, stayId: string) {
    assertWritePermission(scope, 'Không có quyền thực hiện Check-out.');
    const stay = hospitalityRepository.findStayById(stayId);
    if (!stay) throw new NotFoundError('Không tìm thấy hồ sơ lưu trú (StayRecord).');
    assertPropertyInScope(scope, stay.propertyId);

    if (stay.status !== 'CHECKED_IN') {
      throw new ValidationError('Khách đã hoàn tất Check-out trước đó.');
    }

    const folio = hospitalityRepository.findFolioById(stay.folioId);
    if (!folio) throw new NotFoundError('Không tìm thấy Folio thanh toán.');
    const stayFolios = hospitalityRepository.getFolios([stay.propertyId])
      .filter((item) => item.status !== 'VOID' && (item.id === folio.id || item.stayId === stay.id));
    for (const item of stayFolios) {
      recalculateFolio(item);
      if (item.balance > 0) {
        throw new ValidationError(
          `Folio ${item.folioNumber} còn công nợ ${item.balance.toLocaleString('vi-VN')} ₫. Vui lòng thu đủ trước khi Check-out.`
        );
      }
    }

    const nowIso = new Date().toISOString();
    stayFolios.forEach((item) => { item.status = 'SETTLED'; });
    stay.status = 'CHECKED_OUT';
    stay.checkedOutAt = nowIso;
    stay.checkedOutBy = scope.user.fullName;

    const res = hospitalityRepository.findReservationById(stay.reservationId);
    if (res) {
      const rm = res.rooms.find((r) => r.id === stay.reservationRoomId);
      if (rm) rm.status = 'CHECKED_OUT';
      if (res.rooms.every((r) => r.status === 'CHECKED_OUT' || r.status === 'CANCELLED')) {
        res.status = 'CHECKED_OUT';
      }
    }

    hospitalityRepository.updateRoomStatus(stay.roomId, {
      occupancyStatus: 'VACANT',
      housekeepingStatus: 'DIRTY',
      guestName: '',
      vipTier: 0,
      checkOutDate: '',
      notes: 'Vừa Check-out — chờ buồng phòng dọn turnover',
    });

    const autoTask: HousekeepingTask = {
      id: `hk-${Date.now()}`,
      propertyId: stay.propertyId,
      roomId: stay.roomId,
      roomNumber: stay.roomNumber,
      taskType: 'TURNOVER',
      priority: 'HIGH',
      status: 'PENDING',
      shift: 'MORNING',
      scheduledAt: nowIso,
      notes: `Sinh tự động sau khi khách ${stay.guestName} Check-out`,
    };
    hospitalityRepository.addHousekeepingTask(autoTask);

    this.logAudit(
      scope,
      'FRONT_DESK_CHECK_OUT',
      'StayRecord',
      stay.id,
      stay.propertyId,
      `Check-out phòng ${stay.roomNumber}, tất toán ${folio.folioNumber}, tự động sinh phiếu dọn phòng ${autoTask.id}`
    );

    return { stay, folio, generatedTask: autoTask };
  }

  // ============================================================================
  // 4. HOUSEKEEPING & ENGINEERING
  // ============================================================================

  public getHousekeepingEngineeringWorkspace(scope: ResolvedScope) {
    const propIds = scope.allowedPropertyIds;
    const propMap = new Map(
      hospitalityRepository.getProperties().map((p) => [p.id, p])
    );

    const tasks = hospitalityRepository.getHousekeepingTasks(propIds).map((t) => ({
      ...t,
      propertyCode: propMap.get(t.propertyId)?.code ?? '',
      propertyName: propMap.get(t.propertyId)?.name ?? '',
    }));

    const assets = hospitalityRepository.getRoomAssets(propIds).map((a) => ({
      ...a,
      propertyCode: propMap.get(a.propertyId)?.code ?? '',
    }));

    const tickets = hospitalityRepository.getMaintenanceTickets(propIds).map((m) => ({
      ...m,
      propertyCode: propMap.get(m.propertyId)?.code ?? '',
      propertyName: propMap.get(m.propertyId)?.name ?? '',
    }));

    const roomBlocks = hospitalityRepository.getRoomBlocks(propIds).map((b) => ({
      ...b,
      propertyCode: propMap.get(b.propertyId)?.code ?? '',
    }));

    const rooms = hospitalityRepository.getRooms(propIds);

    return { tasks, assets, tickets, roomBlocks, rooms };
  }

  public createHousekeepingTask(
    scope: ResolvedScope,
    input: {
      roomId: string;
      taskType: HousekeepingTask['taskType'];
      priority: HousekeepingTask['priority'];
      shift: HousekeepingTask['shift'];
      assignedTo?: string;
      notes?: string;
    }
  ) {
    assertWritePermission(scope, 'Không có quyền tạo nhiệm vụ buồng phòng.');
    const room = hospitalityRepository.findRoomById(input.roomId);
    if (!room) throw new NotFoundError('Không tìm thấy phòng.');
    assertPropertyInScope(scope, room.propertyId);

    const task: HousekeepingTask = {
      id: `hk-${randomUUID()}`,
      propertyId: room.propertyId,
      roomId: room.id,
      roomNumber: room.roomNumber,
      taskType: input.taskType,
      priority: input.priority,
      status: 'PENDING',
      shift: input.shift,
      assignedTo: input.assignedTo?.trim() || undefined,
      scheduledAt: new Date().toISOString(),
      notes: input.notes?.trim() || undefined,
    };
    hospitalityRepository.addHousekeepingTask(task);

    this.logAudit(
      scope,
      'HOUSEKEEPING_TASK_CREATED',
      'HousekeepingTask',
      task.id,
      room.propertyId,
      `Phòng ${room.roomNumber} · ${task.taskType} (${task.shift}) → ${task.assignedTo ?? 'Chưa phân công'}`
    );
    return task;
  }

  public updateHousekeepingTask(
    scope: ResolvedScope,
    taskId: string,
    patch: {
      expectedRevision?: number;
      status?: HousekeepingTask['status'];
      assignedTo?: string;
      shift?: HousekeepingTask['shift'];
      priority?: HousekeepingTask['priority'];
    }
  ) {
    assertWritePermission(scope, 'Không có quyền cập nhật nhiệm vụ buồng phòng.');
    const task = hospitalityRepository.findHousekeepingTaskById(taskId);
    if (!task) throw new NotFoundError('Không tìm thấy nhiệm vụ buồng phòng.');
    assertPropertyInScope(scope, task.propertyId);
    if (patch.expectedRevision !== undefined && patch.expectedRevision !== (task.revision ?? 0)) {
      throw new ValidationError('Nhiệm vụ vừa được cập nhật. Xem lại thông tin trước khi lưu.');
    }

    if (patch.assignedTo !== undefined) {
      const assignee = patch.assignedTo.trim() || undefined;
      if (task.assignedTo !== assignee) task.assigneeId = undefined;
      task.assignedTo = assignee;
    }
    if (patch.shift !== undefined) task.shift = patch.shift;
    if (patch.priority !== undefined) task.priority = patch.priority;

    if (patch.status) {
      task.status = patch.status;
      const nowIso = new Date().toISOString();
      if (patch.status === 'IN_PROGRESS') {
        hospitalityRepository.updateRoomStatus(task.roomId, {
          housekeepingStatus: 'IN_PROGRESS',
        });
      } else if (patch.status === 'COMPLETED') {
        task.completedAt = nowIso;
        hospitalityRepository.updateRoomStatus(task.roomId, {
          housekeepingStatus: 'CLEAN',
        });
      } else if (patch.status === 'INSPECTED') {
        task.completedAt = task.completedAt || nowIso;
        task.inspectedAt = nowIso;
        task.inspectedBy = scope.user.fullName;
        hospitalityRepository.updateRoomStatus(task.roomId, {
          housekeepingStatus: 'INSPECTED',
        });
      }
    }

    task.revision = (task.revision ?? 0) + 1;
    this.logAudit(
      scope,
      'HOUSEKEEPING_TASK_UPDATED',
      'HousekeepingTask',
      task.id,
      task.propertyId,
      `Phòng ${task.roomNumber} → ${task.status}${task.assignedTo ? ` (${task.assignedTo})` : ''}`
    );
    return task;
  }

  public createMaintenanceTicket(
    scope: ResolvedScope,
    input: {
      propertyId: string;
      roomId?: string;
      assetId?: string;
      maintenanceType: MaintenanceTicket['maintenanceType'];
      category: MaintenanceTicket['category'];
      title: string;
      description?: string;
      severity: MaintenanceTicket['severity'];
      assignedTo?: string;
      requiresRoomBlock?: boolean;
      scheduledDueAt?: string;
    }
  ) {
    assertWritePermission(scope, 'Không có quyền tạo phiếu bảo trì.');
    assertPropertyInScope(scope, input.propertyId);

    if (!input.title?.trim()) {
      throw new ValidationError('Tiêu đề phiếu báo hỏng/bảo trì không được để trống.');
    }
    const property = hospitalityRepository.getProperties().find((row) => row.id === input.propertyId);
    if (!property) throw new NotFoundError('Không tìm thấy cơ sở.');
    const openedDay = propertyBusinessDate(property);
    const scheduledDueAt = input.scheduledDueAt || addDays(openedDay, 1);
    const scheduledDay = scheduledDueAt.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDay) || !Number.isFinite(Date.parse(scheduledDay)) || addDays(scheduledDay, 0) !== scheduledDay) {
      throw new ValidationError('Chọn ngày đến hạn bảo trì hợp lệ.');
    }

    const room = input.roomId ? hospitalityRepository.findRoomById(input.roomId) : undefined;
    if (input.roomId && room?.propertyId !== input.propertyId) {
      throw new ValidationError('Phòng không thuộc cơ sở đã chọn.');
    }

    if (input.requiresRoomBlock && room && room.occupancyStatus === 'OCCUPIED') {
      throw new ValidationError(
        `Phòng ${room.roomNumber} đang có khách ở, không thể tự động khóa phòng (RoomBlock). Hãy chuyển phòng khách trước.`
      );
    }

    const asset = input.assetId
      ? hospitalityRepository.findRoomAssetById(input.assetId)
      : undefined;
    if (input.assetId && (asset?.propertyId !== input.propertyId || (room && room.id !== asset.roomId))) {
      throw new ValidationError('Thiết bị không thuộc phòng hoặc cơ sở đã chọn.');
    }

    const ticket: MaintenanceTicket = {
      id: `mt-${randomUUID()}`,
      propertyId: input.propertyId,
      roomId: room?.id,
      roomNumber: room?.roomNumber,
      assetId: asset?.id,
      assetName: asset?.name,
      maintenanceType: input.maintenanceType,
      category: input.category,
      title: input.title.trim(),
      description: input.description?.trim(),
      severity: input.severity,
      status: input.assignedTo?.trim() ? 'ASSIGNED' : 'OPEN',
      assignedTo: input.assignedTo?.trim() || undefined,
      requiresRoomBlock: Boolean(input.requiresRoomBlock && room),
      reportedAt: new Date().toISOString(),
      scheduledDueAt,
    };

    hospitalityRepository.addMaintenanceTicket(ticket);

    if (asset) {
      asset.status = input.severity === 'CRITICAL' || input.severity === 'HIGH' ? 'FAULTY' : 'NEEDS_SERVICE';
    }

    let createdBlock: RoomBlock | null = null;
    if (ticket.requiresRoomBlock && room) {
      createdBlock = {
        id: `blk-${randomUUID()}`,
        propertyId: room.propertyId,
        roomId: room.id,
        roomNumber: room.roomNumber,
        blockReason: 'MAINTENANCE',
        startDate: openedDay,
        endDate: addDays(scheduledDay >= openedDay ? scheduledDay : openedDay, 1),
        status: 'ACTIVE',
        createdBy: scope.user.fullName,
        notes: `Khóa tự động từ phiếu bảo trì: ${ticket.title}`,
        createdAt: new Date().toISOString(),
      };
      hospitalityRepository.addRoomBlock(createdBlock);
      hospitalityRepository.updateRoomStatus(room.id, {
        occupancyStatus: 'OUT_OF_ORDER',
        availabilityStatus: 'BLOCKED',
        notes: `OOO: ${ticket.title}`,
      });
    }

    this.logAudit(
      scope,
      'MAINTENANCE_TICKET_CREATED',
      'MaintenanceTicket',
      ticket.id,
      ticket.propertyId,
      `${ticket.maintenanceType} [${ticket.severity}] ${ticket.title}${
        createdBlock ? ` · Đã khóa phòng ${room?.roomNumber}` : ''
      }`
    );

    return { ticket, createdBlock };
  }

  public updateMaintenanceTicket(
    scope: ResolvedScope,
    ticketId: string,
    patch: { status: MaintenanceTicket['status']; assignedTo?: string }
  ) {
    assertWritePermission(scope, 'Không có quyền cập nhật phiếu bảo trì.');
    const ticket = hospitalityRepository.findMaintenanceTicketById(ticketId);
    if (!ticket) throw new NotFoundError('Không tìm thấy phiếu bảo trì.');
    assertPropertyInScope(scope, ticket.propertyId);

    if (patch.assignedTo !== undefined) {
      ticket.assignedTo = patch.assignedTo.trim() || undefined;
    }
    ticket.status = patch.status;

    if (patch.status === 'RESOLVED') {
      ticket.resolvedAt = new Date().toISOString();
      if (ticket.assetId) {
        const asset = hospitalityRepository.findRoomAssetById(ticket.assetId);
        if (asset?.propertyId === ticket.propertyId) {
          asset.status = 'OPERATIONAL';
          asset.lastServicedAt = '2026-12-08';
        }
      }
      if (ticket.roomId) {
        const activeBlocks = hospitalityRepository
          .getRoomBlocks([ticket.propertyId])
          .filter((b) => b.roomId === ticket.roomId && b.status === 'ACTIVE');
        activeBlocks.forEach((b) => {
          b.status = 'RELEASED';
        });
        const room = hospitalityRepository.findRoomById(ticket.roomId);
        if (room && room.occupancyStatus === 'OUT_OF_ORDER') {
          hospitalityRepository.updateRoomStatus(room.id, {
            occupancyStatus: 'VACANT',
            availabilityStatus: 'OPEN',
            housekeepingStatus: 'DIRTY',
            notes: 'Hoàn tất sửa chữa — chờ buồng phòng vệ sinh lại',
          });
        }
      }
    }

    this.logAudit(
      scope,
      'MAINTENANCE_TICKET_UPDATED',
      'MaintenanceTicket',
      ticket.id,
      ticket.propertyId,
      `Trạng thái → ${ticket.status}${ticket.roomNumber ? ` (Phòng ${ticket.roomNumber})` : ''}`
    );
    return ticket;
  }

  public releaseRoomBlock(scope: ResolvedScope, blockId: string) {
    assertWritePermission(scope, 'Không có quyền mở khóa phòng.');
    const block = hospitalityRepository.findRoomBlockById(blockId);
    if (!block) throw new NotFoundError('Không tìm thấy bản ghi khóa phòng.');
    assertPropertyInScope(scope, block.propertyId);

    block.status = 'RELEASED';
    const room = hospitalityRepository.findRoomById(block.roomId);
    if (room) {
      hospitalityRepository.updateRoomStatus(room.id, {
        occupancyStatus: room.occupancyStatus === 'OUT_OF_ORDER' ? 'VACANT' : room.occupancyStatus,
        availabilityStatus: 'OPEN',
        notes: 'Đã mở khóa phòng',
      });
    }

    this.logAudit(
      scope,
      'ROOM_BLOCK_RELEASED',
      'RoomBlock',
      block.id,
      block.propertyId,
      `Mở khóa phòng ${block.roomNumber}`
    );
    return block;
  }
}

export const operationsService = new OperationsService();
