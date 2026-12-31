import { createHash, randomUUID } from 'node:crypto';
import { runWorkspace } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import type { BillingBuyer, Folio, FolioItem, Property } from '../../domain/entities/hospitality';
import { hasPermission, type ResolvedScope } from '../../domain/services/rbacPolicy';
import { aureliaInvoiceRequests } from './aureliaInvoiceRequests';
import { billingState, issuanceFor, type Issuance, type TaxInvoice } from './billingState';
import { readBuyer } from './billingBuyer';
import { scopedFolio } from './billingPayment';
import { field, type BusinessInput } from './businessValidation';
import { ForbiddenError } from './dashboardService';
import { experienceState } from './experienceState';
import { ValidationError } from './operationsService';

interface SellerConfig {
  legalName?: string; taxId?: string; address?: string;
  vatRates?: Partial<Record<FolioItem['category'], number>>;
}
type Blocker = 'NO_ISSUER' | 'SELLER' | 'BUYER_ADDRESS' | 'VAT' | 'NO_ITEMS';
const rate = (value: unknown): number | null => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100 ? value : null;
function sellerSettings(property: Property): SellerConfig {
  try {
    const configs = JSON.parse(process.env.MAISONAN_INVOICE_PROPERTIES || '{}');
    const config = configs?.[property.id] ?? configs?.[property.code];
    return config && typeof config === 'object' ? config : {};
  } catch { return {}; }
}

function bridge() {
  try {
    const url = new URL(process.env.MAISONAN_INVOICE_BRIDGE_URL || '');
    const token = process.env.MAISONAN_INVOICE_BRIDGE_TOKEN?.trim();
    return url.protocol === 'https:' && !url.username && !url.password && token ? { url, token } : undefined;
  } catch { return undefined; }
}

const clean = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const roundedVat = (amount: number, percent: number, gross: boolean) => {
  const divisor = BigInt(gross ? 100 + percent : 100);
  return Number((BigInt(amount) * BigInt(percent) + divisor / 2n) / divisor);
};
const documentRevision = (invoice: TaxInvoice) => createHash('sha256').update(JSON.stringify(invoice)).digest('base64url');
export const canIssueInvoice = (scope: ResolvedScope) => hasPermission(scope.user, 'operations:write') &&
  (['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode) || /front office|front desk|lễ tân|kế toán|finance|accounting/i.test(scope.user.department));

function buyerFor(folio: Folio, property: Property): Required<BillingBuyer> {
  const reservation = repo.findReservationById(folio.reservationId);
  const profileKey = property.hotelGroupId + '/' + folio.guestId;
  const profile = billingState().customerBuyers.get(profileKey);
  const portal = aureliaInvoiceRequests().get(folio.id);
  const requested = portal && (portal.name || portal.taxId || portal.address) ? portal : reservation?.billingBuyer;
  const override = billingState().buyers.get(folio.id);
  const fromBooking = requested?.taxId || (requested?.name && requested.name !== profile?.name);
  const contact = experienceState().identities.find((row) => row.id === folio.guestId && row.propertyId === folio.propertyId);
  const taxId = override ? override.taxId ?? '' : requested?.taxId ?? (fromBooking ? '' : profile?.taxId) ?? '';
  const bookedTax = requested?.taxId ?? (fromBooking ? '' : profile?.taxId) ?? '';
  const directoryMatch = taxId !== bookedTax && taxId ? [...billingState().customerBuyers].find(([key, row]) =>
    key.startsWith(property.hotelGroupId + '/') && row.taxId === taxId && row.address)?.[1] : undefined;
  const savedCompany = taxId ? [reservation?.billingBuyer, profile].find((row) => row?.taxId === taxId && row?.address) : undefined;
  const address = taxId === bookedTax ? requested?.address ?? savedCompany?.address ?? (fromBooking ? undefined : profile?.address) ?? '' : directoryMatch?.address ?? '';
  return {
    name: override?.name ?? requested?.name ?? profile?.name ?? folio.guestName,
    taxId, address, email: (taxId === bookedTax ? requested?.email ?? (fromBooking ? undefined : profile?.email) : directoryMatch?.email) ??
      reservation?.guestEmail ?? contact?.email ?? '',
  };
}

function prepare(folio: Folio) {
  const property = repo.getProperties().find((row) => row.id === folio.propertyId)!;
  const group = repo.getHotelGroups().find((row) => row.id === property.hotelGroupId)!;
  const config = sellerSettings(property);
  const seller = {
    property: property.name, legalName: clean(config.legalName) || group.legalName, address: clean(config.address) || property.address,
    taxId: clean(config.taxId) || undefined,
  };
  const reservation = repo.findReservationById(folio.reservationId);
  const stay = folio.stayId ? repo.findStayById(folio.stayId) : undefined;
  const roomNumbers = stay ? [stay.roomNumber] : [...new Set(reservation?.rooms.flatMap((room) => room.roomNumber ? [room.roomNumber] : []) ?? [])];
  const buyer = buyerFor(folio, property);
  const separateTax = folio.items.some((item) => item.category === 'TAX');
  const recordedTax = folio.items.filter((item) => item.category === 'TAX').reduce((sum, item) => sum + item.amount, 0);
  const items = folio.items.filter((item) => item.category !== 'TAX').map((item) => {
    const vatRate = rate(item.vatRate ?? config.vatRates?.[item.category] ?? (item.category === 'SERVICE_FEE' ? config.vatRates?.ROOM_CHARGE : undefined));
    const vat = vatRate === null || !Number.isSafeInteger(item.amount) || item.amount < 0 ? null : roundedVat(item.amount, vatRate, !separateTax);
    const base = separateTax ? item.amount : item.amount - (vat ?? 0);
    return { id: item.id, description: item.description, quantity: item.quantity, category: item.category,
      unit: item.category === 'ROOM_CHARGE' ? 'NIGHT' : 'SERVICE', unitPrice: separateTax ? item.unitPrice : base / item.quantity,
      vatRate, vat, base, total: base + (vat ?? 0) };
  });
  const vatComputed = items.reduce((sum, item) => sum + (item.vat ?? 0), 0);
  const validVat = items.every((item) => item.vat !== null && item.quantity > 0 && Number.isSafeInteger(item.base)) &&
    (!separateTax || recordedTax === vatComputed);
  const invoice: TaxInvoice = { folioId: folio.id, folioNumber: folio.folioNumber, propertyId: folio.propertyId, currency: folio.currency, roomNumbers,
    seller, buyer, items, total: folio.totalCharges,
    subtotal: validVat || separateTax ? items.reduce((sum, item) => sum + item.base, 0) : null,
    vat: separateTax ? recordedTax : validVat ? vatComputed : null,
  };
  const blockers: Blocker[] = [];
  if (!bridge()) blockers.push('NO_ISSUER');
  if (!seller.taxId || !/^\d{10}(?:-?\d{3})?$/.test(seller.taxId) || !clean(config.legalName) || !clean(config.address)) blockers.push('SELLER');
  if (buyer.taxId && !buyer.address) blockers.push('BUYER_ADDRESS');
  if (!items.length || folio.status === 'VOID' || folio.totalCharges <= 0 || !buyer.name) blockers.push('NO_ITEMS');
  if (!validVat || (invoice.subtotal !== null && invoice.vat !== null && invoice.subtotal + invoice.vat !== invoice.total)) blockers.push('VAT');
  return { invoice, blockers, revision: documentRevision(invoice) };
}

function audit(scope: ResolvedScope, action: string, folioId: string, propertyId: string, details?: string) {
  repo.appendAuditLog({ id: randomUUID(), actorName: scope.user.fullName, actorRole: scope.user.roleCode, action, resourceType: 'TaxInvoice',
    resourceId: folioId, scopeContext: propertyId, createdAt: new Date().toISOString(), details });
}
const writable = (scope: ResolvedScope) => {
  if (!canIssueInvoice(scope)) throw new ForbiddenError('Cần quyền lễ tân hoặc quản lý để duyệt và cập nhật thông tin hóa đơn.');
};

export function invoiceView(scope: ResolvedScope, input: BusinessInput) {
  const folio = scopedFolio(scope, input);
  const current = issuanceFor(folio.id);
  if (current) return { status: current.receipt ? 'ISSUED' as const : 'ISSUING' as const, invoice: current.invoice, issuance: current, blockers: [] as Blocker[],
    revision: documentRevision(current.invoice), canIssue: canIssueInvoice(scope) };
  return { status: 'READY_FOR_REVIEW' as const, ...prepare(folio), canIssue: canIssueInvoice(scope) };
}

export function updateInvoiceBuyer(scope: ResolvedScope, input: BusinessInput) {
  writable(scope);
  const folio = scopedFolio(scope, input);
  if (folio.status === 'VOID' || issuanceFor(folio.id)) throw new ValidationError('Thông tin hóa đơn đã khóa.');
  if (prepare(folio).revision !== field(input, 'revision', 100)) throw new ValidationError('Dữ liệu hóa đơn đã thay đổi. Vui lòng tải lại trước khi cập nhật.');
  const buyer = readBuyer({ name: field(input, 'name', 180), taxId: input.taxId });
  billingState().buyers.set(folio.id, { name: buyer.name, taxId: buyer.taxId ?? '' });
  audit(scope, 'INVOICE_BUYER_UPDATED', folio.id, folio.propertyId);
  return invoiceView(scope, input);
}

function prepareIssue(scope: ResolvedScope, input: BusinessInput) {
  writable(scope);
  const folio = scopedFolio(scope, input);
  const existing = issuanceFor(folio.id);
  if (existing) return existing;
  const review = prepare(folio);
  if (review.blockers.length) throw new ValidationError('Cần hoàn tất thông tin người bán, hồ sơ người mua, thuế VAT và kết nối phát hành trước khi duyệt.');
  if (review.revision !== field(input, 'revision', 100)) throw new ValidationError('Dữ liệu hóa đơn đã thay đổi. Vui lòng kiểm tra lại trước khi duyệt.');
  const approval: Issuance = { id: randomUUID(), approvedAt: new Date().toISOString(), approvedBy: scope.user.fullName, invoice: review.invoice };
  billingState().issuances.set(folio.id, approval);
  audit(scope, 'INVOICE_APPROVED', folio.id, folio.propertyId);
  return approval;
}

function pdfAtIssuer(value: unknown, issuer: URL) {
  if (typeof value !== 'string' || value.length > 2500) return;
  try {
    const url = new URL(value, issuer);
    if (url.origin === issuer.origin && url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* An unrecognized document URL is not used. */ }
}

export async function readIssuerPdf(receipt: NonNullable<Issuance['receipt']>) {
  const issuer = bridge();
  const url = issuer && pdfAtIssuer(receipt.pdfUrl, issuer.url);
  if (!issuer || !url) throw new ValidationError('Tệp PDF của đơn vị phát hành hiện chưa khả dụng.');
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(9000), headers: { Authorization: 'Bearer ' + issuer.token } });
  const limit = 8 * 1024 * 1024;
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit) throw new ValidationError('Chưa thể tải tệp PDF.');
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > limit) { await reader.cancel(); throw new ValidationError('Tệp PDF vượt quá kích thước tải xuống.'); }
    chunks.push(chunk.value);
  }
  const pdf = Buffer.concat(chunks);
  if (pdf.subarray(0, 5).toString() !== '%PDF-') throw new ValidationError('Tệp hóa đơn không đúng định dạng PDF.');
  return pdf;
}

type BridgeReply = { status: 'ISSUED'; receipt: NonNullable<Issuance['receipt']> } | { status: 'REJECTED' };
async function submit(approval: Issuance): Promise<BridgeReply | undefined> {
  const config = bridge();
  if (!config) return;
  try {
    const response = await fetch(config.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.token, 'Idempotency-Key': approval.id },
      body: JSON.stringify({ requestId: approval.id, approvedAt: approval.approvedAt, invoice: approval.invoice }) });
    if (!response.ok) return;
    const result = await response.json() as Record<string, unknown>;
    if (result.requestId !== approval.id) return;
    if (result.status === 'REJECTED') return { status: 'REJECTED' };
    const number = clean(result.number), series = clean(result.series), providerId = clean(result.providerId), issuedAt = clean(result.issuedAt);
    if (result.status !== 'ISSUED' || !number || number.length > 64 || !series || series.length > 40 || !providerId || providerId.length > 180 ||
      !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(issuedAt) || !Number.isFinite(Date.parse(issuedAt))) return;
    return { status: 'ISSUED', receipt: { number, series, providerId, issuedAt,
      taxAuthorityCode: clean(result.taxAuthorityCode).slice(0, 180) || undefined, pdfUrl: pdfAtIssuer(result.pdfUrl, config.url) } };
  } catch { return; }
}

const sending = new Map<string, Promise<BridgeReply | undefined>>();
function sendOnce(approval: Issuance) {
  const existing = sending.get(approval.id);
  if (existing) return existing;
  const result = submit(approval).finally(() => sending.delete(approval.id));
  sending.set(approval.id, result);
  return result;
}

export async function issueInvoice(actor: ResolvedScope['user'], authorize: () => ResolvedScope, input: BusinessInput) {
  const approval = await runWorkspace(actor, async () => prepareIssue(authorize(), input));
  if (approval.receipt) return { status: 'ISSUED' as const, issuance: approval };
  const response = await sendOnce(approval);
  if (!response) return { status: 'ISSUING' as const, issuance: approval };
  return runWorkspace(actor, async () => {
    const scope = authorize();
    const current = issuanceFor(approval.invoice.folioId);
    if (!current && response.status === 'REJECTED') return { status: 'REJECTED' as const };
    if (!current || current.id !== approval.id) throw new ValidationError('Yêu cầu phát hành đã được xử lý. Vui lòng tải lại.');
    if (current.receipt) return { status: 'ISSUED' as const, issuance: current };
    if (response.status === 'REJECTED') {
      billingState().issuances.delete(current.invoice.folioId);
      audit(scope, 'INVOICE_REJECTED', current.invoice.folioId, current.invoice.propertyId);
      return { status: 'REJECTED' as const };
    }
    const duplicate = [...billingState().issuances.values()].some((record) => record.id !== current.id && record.invoice.seller.taxId === current.invoice.seller.taxId &&
      record.receipt?.series === response.receipt.series && record.receipt.number === response.receipt.number);
    if (duplicate) return { status: 'ISSUING' as const, issuance: current };
    current.receipt = response.receipt;
    audit(scope, 'INVOICE_ISSUED', current.invoice.folioId, current.invoice.propertyId, response.receipt.series + '/' + response.receipt.number);
    return { status: 'ISSUED' as const, issuance: current };
  });
}

