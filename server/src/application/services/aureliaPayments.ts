import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { runWorkspace, workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { aureliaDemoEnabled, aureliaScope, aureliaSite } from './aureliaAccess';
import { guestFolio, notifyAurelia } from './aureliaBooking';
import { choice, type BusinessInput } from './businessValidation';
import { operationsService, ValidationError } from './operationsService';
import { extendWalkInHold, walkInOrders } from './walkInStore';
import { bankSlip, receivingBank } from './aureliaBank';

type Gateway = 'CARD' | 'VIETQR' | 'MOMO';
type Intent = {
  id: string; folioId: string; propertyId: string; gateway: Gateway; amount: number; expires: number;
  walkIn?: boolean; orderCode?: number; providerId?: string; url?: string; status: 'PENDING' | 'PAID' | 'REVIEW' | 'CLOSED';
  externalReference?: string; returnUrl: string;
};
const intents = () => workspaceAttribute('aurelia/payments', () => new Map<string, Intent>());
const stripe = () => process.env.AURELIA_STRIPE_SECRET?.trim() && process.env.AURELIA_STRIPE_WEBHOOK_SECRET?.trim()
  ? { secret: process.env.AURELIA_STRIPE_SECRET.trim(), webhook: process.env.AURELIA_STRIPE_WEBHOOK_SECRET.trim() } : undefined;
const payos = () => {
  const client = process.env.AURELIA_PAYOS_CLIENT_ID?.trim(), secret = process.env.AURELIA_PAYOS_API_KEY?.trim(), checksum = process.env.AURELIA_PAYOS_CHECKSUM_KEY?.trim();
  return client && secret && checksum ? { client, secret, checksum } : undefined;
};
function returnUrl() {
  try {
    const url = new URL(process.env.AURELIA_PUBLIC_ORIGIN ?? '');
    if (!url.username && !url.password && (url.protocol === 'https:' ||
      (process.env.NODE_ENV !== 'production' && url.hostname === 'localhost' && url.protocol === 'http:'))) return url.origin + '/aurelia-saigon#bookings';
  } catch { /* Hand-off is enabled only for a configured guest site. */ }
}
const momo = () => {
  const partnerCode = process.env.AURELIA_MOMO_PARTNER_CODE?.trim(), accessKey = process.env.AURELIA_MOMO_ACCESS_KEY?.trim();
  const secret = process.env.AURELIA_MOMO_SECRET_KEY?.trim();
  if (!partnerCode || !accessKey || !secret || aureliaDemoEnabled() || process.env.MAISONAN_RUNTIME_PROFILE === 'online-demo') return;
  if (process.env.NODE_ENV === 'production' && process.env.AURELIA_MOMO_LIVE !== '1') return;
  const host = process.env.NODE_ENV === 'production' ? 'payment.momo.vn' : 'test-payment.momo.vn';
  return { partnerCode, accessKey, secret, host };
};
export const availableGateways = () => {
  const online = !aureliaDemoEnabled() && !!returnUrl() && process.env.MAISONAN_RUNTIME_PROFILE !== 'online-demo';
  return { card: online && !!stripe(), vietqr: online && !!payos(), bank: !!receivingBank(),
    momo: online && !!momo(), momoTest: online && momo()?.host === 'test-payment.momo.vn' };
};
const sign = (key: string, body: string) => createHmac('sha256', key).update(body).digest('hex');
const safeSign = (signature: unknown, expected: string) => typeof signature === 'string' && /^[a-f0-9]{64}$/i.test(signature) &&
  timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
const payosString = (body: Record<string, unknown>) => Object.keys(body).sort().map((key) => {
  const value = body[key];
  return key + '=' + (value == null || value === 'null' || value === 'undefined' ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value));
}).join('&');
const timeout = () => ({ signal: AbortSignal.timeout(8000), redirect: 'error' as const });
const payload = (response: Response) => response.json() as Promise<Record<string, unknown>>;
const payosHeaders = (config: NonNullable<ReturnType<typeof payos>>) => ({
  'Content-Type': 'application/json', 'x-client-id': config.client, 'x-api-key': config.secret,
});

function safeCheckout(raw: unknown, gateway: Gateway) {
  try {
    const url = new URL(typeof raw === 'string' ? raw : '');
    const host = gateway === 'CARD' ? 'checkout.stripe.com' : gateway === 'MOMO' ? momo()?.host : 'pay.payos.vn';
    if (url.protocol === 'https:' && url.host === host && !url.username && !url.password) return url.href;
  } catch { /* fail closed for unexpected destinations */ }
  throw new ValidationError('Không thể mở cổng thanh toán.');
}

async function getGatewayLink(intent: Intent) {
  if (intent.gateway === 'MOMO') {
    const config = momo();
    if (!config) throw new ValidationError('MoMo chưa sẵn sàng.');
    const { partnerCode, accessKey, secret, host } = config;
    const redirectUrl = intent.returnUrl;
    const ipnUrl = new URL('/api/aurelia/webhooks/momo', redirectUrl).href;
    const params = { amount: intent.amount, extraData: '', ipnUrl, orderId: intent.id, orderInfo: 'Aurelia Grand Saigon',
      partnerCode, redirectUrl, requestId: intent.id, requestType: 'captureWallet' };
    const signature = sign(secret, payosString({ accessKey, ...params }));
    const response = await fetch('https://' + host + '/v2/gateway/api/create', {
      ...timeout(), method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...params, signature, lang: 'vi', autoCapture: true, orderExpireTime: 30 })
    });
    const data = await payload(response);
    if (!response.ok || data.resultCode !== 0 || data.partnerCode !== partnerCode || data.orderId !== intent.id ||
      data.requestId !== intent.id || data.amount !== intent.amount) throw new ValidationError('MoMo chưa thể tạo phiên thanh toán.');
    return { id: intent.id, url: safeCheckout(data.payUrl, 'MOMO'), expires: intent.expires };
  }
  if (intent.gateway === 'CARD') {
    const config = stripe();
    if (!config) throw new ValidationError('Kênh thẻ chưa sẵn sàng.');
    const body = new URLSearchParams({ mode: 'payment', 'payment_method_types[0]': 'card', success_url: intent.returnUrl, cancel_url: intent.returnUrl,
      'line_items[0][quantity]': '1', 'line_items[0][price_data][unit_amount]': String(intent.amount),
      'line_items[0][price_data][currency]': 'vnd', 'line_items[0][price_data][product_data][name]': 'Aurelia Grand Saigon',
      'metadata[aurelia_intent]': intent.id, client_reference_id: intent.id });
    if (intent.walkIn) body.set('expires_at', String(Math.floor(intent.expires / 1000)));
    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', { ...timeout(), method: 'POST', body,
      headers: { Authorization: 'Bearer ' + config.secret, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': intent.id } });
    const result = await payload(response);
    if (!response.ok || typeof result.id !== 'string') throw new ValidationError('Cổng thẻ hiện không thể tạo phiên thanh toán.');
    return { id: result.id, url: safeCheckout(result.url, 'CARD'), expires: typeof result.expires_at === 'number' ? result.expires_at * 1000 : intent.expires };
  }
  const config = payos();
  if (!config || !intent.orderCode) throw new ValidationError('Kênh VietQR chưa sẵn sàng.');
  const params = { orderCode: intent.orderCode, amount: intent.amount, description: 'AURELIA', returnUrl: intent.returnUrl, cancelUrl: intent.returnUrl };
  const response = await fetch('https://api-merchant.payos.vn/v2/payment-requests', { ...timeout(), method: 'POST', headers: payosHeaders(config),
    body: JSON.stringify({ ...params, expiredAt: Math.floor(intent.expires / 1000), signature: sign(config.checksum, payosString(params)) }) });
  const result = await payload(response);
  const data = result.data as Record<string, unknown> | undefined;
  if (!response.ok || result.code !== '00' || !data || typeof data.paymentLinkId !== 'string' || data.orderCode !== intent.orderCode || data.amount !== intent.amount) {
    throw new ValidationError('VietQR hiện không thể tạo phiên thanh toán.');
  }
  return { id: data.paymentLinkId, url: safeCheckout(data.checkoutUrl, 'VIETQR'), expires: intent.expires };
}

const opening = new Map<string, Promise<Awaited<ReturnType<typeof getGatewayLink>>>>();
function gatewayLink(intent: Intent) {
  let work = opening.get(intent.id);
  if (!work) {
    work = getGatewayLink(intent).finally(() => opening.delete(intent.id));
    opening.set(intent.id, work);
  }
  return work;
}

export function bankInstructions(token: string | undefined, input: BusinessInput) {
  const bank = receivingBank();
  const folio = guestFolio(aureliaSite(),token,input);
  if (!bank || folio.status !== 'OPEN' || folio.currency !== 'VND' ||
      (!bank.demo && walkInOrders().get(folio.id)?.state === 'HELD') ||
      [...intents().values()].some(row => row.folioId === folio.id && row.status === 'PENDING' && row.expires > Date.now())) {
    throw new ValidationError('Chuyển khoản chưa khả dụng cho hóa đơn này.');
  }
  return bankSlip(bank, folio.balance, folio.folioNumber);
}

export async function checkout(token: string | undefined, input: BusinessInput) {
  const method = choice(input, 'gateway', ['CARD', 'VIETQR', 'MOMO'] as const);
  const callback = returnUrl();
  const methods = availableGateways();
  if (!callback || !({ CARD: methods.card, VIETQR: methods.vietqr, MOMO: methods.momo })[method]) throw new ValidationError('Phương thức thanh toán này hiện chưa khả dụng.');
  const intent = await runWorkspace(undefined, async () => {
    const site = aureliaSite();
    if (aureliaDemoEnabled()) throw new ValidationError('Môi trường thử nghiệm chỉ hỗ trợ thanh toán thử.');
    const folio = guestFolio(site, token, input);
    if (folio.currency !== 'VND') throw new ValidationError('Chỉ hỗ trợ thanh toán bằng VNĐ.');
    if (input.amount !== undefined && input.amount !== folio.balance) throw new ValidationError('Số dư đã thay đổi. Vui lòng kiểm tra lại.');
    if (folio.status !== 'OPEN' || folio.balance <= 0 || !Number.isSafeInteger(folio.balance)) throw new ValidationError('Hóa đơn không còn khoản cần thanh toán.');
    const state = intents();
    const current = [...state.values()].find((row) => row.folioId === folio.id && row.status === 'PENDING' && row.expires > Date.now());
    if (current && (current.gateway !== method || current.amount !== folio.balance)) throw new ValidationError('Hóa đơn đang có một phiên thanh toán chờ xử lý.');
    if (current) return current;
    const used = new Set([...state.values()].map((row) => row.orderCode));
    let orderCode: number | undefined;
    if (method === 'VIETQR') do { orderCode = randomInt(1_000_000_000, 9_999_999_999); } while (used.has(orderCode));
    const walkIn = walkInOrders().get(folio.id)?.state === 'HELD';
    const item: Intent = { id: randomUUID(), propertyId: site.id, folioId: folio.id, gateway: method, amount: folio.balance,
      walkIn, orderCode, expires: Date.now() + (method === 'CARD' ? (walkIn ? 32 * 60_000 : 24 * 3600000) : 30 * 60_000),
      status: 'PENDING', returnUrl: callback };
    if (walkIn) extendWalkInHold(folio.id, item.expires);
    state.set(item.id, item);
    return item;
  });
  if (intent.url) return { url: intent.url };
  let link: Awaited<ReturnType<typeof getGatewayLink>>;
  try { link = await gatewayLink(intent); }
  catch (err) { throw err instanceof ValidationError ? err : new ValidationError('Hiện chưa thể kết nối cổng thanh toán. Vui lòng thử lại.'); }
  return runWorkspace(undefined, async () => {
    const current = intents().get(intent.id)!;
    if (current.status !== 'PENDING') throw new ValidationError('Phiên thanh toán đã được xử lý.');
    current.providerId = link.id;
    current.url = link.url;
    current.expires = link.expires;
    if (current.walkIn) extendWalkInHold(current.folioId, link.expires);
    return { url: current.url };
  });
}

export class InvalidPaymentProof extends Error {}

async function settle(gateway: Gateway, order: string | number, providerId: string, amount: number, currency: string, reference: string) {
  return runWorkspace(undefined, async () => {
    const site = aureliaSite();
    const state = intents();
    const found = gateway !== 'VIETQR' ? state.get(String(order)) : [...state.values()].find((item) => item.orderCode === order);
    if (!found || found.gateway !== gateway || found.propertyId !== site.id || (found.providerId && found.providerId !== providerId)) return;
    if (found.status === 'PAID' || found.status === 'REVIEW') return;
    if (amount !== found.amount || currency.toUpperCase() !== 'VND') throw new InvalidPaymentProof('Payment confirmation does not match the amount.');
    found.providerId = providerId;
    found.externalReference = reference;
    const folio = repo.findFolioById(found.folioId);
    if (!folio || folio.status !== 'OPEN' || folio.balance < found.amount) {
      found.status = 'REVIEW';
      notifyAurelia(site, 'REVENUE', 'Thanh toán trực tuyến cần đối soát', reference + ' · Số dư Folio đã thay đổi.');
    } else {
      operationsService.postFolioPayment(aureliaScope(site), folio.id, { amount: found.amount, method: gateway === 'CARD' ? 'CARD' : 'QR_PAY',
        referenceNo: 'AUR-' + gateway + '-' + reference.slice(0, 64) });
      if (folio.provisional) {
        const reservation = repo.findReservationById(folio.reservationId);
        if (reservation) reservation.paidAmount = folio.totalPayments - folio.totalRefunds;
      }
      found.status = 'PAID';
      notifyAurelia(site, 'REVENUE', 'Đã nhận thanh toán trực tuyến', folio.folioNumber);
    }
    return site.id;
  });
}

export async function momoNotification(data: BusinessInput) {
  const config = momo();
  if (!config || data.partnerCode !== config.partnerCode || typeof data.orderId !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(data.orderId) || data.requestId !== data.orderId ||
    typeof data.amount !== 'number' || !Number.isSafeInteger(data.amount) || !Number.isSafeInteger(data.transId) ||
    !Number.isSafeInteger(data.responseTime) || !Number.isSafeInteger(data.resultCode) ||
    data.extraData !== '' || data.orderInfo !== 'Aurelia Grand Saigon' ||
    !['message','orderType','payType'].every(k => typeof data[k] === 'string' && !(data[k] as string).includes('&'))) {
    throw new InvalidPaymentProof('Invalid MoMo notification.');
  }
  const keys = ['amount','extraData','message','orderId','orderInfo','orderType','partnerCode','payType','requestId','responseTime','resultCode','transId'];
  const raw = 'accessKey=' + config.accessKey + keys.map(key => '&' + key + '=' + data[key]).join('');
  if (!safeSign(data.signature, sign(config.secret, raw))) throw new InvalidPaymentProof('Invalid MoMo signature.');
  if (data.resultCode !== 0) return;
  return settle('MOMO', data.orderId, data.orderId, data.amount, 'VND', String(data.transId));
}

export async function stripeNotification(raw: Buffer, signature: string | undefined) {
  const config = stripe();
  const pairs = signature?.split(',').map((pair) => pair.split('=')) ?? [];
  const time = Number(pairs.find(([key]) => key === 't')?.[1]);
  if (!config || !Number.isSafeInteger(time) || Math.abs(Date.now() / 1000 - time) > 300 ||
    !pairs.some(([key, value]) => key === 'v1' && safeSign(value, sign(config.webhook, time + '.' + raw.toString('utf8'))))) {
    throw new InvalidPaymentProof('Invalid Stripe signature.');
  }
  const body = JSON.parse(raw.toString()) as { type?: string; data?: { object?: Record<string, unknown> } };
  const session = body.data?.object;
  if (!session || !['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(body.type ?? '') || session.payment_status !== 'paid') return;
  const intent = (session.metadata as { aurelia_intent?: string } | undefined)?.aurelia_intent;
  if (intent && intent === session.client_reference_id && typeof session.id === 'string' && typeof session.amount_total === 'number' && typeof session.currency === 'string') {
    return settle('CARD', intent, session.id, session.amount_total, session.currency, session.id);
  }
}
export async function payosNotification(input: BusinessInput) {
  const config = payos();
  const body = input.data as Record<string, unknown> | undefined;
  if (!config || !body || typeof body !== 'object' || Array.isArray(body) || !safeSign(input.signature, sign(config.checksum, payosString(body)))) {
    throw new InvalidPaymentProof('Invalid PayOS signature.');
  }
  if (input.code !== '00' || input.success !== true || body.code !== '00' || typeof body.paymentLinkId !== 'string' ||
    typeof body.orderCode !== 'number' || !Number.isSafeInteger(body.orderCode)) return;
  const exists = await runWorkspace(undefined, async () => [...intents().values()].some((row) => row.gateway === 'VIETQR' && row.orderCode === body.orderCode && row.status === 'PENDING'));
  if (!exists) return;
  const response = await fetch('https://api-merchant.payos.vn/v2/payment-requests/' + body.orderCode, { ...timeout(), headers: payosHeaders(config) });
  const result = await payload(response);
  if (!response.ok || result.code !== '00') throw new Error('PayOS verification unavailable.');
  const paid = result.data as Record<string, unknown> | undefined;
  if (paid?.status === 'PAID' && paid.id === body.paymentLinkId && paid.orderCode === body.orderCode && typeof paid.amountPaid === 'number' && paid.amountRemaining === 0) {
    return settle('VIETQR', body.orderCode, body.paymentLinkId, paid.amountPaid, String(body.currency ?? ''), String(body.reference ?? paid.id));
  }
}

