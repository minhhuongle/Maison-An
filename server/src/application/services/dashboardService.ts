import { addDays, businessDate } from '../../domain/services/businessDate';
import { randomUUID } from 'node:crypto';
import { workspace } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository } from '../../dataAccess/repositories/hospitalityRepository';
import { reconcileRoomInventory } from './roomInventoryService';
import { experienceNamespace, type ExperienceState } from '../../domain/entities/experience';
import {
  HousekeepingStatus,
  OccupancyStatus,
} from '../../domain/entities/hospitality';
import {
  aggregateChannelRevenue,
  aggregateDailyTrend,
  aggregatePropertyRevenue,
  computeExecutiveKpis,
} from '../../domain/services/kpiCalculator';
import {
  hasPermission,
  ResolvedScope,
  resolveEffectiveScope,
} from '../../domain/services/rbacPolicy';

export class ForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class DashboardService {
  public getContextBootstrap(scope: ResolvedScope) {
    const groups = scope.user.scopeLevel === 'GROUP' ? hospitalityRepository.getHotelGroups().filter((group) => group.id === scope.user.hotelGroupId) : [];
    const allBrands = hospitalityRepository.getBrands();
    const allProperties = hospitalityRepository.getProperties();

    const allowedBrands = allBrands.filter((b) =>
      scope.allowedBrandIds.includes(b.id)
    );
    const allowedProperties = allProperties.filter((p) =>
      scope.allowedPropertyIds.includes(p.id)
    );

    // Return full hierarchy filtered by user's maximum allowed data scope (not clamped by temporary dropdown selection)
    const userMaxProps = allProperties.filter((p) => {
      if (scope.user.scopeLevel === 'GROUP') return p.hotelGroupId === scope.user.hotelGroupId;
      if (scope.user.scopeLevel === 'BRAND') return p.brandId === scope.user.brandId;
      return p.id === scope.user.propertyId;
    });
    const userMaxBrandIds = new Set(userMaxProps.map((p) => p.brandId));
    const userMaxBrands = allBrands.filter((b) => userMaxBrandIds.has(b.id));

    return {
      activeUser: scope.user,
      activeRole: {
        code: scope.user.roleCode, name: scope.user.roleName, description: scope.user.roleDescription,
        defaultScope: scope.user.roleDefaultScope, permissions: scope.user.permissions,
      },
      hierarchy: {
        groups,
        brands: userMaxBrands,
        properties: userMaxProps,
      },
      activeScope: {
        effectiveScopeLevel: scope.effectiveScopeLevel,
        selectedGroupId: scope.user.hotelGroupId,
        selectedBrandId: scope.requested.brandId ?? null,
        selectedPropertyId: scope.requested.propertyId ?? null,
        allowedBrandCount: allowedBrands.length,
        allowedPropertyCount: allowedProperties.length,
        isClamped: scope.isClamped,
      },
      databaseMode: 'SQLITE_PRISMA',
    };
  }

  public getExecutiveDashboard(scope: ResolvedScope) {
    const propIds = scope.allowedPropertyIds;
    const properties = hospitalityRepository
      .getProperties()
      .filter((p) => propIds.includes(p.id));
    const brands = hospitalityRepository.getBrands();
    const buildings = hospitalityRepository.getBuildings(propIds);
    const floors = hospitalityRepository.getFloors(propIds);
    const roomTypes = hospitalityRepository.getRoomTypes(propIds);
    const rooms = hospitalityRepository.getRooms(propIds);
    const alerts = hospitalityRepository.getAlerts(propIds).filter((alert) => !alert.recipientRoles || alert.recipientRoles.includes(scope.user.roleCode));
    const dailyMetrics = hospitalityRepository.getDailyMetrics(propIds);
    const channelRevenues = hospitalityRepository.getChannelRevenues(propIds);

    const timezone = hospitalityRepository.getHotelGroups().find((group) => group.id === scope.user.hotelGroupId)?.timezone ?? 'Asia/Ho_Chi_Minh';
    const observed = new Date();
    const today = businessDate(timezone, observed);
    const latest = dailyMetrics.reduce((date, row) => row.businessDate <= today && row.businessDate > date ? row.businessDate : date, '') || today;
    const kpis = computeExecutiveKpis(dailyMetrics, latest, addDays(latest, -1));
    const revenueByProperty = aggregatePropertyRevenue(
      dailyMetrics,
      properties,
      brands,
      latest
    );
    const revenueByChannel = aggregateChannelRevenue(channelRevenues);
    const dailyTrend = aggregateDailyTrend(dailyMetrics.filter((row) => row.businessDate <= today));
    const reservations = hospitalityRepository.getReservations(propIds);
    const stays = hospitalityRepository.getStayRecords(propIds);
    const inHouse = stays.filter((stay) => stay.status === 'CHECKED_IN');
    const inventory = properties.map((property) => reconcileRoomInventory(property, today));
    const operations = {
      occupiedRooms: rooms.filter((room) => room.occupancyStatus === 'OCCUPIED').length,
      availableRooms: inventory.reduce((total, property) => total + property.availableForNight, 0),
      inHouseGuests: new Set(inHouse.map((stay) => stay.guestId)).size,
      dirtyRooms: rooms.filter((room) => room.housekeepingStatus === 'DIRTY').length,
      maintenanceRooms: rooms.filter((room) => room.occupancyStatus === 'OUT_OF_ORDER').length,
      arrivals: reservations.filter((row) => row.checkInDate === today && ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].includes(row.status)).length,
      departures: new Set(stays.filter((stay) => stay.status === 'CHECKED_IN' && stay.checkOutDate === today ||
        stay.status === 'CHECKED_OUT' && stay.checkedOutAt && businessDate(timezone, new Date(stay.checkedOutAt)) === today)
        .map((stay) => stay.reservationId)).size,
      pendingRequests: pendingRequests(propIds),
      businessDate: today, timezone, propertyIds: propIds, lastUpdated: observed.toISOString(),
    };
    const daySnapshots = dailyMetrics.filter((row) => row.businessDate === latest);
    const refundTotals = { day: 0, monthToDate: 0 };
    const month = latest.slice(0, 7);
    const monthRows = dailyMetrics.filter((row) => row.businessDate.startsWith(month) && row.businessDate <= latest);
    const paymentDay = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
    for (const folio of hospitalityRepository.getFolios(propIds)) {
      for (const refund of folio.refunds) {
        const day = paymentDay.format(new Date(refund.createdAt));
        if (day === latest) refundTotals.day += refund.amount;
        if (day.startsWith(month) && day <= latest) refundTotals.monthToDate += refund.amount;
      }
    }
    const history = {
      source: 'DAILY_SNAPSHOT', businessDate: latest, timezone, propertyIds: propIds, readAt: observed.toISOString(),
      lastUpdated: daySnapshots.length && daySnapshots.every((row) => row.updatedAt) ?
        daySnapshots.map((row) => row.updatedAt!).sort().at(-1) : null,
      reportedPropertyIds: daySnapshots.map((row) => row.propertyId),
      recognizedRevenue: kpis.totalRevenue,
      foodAndBeverageRevenue: daySnapshots.reduce((total, row) => total + row.fnbRevenue, 0),
      ancillaryRevenue: daySnapshots.reduce((total, row) => total + row.ancillaryRevenue, 0),
      revenueMonthToDate: monthRows.reduce((total, row) => total + row.roomRevenue + row.fnbRevenue + row.ancillaryRevenue, 0),
      refunds: refundTotals,
    };

    const buildingMap = new Map(buildings.map((b) => [b.id, b.name]));
    const floorMap = new Map(floors.map((f) => [f.id, f.floorNumber]));
    const roomTypeMap = new Map(roomTypes.map((rt) => [rt.id, rt]));
    const propertyMap = new Map(properties.map((p) => [p.id, p]));

    const canReadOperations = hasPermission(scope.user, 'operations:read');
    const enrichedRooms = (canReadOperations ? rooms : []).map((r) => {
      const prop = propertyMap.get(r.propertyId);
      const rt = roomTypeMap.get(r.roomTypeId);
      return {
        ...r,
        propertyCode: prop?.code ?? '',
        propertyName: prop?.name ?? '',
        buildingName: buildingMap.get(r.buildingId) ?? '',
        floorNumber: floorMap.get(r.floorId) ?? 1,
        roomTypeName: rt?.name ?? '',
        roomCategory: rt?.category ?? 'DELUXE',
      };
    });

    const enrichedAlerts = alerts.filter((alert) => canReadOperations || Boolean(alert.recipientRoles))
      .map((a) => ({
        ...a,
        propertyCode: propertyMap.get(a.propertyId)?.code ?? '',
        propertyName: propertyMap.get(a.propertyId)?.name ?? '',
      }))
      .sort((a, b) => {
        const order = { CRITICAL: 0, WARNING: 1, INFO: 2 };
        return order[a.severity] - order[b.severity];
      });

    return {
      businessDate: latest,
      operations,
      history,
      inventory,
      kpis,
      revenueByProperty,
      revenueByChannel,
      dailyTrend,
      rooms: enrichedRooms,
      alerts: enrichedAlerts,
      roomStatusSummary: {
        totalSampled: rooms.length,
        occupied: operations.occupiedRooms,
        vacant: rooms.filter((r) => r.occupancyStatus === 'VACANT').length,
        reserved: reservations.filter((res) => res.status === 'CONFIRMED').length,
        dueOut: inHouse.filter((stay) => stay.checkOutDate <= today).length,
        outOfOrder: operations.maintenanceRooms,
        dirty: operations.dirtyRooms,
      },
    };
  }

  public updateRoomStatus(
    scope: ResolvedScope,
    roomId: string,
    patch: { occupancyStatus?: OccupancyStatus; housekeepingStatus?: HousekeepingStatus }
  ) {
    if (!hasPermission(scope.user, 'operations:write')) {
      throw new ForbiddenError(
        `Vai trò ${scope.user.roleCode} không có quyền cập nhật trạng thái phòng.`
      );
    }

    const existing = hospitalityRepository.findRoomById(roomId);
    if (!existing || !scope.allowedPropertyIds.includes(existing.propertyId)) {
      throw new ForbiddenError('Phòng không thuộc phạm vi dữ liệu được phép truy cập.');
    }

    const updated = hospitalityRepository.updateRoomStatus(roomId, patch);
    if (updated) {
      hospitalityRepository.appendAuditLog({
        id: `aud-${Date.now()}`,
        actorName: scope.user.fullName,
        actorRole: scope.user.roleCode,
        action: 'ROOM_STATUS_UPDATED',
        resourceType: 'Room',
        resourceId: updated.roomNumber,
        scopeContext: updated.propertyId,
        createdAt: new Date().toISOString(),
      });
    }
    return updated;
  }

  public acknowledgeAlert(scope: ResolvedScope, alertId: string) {
    if (!hasPermission(scope.user, 'operations:write')) {
      throw new ForbiddenError(
        `Vai trò ${scope.user.roleCode} không có quyền xác nhận cảnh báo.`
      );
    }
    const alerts = hospitalityRepository.getAlerts(scope.allowedPropertyIds);
    const target = alerts.find((a) => a.id === alertId && (!a.recipientRoles || a.recipientRoles.includes(scope.user.roleCode)));
    if (!target) {
      throw new ForbiddenError('Cảnh báo không thuộc phạm vi dữ liệu hiện tại.');
    }
    const updated = hospitalityRepository.acknowledgeAlert(alertId, scope.user.fullName);
    if (updated) {
      hospitalityRepository.appendAuditLog({
        id: `aud-${Date.now()}`,
        actorName: scope.user.fullName,
        actorRole: scope.user.roleCode,
        action: 'ALERT_ACKNOWLEDGED',
        resourceType: 'OperationalAlert',
        resourceId: alertId,
        scopeContext: updated.propertyId,
        createdAt: new Date().toISOString(),
      });
    }
    return updated;
  }

  public getOrganizationOverview(current: ResolvedScope) {
    const scope = resolveEffectiveScope(current.user, {}, hospitalityRepository.getProperties());
    const groups = scope.user.scopeLevel === 'GROUP' ? hospitalityRepository.getHotelGroups().filter((group) => group.id === scope.user.hotelGroupId) : [];
    const brands = hospitalityRepository
      .getBrands()
      .filter((b) => scope.allowedBrandIds.includes(b.id));
    const properties = hospitalityRepository
      .getProperties()
      .filter((p) => scope.allowedPropertyIds.includes(p.id));
    const buildings = hospitalityRepository.getBuildings(scope.allowedPropertyIds);
    const floors = hospitalityRepository.getFloors(scope.allowedPropertyIds);
    const rooms = hospitalityRepository.getRooms(scope.allowedPropertyIds);

    return {
      groups,
      brands: scope.user.scopeLevel === 'PROPERTY' ? [] : brands,
      buildings, floors,
      rooms: rooms.map(({ id, buildingId, floorId, roomNumber, roomTypeId, occupancyStatus, housekeepingStatus, availabilityStatus }) =>
        ({ id, buildingId, floorId, roomNumber, roomTypeId, occupancyStatus, housekeepingStatus, availabilityStatus })),
      roomTypes: hospitalityRepository.getRoomTypes(scope.allowedPropertyIds),
      inventory: properties.map((property) => reconcileRoomInventory(property,
        businessDate(hospitalityRepository.getHotelGroups().find((group) => group.id === property.hotelGroupId)?.timezone))),
      properties: properties.map((p) => ({
        ...p,
        brandName: brands.find((b) => b.id === p.brandId)?.name ?? '',
        buildingCount: buildings.filter((b) => b.propertyId === p.id).length,
        floorCount: floors.filter((f) => f.propertyId === p.id).length,
        trackedRoomsCount: rooms.filter((r) => r.propertyId === p.id).length,
      })),
    };
  }

  public getReservations(scope: ResolvedScope) {
    const properties = new Map(
      hospitalityRepository.getProperties().map((p) => [p.id, p])
    );
    return hospitalityRepository
      .getReservations(scope.allowedPropertyIds)
      .map((res) => ({
        ...res,
        propertyCode: properties.get(res.propertyId)?.code ?? '',
        propertyName: properties.get(res.propertyId)?.name ?? '',
      }));
  }

  public getGovernanceData(scope: ResolvedScope) {
    return {
      roles: hasPermission(scope.user, 'admin:rbac') ? workspace().roles : [],
      auditLogs: hasPermission(scope.user, 'admin:audit') ? hospitalityRepository.getAuditLogs() : [],
    };
  }

  public updateGroup(scope: ResolvedScope, input: Record<string, unknown>) {
    if (scope.user.scopeLevel !== 'GROUP' || !hasPermission(scope.user, 'organization:write')) {
      throw new ForbiddenError('Tài khoản hiện tại không được chỉnh sửa tập đoàn.');
    }
    const group = hospitalityRepository.getHotelGroups().find((row) => row.id === scope.user.hotelGroupId);
    if (!group) return null;
    const read = (key: string) => typeof input[key] === 'string' ? input[key].trim() : '';
    const [name, legalName, headquarters] = ['name', 'legalName', 'headquarters'].map(read);
    if ([name, legalName, headquarters].some((value) => !value || value.length > 180)) return null;
    Object.assign(group, { name, legalName, headquarters });
    hospitalityRepository.appendAuditLog({
      id: randomUUID(), action: 'ORGANIZATION_GROUP_UPDATED', actorName: scope.user.fullName,
      actorRole: scope.user.roleCode, resourceType: 'HotelGroup', resourceId: group.id,
      scopeContext: 'GROUP', createdAt: new Date().toISOString(),
    });
    return group;
  }

  public globalSearch(scope: ResolvedScope, query: string) {
    const q = query.trim().toLowerCase();
    if (!q) return { properties: [], rooms: [], reservations: [] };

    const propSet = new Set(scope.allowedPropertyIds);
    const properties = hospitalityRepository
      .getProperties()
      .filter(
        (p) =>
          propSet.has(p.id) &&
          (p.name.toLowerCase().includes(q) ||
            p.city.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q))
      );

    if (!hasPermission(scope.user, 'operations:read')) return { properties, rooms: [], reservations: [] };

    const rooms = hospitalityRepository
      .getRooms(scope.allowedPropertyIds)
      .filter(
        (r) =>
          r.roomNumber.toLowerCase().includes(q) ||
          (r.guestName ?? '').toLowerCase().includes(q) ||
          r.viewType.toLowerCase().includes(q)
      )
      .slice(0, 8);

    const reservations = hospitalityRepository
      .getReservations(scope.allowedPropertyIds)
      .filter(
        (res) =>
          res.confirmationCode.toLowerCase().includes(q) ||
          res.guestName.toLowerCase().includes(q)
      )
      .slice(0, 8);

    return { properties, rooms, reservations };
  }
}

export const dashboardService = new DashboardService();

function pendingRequests(propertyIds: string[]) {
  const { attributes } = workspace();
  const guest = attributes.get(experienceNamespace) as Pick<ExperienceState, 'requests'> | undefined;
  const qr = attributes.get('qrTouchpoints') as { requests: { propertyId: string; status: string }[] } | undefined;
  return (guest?.requests ?? []).filter((request) => propertyIds.includes(request.propertyId) && !request.resolvedAt).length +
    (qr?.requests ?? []).filter((request) => propertyIds.includes(request.propertyId) && request.status !== 'DONE').length;
}
