import { randomBytes, randomUUID } from 'node:crypto';
import { workspace, workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { feedbackDepartments, guestRequestStatus, packages, type FeedbackCategory, type GuestIdentity, type GuestRequest } from '../../domain/entities/experience';
import type { Folio, Property } from '../../domain/entities/hospitality';
import { type Language } from '../../domain/entities/language';
import { addDays } from '../../domain/services/businessDate';
import { aureliaAccess, aureliaScope } from './aureliaAccess';
import { aureliaInvoiceRequests } from './aureliaInvoiceRequests';
import { choice, field, integer, optionalField, type BusinessInput } from './businessValidation';
import { experienceState } from './experienceState';
import { experienceService, todayAt } from './experienceService';
import { NotFoundError, operationsService, recalculateFolio, ValidationError } from './operationsService';
import { pulseService } from './pulseService';
import { invoiceView } from './taxInvoiceService';
import { issuanceFor } from './billingState';
import { readBuyer } from './billingBuyer';
import { holdWalkInOrder, walkInOrders } from './walkInStore';
import { roomAvailability } from './roomInventoryService';

const guestActions = () => workspaceAttribute('aurelia/actions', () => new Map<string, string>());
const roomMarketing: Record<string, { name: string; category: string; image: string; guests: number }> = {
  DELUXE: { name: 'Deluxe City View', category: 'DELUXE', image: 'deluxeCityView', guests: 2 },
  SUITE: { name: 'Executive Suite', category: 'SUITE', image: 'executiveKing', guests: 2 },
  PENTHOUSE: { name: 'Presidential Suite', category: 'PENTHOUSE', image: 'executiveKing', guests: 4 },
};

export function notifyAurelia(site: Property, category: 'CHECKOUT' | 'REVENUE', title: string, description: string) {
  workspace().dataset.alerts.unshift({ id: randomUUID(), propertyId: site.id, category, title, description, status: 'OPEN',
    severity: 'WARNING', createdAt: new Date().toISOString() });
}
export function aureliaCatalog(site: Property) {
  const seo = experienceState().seo.get(site.id);
  return { name: site.name, address: site.address, city: site.city, today: todayAt(site), currency: site.currency,
    checkInTime: site.checkInTime, checkOutTime: site.checkOutTime, reviewUrl: seo?.reviewUrl,
    rooms: repo.getRoomTypes([site.id]).flatMap((room) => {
      const marketing = roomMarketing[room.category];
      return marketing ? [{ id: room.id, area: room.areaSqm, beds: room.bedConfig, from: room.baseRate, ...marketing }] : [];
    }), packages, verification: aureliaAccess.verificationReady() };
}
const isoDay = (day: string) => /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) && addDays(day, 0) === day;

export function publicRoomAvailability(site: Property, roomTypeId: string, from: string, until: string) {
  return roomAvailability(site, roomTypeId, from, until).available;
}
export function quoteRoom(site: Property, input: BusinessInput) {
  releaseExpiredWalkIns(site);
  const from = field(input, 'checkIn', 10), until = field(input, 'checkOut', 10), today = todayAt(site);
  if (!isoDay(from) || !isoDay(until) || from < today || until <= from || until > addDays(from, 30) || from > addDays(today, 365)) {
    throw new ValidationError('Chọn kỳ lưu trú hợp lệ từ 1 đến 30 đêm trong vòng một năm tới.');
  }
  const room = aureliaCatalog(site).rooms.find((item) => item.id === field(input, 'roomTypeId', 100));
  const people = integer(input, 'people', 1, 4);
  if (!room || people > room.guests) throw new ValidationError('Hạng phòng chưa phù hợp với số khách đã chọn.');
  const nights = Math.round((Date.parse(until) - Date.parse(from)) / 86400000);
  const rate = operationsService.resolveRateSnapshot(site.id, room.id, undefined, from).nightlyRate;
  const roomAmount = rate * nights, fee = Math.round(roomAmount * .05);
  return { available: publicRoomAvailability(site, room.id, from, until) > 0, room, from, until, people, nights, rate, roomAmount, fee, total: roomAmount + fee };
}

function checkWalkInHold(guestId: string, kind: 'ROOM' | 'TEA' | 'POOL') {
  const pending = [...walkInOrders().values()].some((order) => order.guestId === guestId && order.kind === kind &&
    order.state === 'HELD' && repo.findFolioById(order.folioId)?.status === 'OPEN');
  if (pending) throw new ValidationError('Bạn đang có lượt đặt cùng loại chờ thanh toán. Mở Đặt chỗ của bạn để tiếp tục.');
}

export function bookRoom(site: Property, guest: GuestIdentity, input: BusinessInput, walkIn = false) {
  releaseExpiredWalkIns(site);
  const key = 'room/' + guest.id + '/' + field(input, 'requestId', 80);
  const match = guestActions().get(key);
  const previous = match && repo.findReservationById(match);
  if (previous) {
    const order = [...walkInOrders().values()].find((item) => item.bookingId === previous.id);
    if (order?.state === 'EXPIRED') throw new ValidationError('Đã hết thời gian giữ chỗ. Vui lòng kiểm tra phòng lại.');
    return { reservationId: previous.id, code: previous.confirmationCode, created: false, awaitingPayment: order?.state === 'HELD' };
  }
  if (walkIn) checkWalkInHold(guest.id, 'ROOM');
  const quote = quoteRoom(site, input);
  if (!quote.available) throw new ValidationError('Hạng phòng này đã hết chỗ trong kỳ lưu trú.');
  if (input.total !== quote.total) throw new ValidationError('Giá phòng vừa thay đổi. Vui lòng kiểm tra lại giá.');
  const reserved = operationsService.createReservation(aureliaScope(site), {
    propertyId: site.id, reservationType: 'INDIVIDUAL', guestName: guest.name, guestPhone: guest.phone, guestEmail: guest.email,
    bookingChannel: 'DIRECT_WEB', checkInDate: quote.from, checkOutDate: quote.until, adults: quote.people,
    specialRequests: optionalField(input, 'notes', 500), rooms: [{ roomTypeId: quote.room.id }],
  }, { guestId: guest.id, confirmationCode: 'AUR-' + randomBytes(5).toString('hex').toUpperCase() });
  const id = randomUUID(), createdAt = new Date().toISOString();
  const folio: Folio = { id, folioNumber: 'FOL-' + reserved.confirmationCode, propertyId: site.id, reservationId: reserved.id, guestId: guest.id,
    guestName: guest.name, status: 'OPEN', currency: site.currency, createdAt, provisional: true,
    balance: 0, totalCharges: 0, totalPayments: 0, totalRefunds: 0, payments: [], refunds: [],
    items: [
      { id: randomUUID(), folioId: id, category: 'ROOM_CHARGE', description: quote.room.name, quantity: quote.nights,
        unitPrice: quote.rate, amount: quote.roomAmount, postedAt: createdAt },
      { id: randomUUID(), folioId: id, category: 'SERVICE_FEE', description: 'Phí phục vụ 5%', quantity: 1,
        unitPrice: quote.fee, amount: quote.fee, postedAt: createdAt },
    ],
  };
  recalculateFolio(folio);
  reserved.totalAmount = folio.totalCharges;
  repo.addFolio(folio);
  guestActions().set(key, reserved.id);
  const description = reserved.confirmationCode + ' · ' + quote.room.name;
  if (walkIn) holdWalkInOrder(folio, 'ROOM', reserved.id, description);
  else notifyAurelia(site, 'CHECKOUT', 'Đặt phòng trực tuyến mới', description);
  return { reservationId: reserved.id, code: reserved.confirmationCode, created: true, awaitingPayment: walkIn };
}

export function bookExperience(site: Property, guest: GuestIdentity, input: BusinessInput, walkIn = false) {
  releaseExpiredWalkIns(site);
  const key = 'service/' + guest.id + '/' + field(input, 'requestId', 80);
  const match = guestActions().get(key);
  const previous = match && experienceState().bookings.find((row) => row.id === match);
  if (previous) {
    const order = previous.folioId && walkInOrders().get(previous.folioId);
    if (order && order.state === 'EXPIRED') throw new ValidationError('Đã hết thời gian giữ chỗ. Vui lòng chọn lại khung giờ.');
    return { id: previous.id, amount: previous.amount, folioId: previous.folioId, service: previous.service, created: false,
      awaitingPayment: Boolean(order && order.state === 'HELD') };
  }
  const settlement = choice(input, 'settlement', ['DIRECT', 'ROOM'] as const);
  if (walkIn && settlement !== 'DIRECT') throw new ValidationError('Vui lòng chọn thanh toán trực tiếp.');
  const folio = settlement === 'ROOM' ? repo.findFolioById(field(input, 'folioId', 100)) : undefined;
  if (settlement === 'ROOM' && (!folio || folio.propertyId !== site.id || folio.guestId !== guest.id || folio.status !== 'OPEN' ||
    !folio.stayId || repo.findStayById(folio.stayId)?.status !== 'CHECKED_IN')) {
    throw new ValidationError('Vui lòng chọn hóa đơn phòng đang lưu trú.');
  }
  const product = packages.find((item) => item.id === input.product);
  if (walkIn && product) checkWalkInHold(guest.id, product.type);
  const row = experienceService.book(site, guest, input, folio, aureliaScope(site));
  guestActions().set(key, row.id);
  const description = row.day + ' · ' + packages.find((product) => product.id === row.product)?.name;
  if (walkIn) {
    const orderFolio = row.folioId && repo.findFolioById(row.folioId);
    if (!orderFolio || row.amount <= 0) throw new ValidationError('Đặt nhanh cần có khoản thanh toán trực tuyến hợp lệ.');
    holdWalkInOrder(orderFolio, row.service, row.id, description);
  } else notifyAurelia(site, 'CHECKOUT', row.service === 'TEA' ? 'Có đặt bàn Trà chiều mới' : 'Có đặt chỗ Hồ bơi mới', description);
  return { id: row.id, amount: row.amount, folioId: row.folioId, service: row.service, created: true, awaitingPayment: walkIn };
}

function portfolios(site: Property, token?: string) {
  releaseExpiredWalkIns(site);
  const access = aureliaAccess.session(site, token);
  if (!access) return { reservations: [], folios: [], services: [], stays: [], access: false };
  const reservations = repo.getReservations([site.id]).filter((row) => row.guestId === access.guestId && (!access.bookingId || row.id === access.bookingId));
  const folios = repo.getFolios([site.id]).filter((row) => row.guestId === access.guestId && row.status !== 'VOID' &&
    (!access.bookingId || row.reservationId === access.bookingId));
  const services = access.bookingId ? [] : experienceState().bookings.filter((row) => row.propertyId === site.id && row.guestId === access.guestId);
  const stays = repo.getStayRecords([site.id]).filter((row) => row.guestId === access.guestId && (!access.bookingId || row.reservationId === access.bookingId));
  return { reservations, folios, services, stays, access: true };
}

export function myAurelia(site: Property, token?: string) {
  const { reservations, folios, services, stays, access } = portfolios(site, token);
  const checkoutGuest = aureliaAccess.session(site, token)?.checkoutGuest;
  const held = new Set(folios.flatMap((row) => {
    const order = walkInOrders().get(row.id);
    return order?.state === 'HELD' ? [order.bookingId] : [];
  }));
  const scope = aureliaScope(site), types = new Map(repo.getRoomTypes([site.id]).map((room) => [room.id, room.category]));
  const requests = myGuestRequests(site, token);
  return { access, requests, checkoutGuest: checkoutGuest && { name: checkoutGuest.name, demo: checkoutGuest.demo }, reservations: reservations.map((row) => ({ id: row.id, code: row.confirmationCode, name: row.guestName, checkIn: row.checkInDate,
    checkOut: row.checkOutDate, status: row.status, awaitingPayment: held.has(row.id), rooms: row.rooms.map((item) => roomMarketing[types.get(item.roomTypeId) ?? '']?.name ?? item.roomTypeName) })),
    stays: stays.map(({ id, reservationId, roomNumber, status, checkedInAt, checkedOutAt }) => ({ id, reservationId, roomNumber, status, checkedInAt, checkedOutAt })),
    services: services.map(({ id, product, day, start, status, people, amount, resourceId, folioId }) => ({ id, product, day, start, status, people, amount, resourceId, folioId, awaitingPayment: held.has(id) })),
    folios: folios.map((row) => {
      const official = issuanceFor(row.id), bill = invoiceView(scope, { folioId: row.id }).invoice;
      const paymentConfirmed = row.balance <= 0 && row.totalPayments > 0;
      const receipt = paymentConfirmed ? official?.receipt : undefined;
      const printable = receipt && official ? { receipt: { providerId: receipt.providerId, number: receipt.number, series: receipt.series,
        issuedAt: receipt.issuedAt, taxAuthorityCode: receipt.taxAuthorityCode }, document: official.invoice, downloadable: Boolean(receipt.pdfUrl) } : undefined;
      return { id: row.id, reservationId: row.reservationId, number: row.folioNumber, balance: row.balance, total: row.totalCharges, vat: bill.vat,
        paid: row.totalPayments - row.totalRefunds, paymentConfirmed, currency: row.currency, invoice: printable,
        payments: row.payments.map(({ id, amount, method, createdAt, referenceNo }) => ({ id, amount, method, paidAt: createdAt,
        simulated: referenceNo.startsWith('AUR-DEMO-'), channel: /^AUR-(?:DEMO-)?MOMO-/.test(referenceNo) ? 'MOMO' : undefined })),
        awaitingPayment: walkInOrders().get(row.id)?.state === 'HELD',
        invoiceRequested: aureliaInvoiceRequests().has(row.id), items: row.items.map(({ id, description, category, quantity, amount }) => ({ id, description, category, quantity, amount })),
        room: row.stayId ? stays.find((stay) => stay.id === row.stayId)?.roomNumber : undefined,
        canChargeRoom: !row.provisional && row.status === 'OPEN' && stays.some((stay) => stay.id === row.stayId && stay.status === 'CHECKED_IN'),
      };
    }),
  };
}
export function myGuestRequests(site: Property, token?: string) {
  const session = aureliaAccess.session(site, token);
  if (!session || session.bookingId || session.checkoutGuest) return [];
  return experienceState().requests.filter((row) => row.propertyId === site.id && row.guestId === session.guestId && (row.task || row.feedback)).map((row) => {
    const status = guestRequestStatus(row);
    return { id: row.id, message: row.message, status, createdAt: row.createdAt, category: row.feedback?.category,
      rating: row.feedback?.rating, related: row.feedback?.related, department: row.feedback?.department,
      result: ['COMPLETED', 'CONFIRMED'].includes(status) ? row.feedback?.result : undefined };
  });
}
export function releaseExpiredWalkIns(site: Property, now = Date.now()) {
  let released = 0;
  for (const order of walkInOrders().values()) {
    if (order.propertyId !== site.id || order.state !== 'HELD' || order.expiresAt > now) continue;
    const folio = repo.findFolioById(order.folioId);
    if (!folio || folio.status === 'VOID') { order.state = 'EXPIRED'; continue; }
    if (folio.status !== 'OPEN' || folio.totalPayments > 0) continue;
    const scope = aureliaScope(site);
    if (order.kind === 'ROOM') {
      const reservation = repo.findReservationById(order.bookingId);
      if (reservation?.status === 'CONFIRMED') operationsService.updateReservationAction(scope, order.bookingId, 'CANCEL',
        { reason: 'Hết thời gian giữ chỗ Walk-in.' });
    } else {
      const service = experienceState().bookings.find((row) => row.id === order.bookingId);
      if (service?.status === 'CONFIRMED') experienceService.update(scope, { id: order.bookingId, action: 'CANCEL' });
    }
    order.state = 'EXPIRED';
    released++;
  }
  return released;
}

export function guestFolio(site: Property, token: string | undefined, input: BusinessInput) {
  const folio = portfolios(site, token).folios.find((row) => row.id === field(input, 'folioId', 100));
  if (!folio) throw new NotFoundError('Không tìm thấy hóa đơn thuộc lượt đặt đã xác minh.');
  return folio;
}
export function requestInvoice(site: Property, token: string | undefined, input: BusinessInput) {
  const folio = guestFolio(site, token, input);
  if (folio.balance > 0 || folio.totalPayments <= 0) throw new ValidationError('Hoàn tất thanh toán trước khi yêu cầu hóa đơn.');
  if (issuanceFor(folio.id)) return { requested: true };
  const buyer = readBuyer({ name: input.name, taxId: input.taxId, address: input.address });
  const records = aureliaInvoiceRequests();
  const prior = records.get(folio.id);
  if (prior && prior.name === buyer.name && prior.taxId === buyer.taxId && prior.address === buyer.address) return { requested: true };
  records.set(folio.id, { ...buyer, requestedAt: new Date().toISOString() });
  notifyAurelia(site, 'REVENUE', 'Khách yêu cầu hóa đơn điện tử', folio.folioNumber + ' · Kiểm tra thông tin và duyệt phát hành.');
  return { requested: true };
}
export function leaveAureliaFeedback(site: Property, token: string | undefined, input: BusinessInput) {
  const data = portfolios(site, token), access = aureliaAccess.session(site, token);
  if (!access) throw new ValidationError('Vui lòng đăng nhập hoặc xác minh lượt đặt trước khi đánh giá.');
  if (input.category !== undefined) {
    const guest = aureliaAccess.guest(site, token);
    const state = experienceState();
    const category = choice(input, 'category', Object.keys(feedbackDepartments) as FeedbackCategory[]);
    const message = field(input, 'comment', 2000), requestKey = optionalField(input, 'requestKey', 100);
    const previous = requestKey && state.requests.find((row) => row.guestId === guest.id && row.propertyId === site.id && row.feedback?.requestKey === requestKey);
    if (previous) return { saved: true, reference: previous.id };
    if (state.requests.filter((row) => row.guestId === guest.id && row.propertyId === site.id && !row.resolvedAt).length >= 5) {
      throw new ValidationError('Đội ngũ đang xử lý các yêu cầu trước của bạn.');
    }
    const kind = choice(input, 'kind', ['NONE', 'ROOM', 'TEA', 'POOL'] as const);
    let related: { id: string; label: string } | undefined;
    if (kind !== 'NONE') {
      const id = field(input, 'reference', 100);
      const room = kind === 'ROOM' && data.reservations.find((row) => row.id === id);
      const service = kind !== 'ROOM' && data.services.find((row) => row.id === id && row.service === kind);
      if (!room && !service) throw new NotFoundError('Không tìm thấy đặt chỗ trong hồ sơ khách.');
      if (room) related = { id, label: room.confirmationCode };
      else if (service) related = { id, label: `${packages.find((item) => item.id === service.product)?.name ?? service.product} · ${service.day}` };
    }
    const rating = input.rating;
    if (rating !== undefined && (typeof rating !== 'number' || rating < 1 || rating > 5 || !Number.isInteger(rating * 2))) {
      throw new ValidationError('Chọn điểm từ 1 đến 5 sao.');
    }
    const urgent = category === 'COMPLAINT' || (rating !== undefined && rating < 4);
    const id = 'FB-' + randomUUID();
    const createdAt = new Date().toISOString();
    const review = rating === undefined ? undefined : pulseService.record({ propertyId: site.id, guestId: guest.id,
      source: 'INTERNAL', reference: id, context: 'EXPERIENCE', rating, complaint: urgent, comment: message, workflow: true });
    const row: GuestRequest = { id, propertyId: site.id, guestId: guest.id, message, createdAt, feedback: {
      category, priority: urgent ? 'HIGH' : 'NORMAL', department: feedbackDepartments[category], related,
      rating, reviewRequired: urgent || category === 'BILLING', reviewId: review?.id, requestKey: requestKey || undefined,
    } };
    state.requests.unshift(row);
    workspace().dataset.alerts.unshift({ id: 'concierge-' + id, propertyId: site.id, category: 'CHECKOUT',
      severity: urgent ? 'CRITICAL' : 'WARNING', title: urgent ? 'Phản hồi Aurelia cần tiếp nhận trong 15 phút' : 'Phản hồi mới từ Aurelia',
      description: 'Mở Điều phối phản hồi Aurelia để tiếp nhận.', status: 'OPEN', createdAt });
    return { saved: true, reference: id, reviewUrl: rating === undefined ? undefined : state.seo.get(site.id)?.reviewUrl };
  }
  const type = choice(input, 'kind', ['ROOM', 'TEA', 'POOL'] as const), id = field(input, 'reference', 100);
  const completed = type === 'ROOM' ? data.reservations.some((row) => row.id === id && row.status === 'CHECKED_OUT') :
    data.services.some((row) => row.id === id && row.service === type && row.status === 'COMPLETED');
  if (!completed) throw new ValidationError('Chỉ có thể đánh giá trải nghiệm đã hoàn thành.');
  const rating = input.rating;
  if (typeof rating !== 'number' || rating < 1 || rating > 5 || !Number.isInteger(rating * 2)) throw new ValidationError('Chọn điểm từ 1 đến 5 sao.');
  pulseService.record({ propertyId: site.id, guestId: access.guestId, source: 'INTERNAL', reference: 'aurelia/' + type + '/' + id,
    context: 'EXPERIENCE', rating, complaint: rating < 4, comment: optionalField(input, 'comment', 2000) });
  return { saved: true, reviewUrl: experienceState().seo.get(site.id)?.reviewUrl };
}
export function returnOffer(site: Property, guest: GuestIdentity, language: Language) {
  const offer = (experienceState().offers ?? []).find((row) => row.guestId === guest.id && row.groupId === site.hotelGroupId &&
    !row.used && row.expires > Date.now());
  return offer ? { code: offer.code, expires: offer.expires, language } : undefined;
}

