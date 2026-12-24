import { createHash } from 'node:crypto';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import type { Folio, PaymentRecord } from '../../domain/entities/hospitality';
import { businessDate } from '../../domain/services/businessDate';
import type { ResolvedScope } from '../../domain/services/rbacPolicy';
import { billingState, type PaymentQuote, type StoredQuote } from './billingState';
import { choice, field, integer, type BusinessInput } from './businessValidation';
import { assertPropertyInScope, assertWritePermission, NotFoundError, operationsService, ValidationError } from './operationsService';

export const paymentMethods = ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAY'] as const satisfies readonly PaymentRecord['method'][];
export const paymentPreference = (value: unknown) => paymentMethods.find((method) => method === value);
export function scopedFolio(scope: ResolvedScope, input: BusinessInput) {
  const folio = repo.findFolioById(field(input, 'folioId', 100));
  if (!folio) throw new NotFoundError('Không tìm thấy Folio.');
  assertPropertyInScope(scope, folio.propertyId);
  return folio;
}

function payable(folio: Folio) {
  if (folio.status !== 'OPEN' || folio.balance <= 0) throw new ValidationError('Folio không còn số dư có thể thu.');
}

function quoteDetails(folio: Folio) {
  const property = repo.getProperties().find((row) => row.id === folio.propertyId)!;
  const group = repo.getHotelGroups().find((row) => row.id === property.hotelGroupId)!;
  const day = businessDate(group.timezone);
  const reservation = repo.findReservationById(folio.reservationId);
  const method = paymentPreference(reservation?.preferredPaymentMethod) ??
    [...folio.payments].reverse().map((payment) => paymentPreference(payment.method)).find(Boolean);
  const revision = createHash('sha256').update(JSON.stringify([
    folio.id, folio.status, folio.currency, folio.balance, method, day,
    folio.items.map((row) => [row.id, row.amount]), folio.payments.map((row) => row.id), folio.refunds.map((row) => row.id),
  ])).digest('base64url');
  return { day, groupId: group.id, method, revision };
}

export const billingPayment = {
  quote(scope: ResolvedScope, input: BusinessInput): PaymentQuote {
    assertWritePermission(scope, 'Không có quyền thu tiền trên Folio.');
    const folio = scopedFolio(scope, input);
    payable(folio);
    const { day, groupId, method, revision } = quoteDetails(folio);
    const state = billingState();
    let quote = state.quotes.get(folio.id);
    if (!quote || quote.revision !== revision) {
      const prefix = 'TXN-' + day.slice(2).replaceAll('-', '') + '-';
      const sequenceKey = groupId + '/' + day;
      const sites = repo.getProperties().filter((row) => row.hotelGroupId === groupId).map((row) => row.id);
      const used = new Set(repo.getFolios(sites).flatMap((row) => row.payments.map((payment) => payment.referenceNo)));
      let sequence = state.paymentSequences.get(sequenceKey) ?? 0;
      let reference: string;
      do { reference = prefix + String(++sequence).padStart(2, '0'); } while (used.has(reference));
      state.paymentSequences.set(sequenceKey, sequence);
      quote = { folioId: folio.id, balance: folio.balance, currency: folio.currency, reference, day, method, revision };
      state.quotes.set(folio.id, quote);
    }
    const { revision: _revision, ...display } = quote;
    return display;
  },

  confirm(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền thu tiền trên Folio.');
    const folio = scopedFolio(scope, input);
    const reference = field(input, 'reference', 64);
    const mode = input.partial === true ? 'PARTIAL' : 'FULL';
    const existing = folio.payments.find((item) => item.referenceNo === reference && item.billingMode);
    if (existing) {
      if (existing.billingMode !== mode || (mode === 'PARTIAL' && existing.amount !== input.amount)) {
        throw new ValidationError('Mã giao dịch này đã được ghi nhận với số tiền khác.');
      }
      return { payment: existing, balance: folio.balance };
    }
    payable(folio);
    const quote: StoredQuote | undefined = billingState().quotes.get(folio.id);
    if (!quote || quote.reference !== reference || quote.revision !== quoteDetails(folio).revision) {
      throw new ValidationError('Số dư hoặc thông tin thanh toán đã thay đổi. Vui lòng tải lại khoản thu trước khi xác nhận.');
    }
    const amount = mode === 'PARTIAL' ? integer(input, 'amount', 1, quote.balance - 1) : quote.balance;
    const method = quote.method ?? choice(input, 'method', paymentMethods);
    operationsService.postFolioPayment(scope, folio.id, { method, amount, referenceNo: quote.reference, billingMode: mode });
    return { payment: folio.payments[folio.payments.length - 1], balance: folio.balance };
  },
};

