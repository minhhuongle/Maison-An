import { randomUUID } from 'node:crypto';
import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repository } from '../../dataAccess/repositories/hospitalityRepository';
import { Folio, FolioItem } from '../../domain/entities/hospitality';
import { ResolvedScope } from '../../domain/services/rbacPolicy';
import { assertPropertyInScope, assertWritePermission, NotFoundError, operationsService, recalculateFolio, ValidationError } from './operationsService';
import { BusinessInput, choice, field, instant, integer, optionalField } from './businessValidation';
import { paymentMethods } from './billingPayment';
import { billingState, issuanceFor } from './billingState';

const serviceCatalog = [
  { id: 'SPA', name: 'Spa', unitPrice: 900_000, category: 'SPA' },
  { id: 'RESTAURANT', name: 'Nhà hàng', unitPrice: 650_000, category: 'FNB' },
  { id: 'TRANSFER', name: 'Đưa đón', unitPrice: 550_000, category: 'TRANSPORT' },
  { id: 'LAUNDRY', name: 'Giặt là', unitPrice: 125_000, category: 'LAUNDRY' },
] as const;
const venues = ['Grand Ballroom', 'Lotus Meeting Room', 'Executive Boardroom'] as const;


interface Booking {
  id: string;
  propertyId: string;
  name: string;
  customer: string;
  category: FolioItem['category'];
  quantity: number;
  unitPrice: number;
  startAt: string;
  status: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  folioItemId?: string;
}

interface EventBooking extends Booking {
  venue: string;
  endAt: string;
  attendees: number;
}

interface Reconciliation {
  paymentId: string;
  actualAmount: number;
  statementReference: string;
  checkedAt: string;
  checkedBy: string;
}

class CommerceService {
  private get serviceBookings() { return workspaceAttribute<Booking[]>('commerceService/serviceBookings', () => []); }
  private get eventBookings() { return workspaceAttribute<EventBooking[]>('commerceService/eventBookings', () => []); }
  private get reconciliation() { return workspaceAttribute('commerceService/reconciliation', () => new Map<string, Reconciliation>()); }

  public services(scope: ResolvedScope) {
    const allowed = new Set(scope.allowedPropertyIds);
    const stays = this.activeStayIds(scope);
    return {
      catalog: serviceCatalog, venues,
      services: this.serviceBookings.filter((booking) => allowed.has(booking.propertyId)),
      events: this.eventBookings.filter((booking) => allowed.has(booking.propertyId)),
      folios: repository.getFolios(scope.allowedPropertyIds)
        .filter((folio) => folio.status === 'OPEN' && stays.has(folio.stayId ?? ''))
        .map(({ id, folioNumber, guestName, propertyId }) => ({ id, folioNumber, guestName, propertyId })),
    };
  }

  public createService(scope: ResolvedScope, input: BusinessInput) {
    const propertyId = this.writableProperty(scope, input);
    const catalog = serviceCatalog.find((item) => item.id === input.serviceId);
    if (!catalog) throw new ValidationError('Dịch vụ không hợp lệ.');
    const quantity = integer(input, 'quantity', 1, 1000);
    const booking = this.makeBooking(input, propertyId, catalog.name, catalog.category, quantity, catalog.unitPrice);
    this.postOptionalCharge(scope, input, booking);
    this.serviceBookings.unshift(booking);
    return booking;
  }

  public createEvent(scope: ResolvedScope, input: BusinessInput) {
    const propertyId = this.writableProperty(scope, input);
    const venue = choice(input, 'venue', venues);
    const endAt = instant(input, 'endAt');
    const booking: EventBooking = {
      ...this.makeBooking(input, propertyId, field(input, 'name', 150), 'MICE', 1, integer(input, 'unitPrice', 1, 1_000_000_000_000)),
      venue, endAt, attendees: integer(input, 'attendees', 1, 10000),
    };
    if (booking.startAt >= endAt) throw new ValidationError('Giờ kết thúc phải sau giờ bắt đầu.');
    if (this.eventBookings.some((event) => event.propertyId === propertyId && event.venue === venue &&
      event.status !== 'CANCELLED' && event.startAt < endAt && booking.startAt < event.endAt)) {
      throw new ValidationError('Sảnh đã có sự kiện trong khung giờ này.');
    }
    this.postOptionalCharge(scope, input, booking);
    this.eventBookings.unshift(booking);
    return booking;
  }

  public updateBooking(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền cập nhật đặt dịch vụ.');
    const bookingId = field(input, 'bookingId', 100);
    const booking = [...this.serviceBookings, ...this.eventBookings].find(({ id }) => id === bookingId);
    if (!booking) throw new NotFoundError('Không tìm thấy lượt đặt.');
    assertPropertyInScope(scope, booking.propertyId);
    const action = choice(input, 'action', ['POST', 'COMPLETED', 'CANCELLED'] as const);
    if (action === 'POST' && booking.folioItemId) return booking;
    if (booking.status === action) return booking;
    if (booking.status === 'CANCELLED' || (action !== 'POST' && booking.status !== 'CONFIRMED')) {
      throw new ValidationError('Lượt đặt đã đóng.');
    }
    if (action === 'POST') {
      field(input, 'folioId', 100);
      this.postOptionalCharge(scope, input, booking);
    } else {
      if (action === 'CANCELLED' && booking.folioItemId) throw new ValidationError('Lượt đặt đã ghi phí. Hãy xử lý điều chỉnh tài chính trước.');
      booking.status = action;
    }
    return booking;
  }

  public billing(scope: ResolvedScope) {
    const folios = repository.getFolios(scope.allowedPropertyIds).map((folio) => ({
      ...folio,
      invoiceLocked: Boolean(issuanceFor(folio.id)),
      payments: folio.payments.map((payment) => ({ ...payment, reconciliation: this.reconciliation.get(payment.id) })),
    }));
    return { folios, paymentMethods };
  }

  public splitFolio(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền tách Folio.');
    const folio = this.getFolio(scope, input);
    if (folio.status !== 'OPEN') throw new ValidationError('Chỉ tách được Folio đang mở.');
    if (issuanceFor(folio.id)) throw new ValidationError('Các dòng phí đã khóa để phát hành hóa đơn.');
    const ids = input.itemIds;
    if (!Array.isArray(ids) || !ids.length || ids.some((id) => typeof id !== 'string') || new Set(ids).size !== ids.length) {
      throw new ValidationError('Chọn các dòng phí cần chuyển.');
    }
    const items = folio.items.filter((item) => ids.includes(item.id));
    if (items.length !== ids.length || items.length === folio.items.length) {
      throw new ValidationError('Các dòng phí phải thuộc Folio gốc và cần giữ lại ít nhất một dòng.');
    }
    const remaining = folio.items.filter((item) => !ids.includes(item.id));
    if (remaining.reduce((sum, item) => sum + item.amount, 0) < folio.totalPayments - folio.totalRefunds) {
      throw new ValidationError('Tổng phí còn lại thấp hơn số tiền đã thu ròng trên Folio gốc.');
    }
    const id = randomUUID();
    const split: Folio = {
      ...folio, id, folioNumber: `F-${id.replace(/-/g, '').slice(0, 28).toUpperCase()}`,
      items: items.map((item) => ({ ...item, folioId: id })),
      payments: [], refunds: [], createdAt: new Date().toISOString(),
    };
    folio.items = remaining;
    recalculateFolio(folio);
    recalculateFolio(split);
    repository.addFolio(split);
    const buyer = billingState().buyers.get(folio.id);
    if (buyer) billingState().buyers.set(split.id, { ...buyer });
    return split;
  }

  public reconcile(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền xác nhận đối soát.');
    const folio = this.getFolio(scope, input);
    if (folio.status === 'VOID') throw new ValidationError('Folio đã hủy.');
    const paymentId = field(input, 'paymentId', 100);
    if (!folio.payments.some((payment) => payment.id === paymentId)) {
      throw new NotFoundError('Không tìm thấy khoản thanh toán trên Folio.');
    }
    const entry = {
      paymentId, actualAmount: integer(input, 'actualAmount', 0, 1_000_000_000_000),
      statementReference: field(input, 'statementReference', 100), checkedAt: new Date().toISOString(),
      checkedBy: scope.user.fullName,
    };
    this.reconciliation.set(paymentId, entry);
    return entry;
  }

  private getFolio(scope: ResolvedScope, input: BusinessInput) {
    const folio = repository.findFolioById(field(input, 'folioId', 100));
    if (!folio) throw new NotFoundError('Không tìm thấy Folio.');
    assertPropertyInScope(scope, folio.propertyId);
    return folio;
  }

  private writableProperty(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền đặt dịch vụ.');
    const propertyId = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, propertyId);
    return propertyId;
  }

  private activeStayIds(scope: ResolvedScope) {
    return new Set(repository.getStayRecords(scope.allowedPropertyIds).filter((stay) => stay.status === 'CHECKED_IN').map((stay) => stay.id));
  }

  private makeBooking(input: BusinessInput, propertyId: string, name: string, category: FolioItem['category'], quantity: number, unitPrice: number): Booking {
    return {
      id: randomUUID(), propertyId, name, category, quantity, unitPrice,
      customer: field(input, 'customer', 150),
      startAt: instant(input, 'startAt'), status: 'CONFIRMED',
    };
  }

  private postOptionalCharge(scope: ResolvedScope, input: BusinessInput, booking: Booking) {
    if (!optionalField(input, 'folioId', 100)) return;
    const folio = this.getFolio(scope, input);
    if (folio.propertyId !== booking.propertyId || !folio.stayId || !this.activeStayIds(scope).has(folio.stayId)) {
      throw new ValidationError('Chọn Folio của khách đang lưu trú tại cơ sở của lượt đặt.');
    }
    const updated = operationsService.postFolioCharge(scope, folio.id, {
      category: booking.category, description: booking.name, quantity: booking.quantity,
      unitPrice: booking.unitPrice,
    });
    booking.folioItemId = updated.items[updated.items.length - 1].id;
  }
}

export const commerceService = new CommerceService();

