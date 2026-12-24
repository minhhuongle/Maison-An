import { randomUUID } from 'node:crypto';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { workspace } from '../../dataAccess/prisma/workspaceStore';
import { cabanas, ExperienceBooking, GuestIdentity, packages, poolTimes, teaAreas, teaTables, teaTimes } from '../../domain/entities/experience';
import { Folio, Property } from '../../domain/entities/hospitality';
import { ResolvedScope } from '../../domain/services/rbacPolicy';
import { addDays, businessDate } from '../../domain/services/businessDate';
import { customerLedger } from '../../domain/services/customerLedger';
import { BusinessInput, choice, field, integer, optionalField } from './businessValidation';
import { issuanceFor } from './billingState';
import { experienceState } from './experienceState';
import { activeLoungeHolds, dayPassPolicy, overlaps } from './experienceOpsState';
import { assertPropertyInScope, assertWritePermission, NotFoundError, operationsService, recalculateFolio, ValidationError } from './operationsService';

const moneyMethods = ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAY'] as const;
export function operationalProperty(id: string) {
  const property = repo.getProperties().find((item) => item.id === id && item.status === 'OPERATIONAL');
  if (!property) throw new NotFoundError('Không tìm thấy cơ sở đang hoạt động.');
  if (property.currency !== 'VND') throw new ValidationError('Dịch vụ trải nghiệm tại cơ sở này chưa có bảng giá theo đơn vị tiền tệ.');
  return property;
}
export const todayAt = (property: Property) => businessDate(repo.getHotelGroups().find((group) => group.id === property.hotelGroupId)?.timezone);
const capacity = (propertyId: string) => experienceState().poolCapacity.get(propertyId) ?? 40;
const timestamp = (day: string, time: string) => Date.parse(day + 'T' + time + ':00+07:00');
const intersects = (row: ExperienceBooking, start: string, end: string) => row.start < end && start < row.end;
const poolOccupancy = (rows: ExperienceBooking[], start: string, end: string) => {
  const times = [start, ...rows.filter((row) => start < row.start && row.start < end).map((row) => row.start)];
  return Math.max(0, ...times.map((at) => rows.filter((row) => row.start <= at && at < row.end).reduce((sum, row) => sum + row.people, 0)));
};
const holdsSpace = (row: ExperienceBooking) => row.status === 'CONFIRMED' || row.status === 'ARRIVED';
export const groupProperties = (property: Property) => repo.getProperties().filter((row) => row.hotelGroupId === property.hotelGroupId).map((row) => row.id);
export function contactValue(value: string) {
  if (value.includes('@')) return value.trim().toLowerCase();
  const digits = value.replace(/\D/g, '');
  return digits.startsWith('0') && digits.length === 10 ? '84' + digits.slice(1) : digits.startsWith('0084') ? digits.slice(2) : digits;
}
export function guestContacts(property: Property) {
  const state = experienceState();
  const ids = groupProperties(property);
  const profiles = customerLedger(workspace().dataset, state, ids);
  return profiles.map(({ guestId, name, email, phone, nights, totalSpent }) => ({
    id: guestId, name, email, phone, nights, totalSpent, propertyId: property.id,
    language: state.identities.find((row) => row.id === guestId && ids.includes(row.propertyId))?.language,
  }));
}

function selectDay(property: Property, value: string) {
  const day = todayAt(property);
  if (!/^\d{4}-\d\d-\d\d$/.test(value) || !Number.isFinite(Date.parse(value)) ||
    addDays(value, 0) !== value || value < day || value > addDays(day, 90)) {
    throw new ValidationError('Chọn ngày phục vụ trong 90 ngày tới.');
  }
  return value;
}

function activeFolio(propertyId: string, guestId: string, folioId?: string) {
  const active = new Set(repo.getStayRecords([propertyId]).filter((row) => row.status === 'CHECKED_IN' && row.guestId === guestId).map((row) => row.id));
  return repo.getFolios([propertyId]).find((folio) => (!folioId || folio.id === folioId) && folio.guestId === guestId &&
    folio.status === 'OPEN' && folio.stayId && active.has(folio.stayId));
}

class ExperienceService {
  public availability(property: Property, inputDay: string) {
    const day = selectDay(property, inputDay);
    const now = new Date().toISOString();
    const rows = experienceState().bookings.filter((row) => row.propertyId === property.id && row.day === day && holdsSpace(row));
    const pool = rows.filter((row) => row.service === 'POOL');
    const holds = activeLoungeHolds(property.id, day);
    return { propertyId: property.id, day, packages, dayPassPolicy: dayPassPolicy(property, day), loungeHours: '14:00–17:30', capacity: capacity(property.id),
      present: day === todayAt(property) ? pool.filter((row) => row.status === 'ARRIVED').reduce((sum, row) => sum + row.people, 0) : 0,
      tea: teaTimes.map((time) => {
        const { start, end } = this.interval(day, time, 'TEA');
        return { time, past: start < now, tables: teaTables.map((table) => ({ ...table,
          available: !rows.some((row) => row.resourceId === table.id && intersects(row, start, end)) &&
            !holds.some((row) => row.tableId === table.id && overlaps(row.start, row.end, start, end)) })) };
      }),
      pool: poolTimes.map((time) => {
        const { start, end } = this.interval(day, time, 'POOL');
        const endOfDay = this.interval(day, time, 'POOL', true).end;
        return { time, past: start < now, remaining: Math.max(0, capacity(property.id) - poolOccupancy(pool, start, endOfDay)),
          cabanaRemaining: Math.max(0, capacity(property.id) - poolOccupancy(pool, start, end)),
          cabanas: cabanas.filter((resource) => !pool.some((row) => row.resourceId === resource.id && intersects(row, start, end))) };
      }),
    };
  }

  public workspace(scope: ResolvedScope) {
    const ids = scope.allowedPropertyIds;
    const properties = repo.getProperties().filter((row) => ids.includes(row.id) && row.status === 'OPERATIONAL' && row.currency === 'VND');
    const state = experienceState();
    const folios = new Map(repo.getFolios(ids).map((row) => [row.id, row]));
    const reservations = new Map(repo.getReservations(ids).map((row) => [row.id, row]));
    return {
      canManageCapacity: ['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode),
      properties: properties.map((property) => ({ id: property.id, name: property.name, today: todayAt(property), capacity: capacity(property.id) })),
      packages, teaAreas, teaTables, cabanas,
      bookings: state.bookings.filter((row) => ids.includes(row.propertyId)).map((row) => {
        const guest = state.identities.find((guest) => guest.id === row.guestId);
        const folio = row.folioId ? folios.get(row.folioId) : undefined;
        return { ...row, guestName: guest?.name ?? folio?.guestName ?? repo.getReservations([row.propertyId]).find((item) => item.guestId === row.guestId)?.guestName,
          paid: folio ? folio.totalPayments - folio.totalRefunds >= row.amount : row.amount === 0 };
      }),
      folios: repo.getStayRecords(ids).filter((row) => row.status === 'CHECKED_IN' && folios.get(row.folioId)?.status === 'OPEN')
        .map((row) => ({ id: row.folioId, propertyId: row.propertyId, name: row.guestName, room: row.roomNumber,
          email: reservations.get(row.reservationId)?.guestEmail })),
    };
  }

  public scopedAvailability(scope: ResolvedScope, input: BusinessInput) {
    const id = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, id);
    return this.availability(operationalProperty(id), field(input, 'day', 10));
  }

  public create(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền đặt dịch vụ trải nghiệm.');
    const id = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, id);
    const property = operationalProperty(id);
    const folioId = optionalField(input, 'folioId', 100);
    const folio = folioId ? repo.findFolioById(folioId) : undefined;
    if (folioId && (!folio || !activeFolio(id, folio.guestId, folioId))) throw new ValidationError('Chọn hồ sơ thanh toán đang mở tại cơ sở.');
    let identity: GuestIdentity;
    if (folio) identity = { id: folio.guestId, propertyId: id, name: folio.guestName };
    else {
      const name = field(input, 'name', 120);
      const contact = field(input, 'contact', 150);
      const normalized = contactValue(contact);
      const email = contact.includes('@') ? normalized : undefined;
      const phone = email ? undefined : normalized;
      if (email ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) : !/^\d{8,15}$/.test(phone ?? '')) {
        throw new ValidationError('Nhập email hoặc số điện thoại hợp lệ.');
      }
      const matches = guestContacts(property).filter((row) => row.name.toLocaleLowerCase('vi-VN') === name.toLocaleLowerCase('vi-VN') &&
        (email ? row.email && contactValue(row.email) === email : row.phone && contactValue(row.phone) === phone));
      identity = { id: matches.length === 1 ? matches[0].id : randomUUID(), propertyId: id, name, email, phone };
    }
    return this.book(property, identity, input, folio, scope);
  }

  public bookHeld(scope: ResolvedScope, property: Property, guest: GuestIdentity, input: BusinessInput, holdId: string) {
    assertWritePermission(scope, 'Không có quyền đặt dịch vụ trải nghiệm.');
    assertPropertyInScope(scope, property.id);
    return this.book(property, guest, input, undefined, scope, holdId);
  }

  public book(property: Property, guest: GuestIdentity, input: BusinessInput, folio?: Folio, scope?: ResolvedScope, holdId?: string) {
    const product = packages.find((item) => item.id === input.product);
    if (!product) throw new ValidationError('Gói trải nghiệm không hợp lệ.');
    const people = integer(input, 'people', 1, product.id === 'CABANA' ? 4 : 8);
    const day = selectDay(property, field(input, 'day', 10));
    if (folio?.stayId && (repo.findStayById(folio.stayId)?.checkOutDate ?? '') < day) {
      throw new ValidationError('Ngày trải nghiệm nằm ngoài kỳ lưu trú của hồ sơ thanh toán.');
    }
    const time = choice(input, 'time', product.type === 'TEA' ? teaTimes : poolTimes);
    const { start, end } = this.interval(day, time, product.type, product.id === 'DAY_PASS');
    if (Date.parse(start) < Date.now()) throw new ValidationError('Khung giờ đã qua.');
    const state = experienceState();
    const active = state.bookings.filter((row) => row.propertyId === property.id && row.day === day && holdsSpace(row));
    let resourceId: string | undefined;
    const chosen = optionalField(input, 'resourceId', 100);
    if (product.type === 'TEA') {
      const area = choice(input, 'area', teaAreas);
      const holds = activeLoungeHolds(property.id, day).filter((row) => row.id !== holdId);
      resourceId = teaTables.filter((row) => row.area === area && row.capacity >= people && (!chosen || chosen === row.id))
        .sort((left, right) => left.capacity - right.capacity).find((row) =>
          !active.some((booking) => booking.resourceId === row.id && intersects(booking, start, end)) &&
          !holds.some((hold) => hold.tableId === row.id && overlaps(hold.start, hold.end, start, end)))?.id;
      if (!resourceId) throw new ValidationError('Khu vực đã hết bàn phù hợp trong khung giờ này.');
    } else {
      const occupied = active.filter((row) => row.service === 'POOL');
      if (poolOccupancy(occupied, start, end) + people > capacity(property.id)) throw new ValidationError('Hồ bơi đã đủ sức chứa trong khung giờ này.');
      if (product.id === 'CABANA') {
        resourceId = cabanas.find((row) => (!chosen || chosen === row.id) &&
          !occupied.some((booking) => booking.resourceId === row.id && intersects(booking, start, end)))?.id;
        if (!resourceId) throw new ValidationError('Không còn chòi nghỉ trong khung giờ này.');
      }
    }
    const royal = product.id === 'DAY_PASS'
      ? state.bookings.find((row) => row.guestId === guest.id && row.propertyId === property.id && row.day === day &&
        row.product === 'ROYAL' && row.status !== 'CANCELLED' &&
        row.people >= people + state.bookings.filter((pool) => pool.entitlementId === row.id && pool.status !== 'CANCELLED')
          .reduce((total, pool) => total + pool.people, 0))
      : undefined;
    const inStay = product.id === 'DAY_PASS' && repo.getStayRecords([property.id]).some((row) => row.status === 'CHECKED_IN' &&
      row.guestId === guest.id && row.checkOutDate >= day);
    const included = product.id === 'DAY_PASS' ? inStay ? 'STAY' : royal ? 'ROYAL' : undefined : undefined;
    if (product.id === 'DAY_PASS' && !included && dayPassPolicy(property, day).blocked) {
      throw new ValidationError('Công suất phòng vượt 80%. Hồ bơi đang ưu tiên khách lưu trú và tạm ngừng bán vé ngày.');
    }
    const price = included ? 0 : product.price * (product.id === 'CABANA' ? 1 : people);
    const offerCode = optionalField(input, 'offerCode', 40).toUpperCase();
    const offer = offerCode ? (state.offers ?? []).find((row) => row.code === offerCode && row.guestId === guest.id &&
      row.groupId === property.hotelGroupId && !row.used && row.expires >= Date.parse(start)) : undefined;
    if (offerCode && (!offer || !price)) throw new ValidationError('Ưu đãi quay lại không áp dụng cho lượt đặt này.');
    const amount = offer ? Math.round(price * 0.9) : price;
    const booking: ExperienceBooking = {
      id: randomUUID(), propertyId: property.id, guestId: guest.id, product: product.id, people, day, start, end,
      resourceId, allergies: optionalField(input, 'allergies', 500), amount, currency: property.currency,
      status: 'CONFIRMED', service: product.type, settlement: !amount ? 'FREE' : folio ? 'ROOM' : 'DIRECT',
      offerCode: offer?.code, included, entitlementId: included === 'ROYAL' ? royal?.id : undefined, createdAt: new Date().toISOString(),
    };
    if (!state.identities.some((row) => row.id === guest.id && row.propertyId === property.id)) state.identities.push({ ...guest, propertyId: property.id });
    if (amount && folio && scope) {
      const saved = operationsService.postFolioCharge(scope, folio.id, { category: 'FNB', description: product.name,
        quantity: 1, unitPrice: amount });
      booking.folioId = saved.id;
    } else if (amount) {
      const id = 'experience-' + booking.id;
      const ledger: Folio = {
        id, propertyId: property.id, reservationId: id, guestId: guest.id, guestName: guest.name,
        folioNumber: 'EXP-' + booking.id.slice(0, 12).toUpperCase(), status: 'OPEN', currency: property.currency, createdAt: booking.createdAt,
        totalCharges: 0, totalPayments: 0, totalRefunds: 0, balance: 0, payments: [], refunds: [],
        items: [{ id: randomUUID(), folioId: id, category: 'FNB', description: product.name, quantity: 1, unitPrice: amount, amount, postedAt: booking.createdAt }],
      };
      recalculateFolio(ledger);
      repo.addFolio(ledger);
      booking.folioId = id;
    }
    if (offer) offer.used = true;
    state.bookings.unshift(booking);
    return booking;
  }

  public update(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền cập nhật trải nghiệm.');
    const booking = experienceState().bookings.find((row) => row.id === field(input, 'id', 100));
    if (!booking) throw new NotFoundError('Không tìm thấy lượt đặt.');
    assertPropertyInScope(scope, booking.propertyId);
    const action = choice(input, 'action', ['PAY', 'ARRIVE', 'COMPLETE', 'CANCEL'] as const);
    if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') throw new ValidationError('Lượt đặt đã đóng.');
    const folio = booking.folioId ? repo.findFolioById(booking.folioId) : undefined;
    if (action === 'PAY') {
      if (!folio || booking.settlement !== 'DIRECT' || folio.balance <= 0) throw new ValidationError('Lượt đặt không còn số tiền thu trực tiếp.');
      operationsService.postFolioPayment(scope, folio.id, { amount: folio.balance, method: choice(input, 'method', moneyMethods), referenceNo: optionalField(input, 'reference', 64) });
      folio.status = 'SETTLED';
    } else if (action === 'CANCEL') {
      if (folio && issuanceFor(folio.id)) throw new ValidationError('Hóa đơn đã khóa. Vui lòng xử lý điều chỉnh với bộ phận tài chính.');
      if (booking.settlement === 'ROOM' || (folio && folio.totalPayments > folio.totalRefunds) ||
        experienceState().bookings.some((row) => row.entitlementId === booking.id && row.status !== 'CANCELLED')) {
        throw new ValidationError('Xử lý khoản phí hoặc lượt hồ bơi liên kết trước khi hủy.');
      }
      if (folio) folio.status = 'VOID';
      booking.status = 'CANCELLED';
      const offer = (experienceState().offers ?? []).find((row) => row.code === booking.offerCode);
      if (offer) offer.used = false;
    } else {
      const tea = booking.entitlementId && experienceState().bookings.find((row) => row.id === booking.entitlementId);
      if (tea && tea.settlement === 'DIRECT' && !this.paid(tea)) throw new ValidationError('Cần thu tiền gói trà Hoàng Gia liên kết trước khi nhận khách tại hồ bơi.');
      if (booking.settlement === 'DIRECT' && !this.paid(booking)) throw new ValidationError('Cần ghi nhận thanh toán trước khi phục vụ.');
      if (Date.now() < Date.parse(booking.start) - 15 * 60000) throw new ValidationError('Lượt đặt chưa tới giờ phục vụ.');
      if (action === 'ARRIVE' && Date.now() >= Date.parse(booking.end)) throw new ValidationError('Khung giờ phục vụ đã kết thúc.');
      if (action === 'ARRIVE' && booking.service === 'POOL') {
        const present = experienceState().bookings.filter((row) => row.id !== booking.id && row.propertyId === booking.propertyId &&
          row.day === booking.day && row.service === 'POOL' && row.status === 'ARRIVED').reduce((sum, row) => sum + row.people, 0);
        if (present + booking.people > capacity(booking.propertyId)) throw new ValidationError('Hồ bơi hiện đã đủ sức chứa. Hãy kiểm tra khách đã rời hồ bơi.');
      }
      if (action === 'COMPLETE' && booking.status !== 'ARRIVED') throw new ValidationError('Xác nhận khách đã đến trước.');
      booking.status = action === 'ARRIVE' ? 'ARRIVED' : 'COMPLETED';
      if (action === 'COMPLETE') booking.completedAt = new Date().toISOString();
    }
    return booking;
  }

  public setCapacity(scope: ResolvedScope, input: BusinessInput) {
    if (!['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode)) throw new ValidationError('Cần quyền quản lý cơ sở.');
    const propertyId = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, propertyId);
    const value = integer(input, 'capacity', 1, 1000);
    const future = experienceState().bookings.filter((row) => row.propertyId === propertyId && row.service === 'POOL' &&
      holdsSpace(row) && row.end > new Date().toISOString());
    if (future.some((row) => poolOccupancy(future, row.start, row.end) > value)) throw new ValidationError('Sức chứa mới thấp hơn số khách đã đặt.');
    experienceState().poolCapacity.set(propertyId, value);
    return { capacity: value };
  }

  public paid(booking: ExperienceBooking) {
    if (!booking.amount) return true;
    const folio = booking.folioId && repo.findFolioById(booking.folioId);
    return Boolean(folio && folio.status !== 'VOID' && folio.totalPayments - folio.totalRefunds >= booking.amount);
  }

  private interval(day: string, time: string, type: 'TEA' | 'POOL', allDay = false) {
    const start = timestamp(day, time);
    const close = timestamp(day, type === 'TEA' ? '17:30' : '20:00');
    return { start: new Date(start).toISOString(), end: new Date(allDay ? close : Math.min(close, start + (type === 'TEA' ? 60 : 120) * 60000)).toISOString() };
  }
}
export const experienceService = new ExperienceService();

