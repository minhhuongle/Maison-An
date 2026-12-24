import { createInitialSeedDataset, IDS } from '../../src/dataAccess/seed/hospitalitySeed';
import { cabanas, emptyExperience, packages, poolTimes, teaTables, teaTimes } from '../../src/domain/entities/experience';
import { ROLE_DEFINITIONS } from '../../src/domain/services/rbacPolicy';
import type { BookingChannel, Folio, Reservation, RoleCode, UserPersona } from '../../src/domain/entities/hospitality';
import { addDays } from '../../src/intelligence/operatingSignals';
import { recalculateFolio } from '../../src/application/services/operationsService';
import { demoStaffById, legacyDemoEmail } from './demoStaff';

const saigon = IDS.PROP_SAIGON;
const hanoi = IDS.PROP_HANOI;
const phuQuoc = IDS.PROP_PHUQUOC;
const codes = ['SGN', 'HAN', 'PQC'];
const channels: BookingChannel[] = ['DIRECT_WEB', 'BOOKING_COM', 'AGODA', 'EXPEDIA', 'CORPORATE_MICE', 'GDS_TA'];
const methods = ['CARD', 'CASH', 'BANK_TRANSFER', 'QR_PAY'] as const;
const local = (day: string, time: string) => new Date(day + 'T' + time + ':00+07:00').toISOString();
const sequence = (i: number) => String(i + 1).padStart(3, '0');
const family = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Võ', 'Hoàng', 'Đặng', 'Bùi', 'Đỗ', 'Vũ'];
const given = ['Minh An', 'Phương Linh', 'Quang Hải', 'Ngọc Anh', 'Gia Bảo', 'Thảo Vy', 'Bảo Châu'];
const foreignGiven = ['Emilie', 'Hana', 'Haruto', 'Mina', 'Daniel', 'Amelia', 'Sofia', 'Wei', 'Lucas', 'Priya'];
const foreignFamily = ['Martin', 'Kim', 'Sato', 'Chen', 'Ng', 'Patel'];
const departments = ['Front Office', 'Housekeeping', 'Engineering', 'F&B', 'Kế toán', 'Nhân sự', 'Sales'];
const demoRoles: { role: RoleCode; title: string; department: string; property?: string }[] = [
  { role: 'GROUP_OWNER', title: 'Quản trị tập đoàn', department: 'Điều hành' },
  { role: 'BRAND_MANAGER', title: 'Giám đốc thương hiệu', department: 'Điều hành' },
  { role: 'PROPERTY_GM', title: 'Giám đốc cơ sở Saigon', department: 'Điều hành', property: saigon },
  { role: 'PROPERTY_GM', title: 'Giám đốc cơ sở kiêm quản lý nhân sự', department: 'Nhân sự', property: hanoi },
  { role: 'DEPARTMENT_MANAGER', title: 'Trưởng lễ tân', department: 'Front Office', property: saigon },
  { role: 'DEPARTMENT_MANAGER', title: 'Trưởng buồng phòng', department: 'Housekeeping', property: phuQuoc },
  { role: 'DEPARTMENT_MANAGER', title: 'Trưởng F&B', department: 'F&B', property: saigon },
  { role: 'FINANCE_AUDITOR', title: 'Kế toán kiểm soát', department: 'Kế toán' },
  { role: 'STAFF', title: 'Nhân viên lễ tân', department: 'Front Office', property: saigon },
];
export const demoLoginRoles = new Map(demoRoles.map((role, index) => ['demo-staff-' + sequence(index), role]));

export function fixtures(today: string) {
  const data = createInitialSeedDataset();
  for (const key of ['seasonalRules', 'groupAllotments', 'reservations', 'guestDocuments', 'stayRecords', 'folios',
    'housekeepingTasks', 'roomAssets', 'maintenanceTickets', 'roomBlocks', 'alerts', 'dailyMetrics', 'channelRevenues', 'users', 'auditLogs'] as const) data[key] = [];
  data.rooms = data.rooms.flatMap((template) => Array.from({ length: 6 }, (_, wing) => ({
    id: wing === 0 ? template.id : template.id + '-demo-' + wing,
    propertyId: template.propertyId, buildingId: template.buildingId, floorId: template.floorId, roomTypeId: template.roomTypeId,
    roomNumber: wing === 0 ? template.roomNumber : template.roomNumber + '-' + String(wing),
    occupancyStatus: 'VACANT' as const, housekeepingStatus: 'INSPECTED' as const, availabilityStatus: 'OPEN' as const,
    viewType: template.viewType, currentRate: template.currentRate, lastInspectedAt: local(addDays(today, -1), '14:00'),
  })));
  const [group] = data.hotelGroups;
  for (const property of data.properties) property.totalRooms = data.rooms.filter((room) => room.propertyId === property.id).length;
  const people = Array.from({ length: 60 }, (_, i) => {
    const id = 'demo-staff-' + sequence(i);
    const official = demoLoginRoles.get(id);
    const role = official?.role ?? 'STAFF';
    const property = official ? data.properties.find((row) => row.id === official.property)
      : data.properties[(i - demoRoles.length) % data.properties.length];
    const scope = ROLE_DEFINITIONS[role].defaultScope;
    const synchronized = demoStaffById.get(id);
    const persona: UserPersona = {
      id, email: synchronized?.email ?? legacyDemoEmail(id),
      fullName: synchronized?.fullName ?? (family[i % family.length] + ' ' + given[Math.floor(i / family.length)] + ' · A' + sequence(i)),
      title: synchronized?.title ?? official?.title ?? 'Nhân viên khách sạn', department: official?.department ?? departments[i % departments.length],
      hotelGroupId: group.id, brandId: property?.brandId ?? (scope === 'BRAND' ? IDS.BRAND_GRAND : undefined), propertyId: property?.id,
      scopeLevel: scope, roleCode: role, permissions: ROLE_DEFINITIONS[role].permissions,
    };
    return { persona, login: Boolean(official || synchronized), active: i < 58 };
  });

  const experience = emptyExperience();
  const preferences = new Map<string, { preferences: { room: string; dietary: string; notes: string } }>();
  experience.identities = Array.from({ length: 200 }, (_, i) => {
    const id = 'audit-guest-' + sequence(i);
    const email = id + '@example.com';
    const name = i < 140 ? family[i % family.length] + ' ' + given[Math.floor(i / family.length) % given.length]
      : foreignGiven[(i - 140) % 10] + ' ' + foreignFamily[Math.floor((i - 140) / 10)];
    preferences.set(id, { preferences: { room: i % 3 ? 'Tầng cao' : 'Gối chống dị ứng', dietary: i % 9 === 0 ? 'Ăn chay' : '',
      notes: i % 19 === 0 ? 'Kỷ niệm ngày cưới (demo)' : '' } });
    return { id, name: name + ' · G' + sequence(i), propertyId: i < 5 ? saigon : data.properties[i % 3].id,
      email, phone: (i < 100 ? '120255501' : '141555501') + String(i % 100).padStart(2, '0'),
      language: (i < 140 ? 'vi' : 'en') as 'vi' | 'en', sample: true, portalVerified: i < 5 };
  });

  const occupied = new Map<string, { start: string; end: string }[]>();
  const stayByGuestDay = new Map<string, Folio>();
  const actor = people[2].persona;
  for (let i = 0; i < 420; i++) {
    const property = data.properties[i < 4 ? 0 : i % 3];
    const status: Reservation['status'] = i === 1 || (i >= 270 && i < 283) ? 'CHECKED_IN'
      : i === 0 || i >= 283 ? 'CONFIRMED' : i === 2 || i === 3 || i % 8 < 6 ? 'CHECKED_OUT' : i % 8 === 6 ? 'CANCELLED' : 'NO_SHOW';
    const offset = i <= 1 || (i >= 270 && i < 294) ? 0 : i < 270 ? -(4 + ((i * 29) % 350)) : 1 + ((i * 17) % 88);
    const checkInDate = addDays(today, i === 3 ? -23 : offset);
    const nights = i === 3 ? 17 : i < 2 ? 2 : 1 + (i % 3);
    const checkOutDate = addDays(checkInDate, nights);
    const reserved = status !== 'CANCELLED' && status !== 'NO_SHOW';
    const candidates = data.rooms.filter((room) => room.propertyId === property.id && !room.roomNumber.includes('-5'));
    const room = candidates.map((_, index) => candidates[(i + index) % candidates.length]).find((candidate) =>
      !reserved || (occupied.get(candidate.id) ?? []).every(({ start, end }) => checkInDate >= end || checkOutDate <= start));
    if (!room) throw new Error('Không tìm được phòng phù hợp cho dữ liệu demo.');
    if (reserved) occupied.set(room.id, [...occupied.get(room.id) ?? [], { start: checkInDate, end: checkOutDate }]);
    const type = data.roomTypes.find((row) => row.id === room.roomTypeId)!;
    const plan = data.ratePlans.find((row) => row.roomTypeId === type.id && row.isActive);
    const person = experience.identities[i < 4 ? i + 1 : 5 + ((i * 31) % 195)];
    const nightly = plan?.weekdayRate ?? type.baseRate;
    const id = 'audit-reservation-' + sequence(i);
    const createdAt = local(addDays(today, Math.min(-1, offset - 2, i === 3 ? -24 : -1)), '10:20');
    const arrived = status === 'CHECKED_IN' || status === 'CHECKED_OUT';
    const checkedInAt = local(checkInDate, status === 'CHECKED_IN' ? '00:00' : '14:00');
    const checkedOutAt = status === 'CHECKED_OUT' ? local(checkOutDate, '10:30') : undefined;
    const reservation: Reservation = {
      id, propertyId: property.id, guestId: person.id, confirmationCode: 'AUR-AUD-' + sequence(i), reservationType: 'INDIVIDUAL',
      guestName: person.name, guestPhone: person.phone, guestEmail: person.email, preferredPaymentMethod: methods[i % methods.length],
      loyaltyTier: i === 3 ? 'BLACK_DIAMOND' : 'CLASSIC', vipLevel: i === 3 ? 3 : 0, bookingChannel: channels[i % channels.length],
      status, checkInDate, checkOutDate, nights, adults: 1 + i % 2, children: i % 5 === 0 ? 1 : 0,
      totalAmount: nights * nightly, paidAmount: 0, cancellationPolicy: plan?.cancellationPolicy ?? 'Chính sách linh hoạt demo',
      ...(status === 'CANCELLED' ? { cancelledAt: local(addDays(checkInDate, -1), '10:20'), cancellationReason: 'Khách đổi kế hoạch (demo)' } : {}),
      specialRequests: preferences.get(person.id)?.preferences.notes || undefined, createdAt,
      rooms: [{ id: id + '-room', reservationId: id, roomId: reserved ? room.id : undefined, roomNumber: reserved ? room.roomNumber : undefined,
        roomTypeId: type.id, roomTypeName: type.name, ratePlanCode: plan?.code ?? 'BAR', ratePlanName: plan?.name ?? 'Giá linh hoạt',
        nightlyRateSnapshot: nightly, rateSnapshotAt: createdAt,
        status: arrived ? status : reserved ? 'RESERVED' : 'CANCELLED' }],
    };
    data.reservations.push(reservation);
    const fullRefund = status === 'CANCELLED' && i % 16 === 6;
    if (!arrived && !fullRefund) continue;
    const folioId = 'audit-folio-' + sequence(i);
    const stayId = arrived ? 'audit-stay-' + sequence(i) : undefined;
    const postedAt = arrived ? checkedInAt : createdAt;
    const folio: Folio = {
      id: folioId, propertyId: property.id, reservationId: id, stayId, guestId: person.id, guestName: person.name,
      folioNumber: 'AUR-' + codes[data.properties.indexOf(property)] + '-DEMO-' + sequence(i),
      status: fullRefund ? 'VOID' : checkedOutAt ? 'SETTLED' : 'OPEN', totalCharges: 0, totalPayments: 0, totalRefunds: 0, balance: 0,
      currency: 'VND', createdAt: postedAt,
      items: [{ id: folioId + '-room', folioId, category: 'ROOM_CHARGE', description: 'Tiền phòng · ' + type.name,
        quantity: nights, unitPrice: nightly, amount: nightly * nights, postedAt }],
      payments: [], refunds: [],
    };
    if (fullRefund) {
      folio.items.push({ id: folioId + '-adjustment', folioId, category: 'ROOM_CHARGE', description: 'Đảo phí do khách hủy',
        quantity: 1, unitPrice: -reservation.totalAmount, amount: -reservation.totalAmount, postedAt: reservation.cancelledAt! });
    }
    if (checkedOutAt || fullRefund || i % 2) {
      const received = checkedOutAt || fullRefund ? reservation.totalAmount : nightly;
      folio.payments.push({ id: folioId + '-pay', propertyId: property.id, folioId, amount: received,
        method: reservation.preferredPaymentMethod!, referenceNo: 'TXN-DEMO-' + sequence(i), receivedBy: actor.fullName,
        billingMode: received === reservation.totalAmount ? 'FULL' : 'PARTIAL', createdAt: checkedOutAt ?? postedAt });
    }
    if (fullRefund) folio.refunds.push({ id: folioId + '-refund', folioId, propertyId: property.id, paymentId: folio.payments[0].id,
      amount: reservation.totalAmount, method: reservation.preferredPaymentMethod!, approvedBy: people[7].persona.fullName,
      reason: 'Hoàn cọc do khách hủy (demo)', createdAt: reservation.cancelledAt! });
    recalculateFolio(folio);
    reservation.paidAmount = folio.totalPayments - folio.totalRefunds;
    data.folios.push(folio);
    if (!stayId || !arrived) continue;
    data.stayRecords.push({ id: stayId, propertyId: property.id, reservationId: id, reservationRoomId: id + '-room', roomId: room.id,
      roomNumber: room.roomNumber, guestId: person.id, guestName: person.name, vipLevel: reservation.vipLevel, status,
      keyCardCode: 'DEMO-KEY-' + sequence(i), checkOutDate, checkedInAt, checkedInBy: actor.fullName,
      checkedOutAt, checkedOutBy: checkedOutAt ? actor.fullName : undefined, folioId });
    for (let n = 0; n < nights; n++) stayByGuestDay.set([property.id, person.id, addDays(checkInDate, n)].join('/'), folio);
    if (status === 'CHECKED_IN') Object.assign(room, { occupancyStatus: 'OCCUPIED', housekeepingStatus: 'CLEAN',
      guestName: person.name, vipTier: reservation.vipLevel, checkOutDate });
  }

  for (let i = 0; i < 240; i++) {
    const property = data.properties[i % 3];
    const product = packages[i % packages.length];
    const day = addDays(today, Math.floor(i / 3) - 59);
    const past = day < today;
    const linked = past && i % 4 === 0 ? [...stayByGuestDay.entries()].find(([key, folio]) =>
      key.startsWith(property.id + '/') && key.endsWith('/' + day) && folio.status === 'SETTLED')?.[1] : undefined;
    const guestId = linked?.guestId ?? experience.identities[5 + ((i * 13) % 195)].id;
    const time = product.type === 'TEA' ? teaTimes[i % teaTimes.length] : poolTimes[i % poolTimes.length];
    const id = 'audit-service-' + sequence(i);
    const start = local(day, time);
    const close = Date.parse(local(day, product.type === 'TEA' ? '17:30' : '20:00'));
    const end = new Date(product.id === 'DAY_PASS' ? close : Math.min(close, Date.parse(start) +
      (product.type === 'TEA' ? 60 : 120) * 60_000)).toISOString();
    const peopleCount = 1 + (i % 2);
    const amount = product.price * (product.id === 'CABANA' ? 1 : peopleCount);
    const cancelled = i % 17 === 0;
    const completedAt = past && !cancelled ? end : undefined;
    const folio = cancelled ? undefined : linked;
    const directFolioId = !cancelled && !folio ? 'experience-' + id : undefined;
    const booking = { id, propertyId: property.id, guestId, people: peopleCount, product: product.id, service: product.type,
      day, start, end, resourceId: product.type === 'TEA' ? teaTables[i % teaTables.length].id
        : product.id === 'CABANA' ? cabanas[i % cabanas.length].id : undefined,
      allergies: product.type === 'TEA' && i % 7 === 0 ? 'Dị ứng hạt · có khách ăn chay (demo)' : undefined,
      amount, currency: 'VND', status: cancelled ? 'CANCELLED' as const : past ? 'COMPLETED' as const : 'CONFIRMED' as const,
      settlement: folio ? 'ROOM' as const : 'DIRECT' as const, folioId: folio?.id ?? directFolioId, completedAt, sample: true,
      createdAt: local(addDays(day, -25), '09:00') };
    experience.bookings.push(booking);
    if (folio) {
      folio.items.push({ id: id + '-item', folioId: folio.id, category: 'FNB', description: product.name,
        quantity: 1, unitPrice: amount, amount, postedAt: completedAt! });
      folio.payments[0].amount += amount;
      recalculateFolio(folio);
      const reservation = data.reservations.find((row) => row.id === folio.reservationId)!;
      reservation.paidAmount = folio.totalPayments - folio.totalRefunds;
    } else if (directFolioId) {
      const identity = experience.identities.find((row) => row.id === guestId)!;
      const ledger: Folio = {
        id: directFolioId, propertyId: property.id, reservationId: directFolioId, guestId, guestName: identity.name,
        folioNumber: 'EXP-DEMO-' + sequence(i), status: completedAt ? 'SETTLED' : 'OPEN', currency: 'VND', createdAt: booking.createdAt,
        totalCharges: 0, totalPayments: 0, totalRefunds: 0, balance: 0, refunds: [],
        items: [{ id: id + '-item', folioId: directFolioId, category: 'FNB', description: product.name, quantity: 1,
          unitPrice: amount, amount, postedAt: completedAt ?? booking.createdAt }],
        payments: completedAt ? [{ id: id + '-pay', propertyId: property.id, folioId: directFolioId, amount,
          method: methods[i % methods.length], referenceNo: 'TXN-EXP-DEMO-' + sequence(i), receivedBy: actor.fullName,
          billingMode: 'FULL', createdAt: completedAt }] : [],
      };
      recalculateFolio(ledger);
      data.folios.push(ledger);
    }
  }

  for (const property of data.properties) {
    const roomPool = data.rooms.filter((room) => room.propertyId === property.id && room.roomNumber.endsWith('-5'));
    const housekeeper = people.find(({ persona, active }) => active && persona.propertyId === property.id && persona.department === 'Housekeeping')?.persona;
    for (const [i, room] of roomPool.entries()) {
      const status = (['PENDING', 'IN_PROGRESS', 'COMPLETED', 'INSPECTED'] as const)[i % 4];
      const at = local(addDays(today, -1 - i % 12), '08:30');
      room.housekeepingStatus = status === 'PENDING' ? 'DIRTY' : status === 'IN_PROGRESS' ? 'IN_PROGRESS' : status === 'COMPLETED' ? 'CLEAN' : 'INSPECTED';
      data.housekeepingTasks.push({ id: 'audit-hk-' + room.id, propertyId: property.id, roomId: room.id, roomNumber: room.roomNumber,
        taskType: 'TURNOVER', priority: i % 4 ? 'NORMAL' : 'HIGH', status, shift: 'MORNING', assignedTo: housekeeper?.fullName,
        assigneeId: housekeeper?.id, scheduledAt: at, completedAt: status === 'COMPLETED' || status === 'INSPECTED' ? at : undefined,
        inspectedAt: status === 'INSPECTED' ? at : undefined, inspectedBy: status === 'INSPECTED' ? actor.fullName : undefined });
    }
    const room = roomPool[0];
    room.occupancyStatus = 'OUT_OF_ORDER';
    room.availabilityStatus = 'BLOCKED';
    data.roomBlocks.push({ id: 'audit-block-' + room.id, roomId: room.id, roomNumber: room.roomNumber, propertyId: property.id,
      blockReason: 'MAINTENANCE', startDate: today, endDate: addDays(today, 8), status: 'ACTIVE', createdAt: local(addDays(today, -1), '11:00'), createdBy: actor.fullName });
    data.maintenanceTickets.push({ id: 'audit-ticket-' + room.id, propertyId: property.id, roomId: room.id, roomNumber: room.roomNumber,
      category: 'HVAC', maintenanceType: 'CORRECTIVE', title: 'Kiểm tra điều hòa phòng ' + room.roomNumber, status: 'ASSIGNED',
      severity: 'HIGH', reportedAt: local(addDays(today, -1), '10:00'), requiresRoomBlock: true });
    experience.poolCapacity.set(property.id, 35);
    const snapshots = Array.from({ length: 181 }, (_, i) => addDays(today, -i));
    for (const day of snapshots) {
      const rows = data.reservations.filter((row) => row.propertyId === property.id && (row.status === 'CHECKED_IN' || row.status === 'CHECKED_OUT') &&
        row.checkInDate <= day && day < row.checkOutDate);
      const roomRevenue = rows.reduce((sum, row) => sum + row.rooms[0].nightlyRateSnapshot, 0);
      const fnbRevenue = experience.bookings.filter((row) => row.propertyId === property.id && row.day === day && row.completedAt &&
        row.folioId).reduce((sum, row) => sum + row.amount, 0);
      data.dailyMetrics.push({ propertyId: property.id, businessDate: day,
        roomsAvailable: property.totalRooms - Number(day === today), roomsSold: rows.length, roomRevenue, fnbRevenue, ancillaryRevenue: 0,
        directSharePct: rows.length ? Math.round(100 * rows.filter((row) => row.bookingChannel === 'DIRECT_WEB').length / rows.length) : 0 });
    }
    for (const channel of channels) {
      const rows = data.reservations.filter((row) => row.propertyId === property.id && row.bookingChannel === channel && row.status === 'CHECKED_OUT');
      data.channelRevenues.push({ propertyId: property.id, channel, channelLabel: channel.replaceAll('_', ' '), bookings: rows.length,
        roomNights: rows.reduce((sum, row) => sum + row.nights, 0), revenue: rows.reduce((sum, row) => sum + row.totalAmount, 0), commissionPct: channel === 'DIRECT_WEB' ? 0 : 15 });
    }
  }

  const periods = [1, 2, 3].reverse().map((offset) => {
    const [year, month] = today.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1 - offset, 1)).toISOString().slice(0, 7);
  });
  const workforce = {
    shifts: [] as { id: string; propertyId: string; userId: string; start: string; end: string; floorId?: string }[],
    policies: new Map<string, { monthlyBase: number; standardMinutes: number; shiftMinutes: number; overtimePct: number; nightPct: number;
      roomBonus: number; upsellPct: number; insurance: number; tax: number }>(),
    drafts: [],
    upsell: new Map<string, { userId: string; propertyId: string }>(),
  };
  for (const [i, { persona, active }] of people.entries()) {
    const { propertyId, id } = persona;
    if (!active || !propertyId) continue;
    workforce.policies.set(propertyId + '/' + id, { monthlyBase: 9000000 + i % 10 * 1000000, standardMinutes: 10560, shiftMinutes: 480,
      overtimePct: 150, nightPct: 30, roomBonus: 15000, upsellPct: 3, insurance: 400000, tax: i % 4 * 60000 });
    for (const period of periods) {
      for (let d = 1; d <= 26; d++) {
        if ((d + i) % 7 > 4) continue;
        const day = period + '-' + String(d).padStart(2, '0');
        const night = (d + i) % 11 === 0;
        workforce.shifts.push({ id: id + '-' + day, propertyId, userId: id,
          start: local(day, night ? '22:00' : '08:00'), end: night ? local(addDays(day, 1), '06:00') : local(day, d % 7 === 0 ? '17:30' : '16:00'),
          floorId: data.floors.find((row) => row.propertyId === propertyId)?.id });
      }
    }
  }
  return { data, experience, people, preferences, workforce, periods, loginGuestIndexes: [0, 1, 2, 3, 4] };
}
