import { randomUUID } from 'node:crypto';
import express, { Router, type Express, type Request, type Response } from 'express';
import { aureliaAccess, aureliaDemoEnabled, aureliaScope, aureliaSite, RegistrationError } from '../../application/services/aureliaAccess';
import { registrationDemoCode, isLocalAuditDemo } from '../../runtime';
import { aureliaCatalog, bookExperience, bookRoom, guestFolio, leaveAureliaFeedback, myAurelia, myGuestRequests, notifyAurelia, quoteRoom, releaseExpiredWalkIns, requestInvoice, returnOffer } from '../../application/services/aureliaBooking';
import { availableGateways, bankInstructions, checkout, InvalidPaymentProof, momoNotification, payosNotification, stripeNotification } from '../../application/services/aureliaPayments';
import { choice, optionalField, type BusinessInput } from '../../application/services/businessValidation';
import { conciergeService } from '../../application/services/conciergeService';
import { experienceService } from '../../application/services/experienceService';
import { aureliaRoomExperience, requestAureliaRoomService } from '../../application/services/aureliaRoomExperience';
import { experienceState } from '../../application/services/experienceState';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { NotFoundError, operationsService, ValidationError } from '../../application/services/operationsService';
import { isLanguage, languages } from '../../domain/entities/language';
import { runWorkspace } from '../../dataAccess/prisma/workspaceStore';
import { issuanceFor } from '../../application/services/billingState';
import { readIssuerPdf } from '../../application/services/taxInvoiceService';
import { protectMutation } from '../../routes/auth';
import { confirmGuestRequest } from '../../application/services/guestRequestTasks';
import { publishServiceEvent } from './serviceEvents';
import { needsWalkInPayment } from '../../application/services/walkInStore';

export const aureliaRouter = Router();
export const aureliaPublicRouter = Router();
const cookie = 'aurelia_guest';
const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/api/aurelia' };
const input = (req: Request): BusinessInput => req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
const token = (req: Request) => req.header('cookie')?.match(/(?:^|;\s*)aurelia_guest=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
const visits = new Map<string, { expires: number; count: number }>();
const language = (data: BusinessInput) => isLanguage(data.language) ? data.language : 'vi';
const changed = (res: Response, propertyId: string) => res.once('finish', () => {
  if (res.statusCode < 300) publishServiceEvent(propertyId);
});
function limit(req: Request) {
  if (req.method === 'GET' || req.path.includes('/webhooks/')) return true;
  const now = Date.now();
  if (visits.size >= 5000) for (const [key, value] of visits) if (value.expires <= now) visits.delete(key);
  if (visits.size >= 5000) return false;
  const key = (req.ip ?? '') + '/' + req.path;
  const row = visits.get(key);
  const item = row && row.expires > now ? row : { expires: now + 600000, count: 0 };
  visits.set(key, item);
  // Allow the isolated workbook's 15 guests to sign in from one QA workstation.
  if (req.path === '/login' && process.env.MAISONAN_AUDIT_RUN === 'v6' && isLocalAuditDemo()) return ++item.count <= 45;
  return ++item.count <= (/login|register|verify|lookup|walk-in|password/.test(req.path) ? 8 : 60);
}
function run(handler: (req: Request, res: Response) => unknown) {
  return async (req: Request, res: Response) => {
    if (!limit(req)) { res.status(429).json({ error: 'Vui lòng thử lại sau ít phút.' }); return; }
    try { res.set('Cache-Control', 'no-store').json(await handler(req, res)); }
    catch (error) {
      const status = error instanceof InvalidPaymentProof || error instanceof SyntaxError || error instanceof ValidationError ? 400 :
        error instanceof NotFoundError ? 404 : 500;
      if (status === 500) console.error('Aurelia portal request failed', error instanceof Error ? error.name : 'UnknownError');
      res.status(status).json({ error: status === 500 ? 'Yêu cầu chưa thể hoàn tất.' : (error as Error).message,
        ...(error instanceof RegistrationError ? { reason: error.reason } : {}) });
    }
  };
}
if (process.env.NODE_ENV !== 'production') {
  aureliaPublicRouter.get('/demo-customers', run(() => aureliaAccess.demoCustomers(aureliaSite())));
}
function requireWalkInPayment(site: ReturnType<typeof aureliaSite>, session: string | undefined) {
  const methods = availableGateways();
  if (!methods.card && !methods.vietqr && !methods.momo && !aureliaAccess.isDemoSession(site, session)) {
    throw new ValidationError('Thanh toán trực tuyến hiện chưa khả dụng. Vui lòng liên hệ Lễ tân.');
  }
}
aureliaRouter.get('/catalog', run(() => ({ ...aureliaCatalog(aureliaSite()), payments: availableGateways(), demo: aureliaDemoEnabled(),
  demoRegistration: Boolean(registrationDemoCode()), registrationAvailable: aureliaAccess.registrationAvailable() })));
aureliaRouter.get('/me', run((req) => aureliaAccess.me(aureliaSite(), token(req))));
aureliaRouter.get('/room-experience', run((req) => aureliaRoomExperience(aureliaSite(), token(req))));
aureliaRouter.post('/room-experience', run((req, res) => {
  const site = aureliaSite();
  const result = requestAureliaRoomService(site, token(req), input(req));
  if (!result.existing) changed(res, site.id);
  return result;
}));
aureliaRouter.get('/bookings', run((req) => myAurelia(aureliaSite(), token(req))));
aureliaRouter.get('/feedback', run((req) => myGuestRequests(aureliaSite(), token(req))));
aureliaRouter.get('/experiences', run((req) => {
  const site = aureliaSite();
  releaseExpiredWalkIns(site);
  return experienceService.availability(site, String(req.query.day ?? ''));
}));
aureliaRouter.post('/walk-in/session', run((req, res) => {
  const site = aureliaSite();
  const { token: issued, ...guest } = aureliaAccess.startWalkIn(site, token(req), input(req), language(input(req)));
  if (issued) res.cookie(cookie, issued, { ...cookieOptions, maxAge: 12 * 3600000 });
  return guest;
}));
aureliaRouter.post('/register', run((req) => aureliaAccess.register(aureliaSite(), input(req), language(input(req)))));
aureliaRouter.post('/register/resend', run((req) => aureliaAccess.resendRegistration(aureliaSite(), input(req))));
aureliaRouter.post('/register/cancel', run((req) => aureliaAccess.cancelRegistration(aureliaSite(), input(req))));
aureliaRouter.post('/lookup', run((req) => aureliaAccess.lookup(aureliaSite(), input(req), language(input(req)))));
aureliaRouter.post('/verify', run((req, res) => {
  const site = aureliaSite();
  const result = aureliaAccess.verify(site, input(req));
  if (!result) return { verified: false };
  aureliaAccess.logout(token(req));
  res.cookie(cookie, result.token, { ...cookieOptions, maxAge: result.account ? 12 * 3600000 : 900000 });
  if (result.account) changed(res, site.id);
  return { verified: true, account: result.account };
}));
aureliaRouter.post('/login', run(async (req, res) => {
  const result = await aureliaAccess.login(aureliaSite(), input(req));
  if (!result) return { verified: false };
  aureliaAccess.logout(token(req));
  res.cookie(cookie, result.token, { ...cookieOptions, maxAge: 12 * 3600000 });
  return { verified: true };
}));
aureliaRouter.post('/bank-instructions', run(req => bankInstructions(token(req),input(req))));
aureliaRouter.post('/demo-payment', run((req, res) => {
  const site = aureliaSite(), session = token(req);
  if (!aureliaAccess.isDemoSession(site, session)) throw new NotFoundError('Thanh toán thử hiện không khả dụng.');
  const folio = guestFolio(site, session, input(req));
  const data = input(req);
  const channel = data.gateway === undefined ? 'CARD' : choice(data, 'gateway', ['CARD','VIETQR','MOMO','DIRECT','BANK'] as const);
  const method = ({CARD:'CARD', VIETQR:'QR_PAY', MOMO:'QR_PAY', DIRECT:'CASH', BANK:'BANK_TRANSFER'} as const)[channel];
  if (folio.status === 'OPEN' && folio.balance > 0) {
    if (data.amount !== undefined && data.amount !== folio.balance) throw new ValidationError('Số dư đã thay đổi. Vui lòng kiểm tra lại.');
    operationsService.postFolioPayment(aureliaScope(site), folio.id, { amount: folio.balance, method,
      referenceNo: 'AUR-DEMO-' + channel + '-' + folio.id });
    changed(res, site.id);
  }
  return { confirmed: folio.balance <= 0 && folio.totalPayments > 0 };
}));
aureliaRouter.post('/logout', run((req, res) => {
  res.clearCookie(cookie, cookieOptions);
  return aureliaAccess.logout(token(req));
}));
aureliaRouter.post('/profile', run((req, res) => {
  const site = aureliaSite();
  const result = aureliaAccess.profile(site, token(req), input(req), language(input(req)));
  changed(res, site.id);
  return result;
}));
aureliaRouter.post('/password/change', run(async (req, res) => {
  const result = await aureliaAccess.changePassword(aureliaSite(), token(req), input(req));
  res.clearCookie(cookie, cookieOptions);
  return result;
}));
if (process.env.NODE_ENV !== 'production') aureliaRouter.post('/password/reset', run(async (req, res) => {
  const result = await aureliaAccess.resetPassword(aureliaSite(), input(req));
  res.clearCookie(cookie, cookieOptions);
  return result;
}));
aureliaRouter.post('/rooms/quote', run((req) => quoteRoom(aureliaSite(), input(req))));
aureliaRouter.post('/rooms/book', run((req, res) => {
  const site = aureliaSite();
  const session = token(req), guest = aureliaAccess.bookingGuest(site, session);
  const walkIn = Boolean(aureliaAccess.session(site, session)?.checkoutGuest) || needsWalkInPayment(guest.id);
  if (walkIn) requireWalkInPayment(site, session);
  const { created, ...result } = bookRoom(site, guest, input(req), walkIn);
  if (created && !result.awaitingPayment) changed(res, site.id);
  return result;
}));
aureliaRouter.post('/experiences/book', run((req, res) => {
  const site = aureliaSite();
  const session = token(req), guest = aureliaAccess.bookingGuest(site, session);
  const walkIn = Boolean(aureliaAccess.session(site, session)?.checkoutGuest) || needsWalkInPayment(guest.id);
  if (walkIn) requireWalkInPayment(site, session);
  const { created, service: _service, ...result } = bookExperience(site, guest, input(req), walkIn);
  if (created && !result.awaitingPayment) changed(res, site.id);
  return result;
}));
aureliaRouter.post('/invoices', run((req, res) => {
  const site = aureliaSite();
  const result = requestInvoice(site, token(req), input(req));
  changed(res, site.id);
  return result;
}));
aureliaRouter.post('/feedback', run((req, res) => {
  const site = aureliaSite();
  const result = leaveAureliaFeedback(site, token(req), input(req));
  changed(res, site.id);
  return result;
}));
aureliaRouter.post('/chat', run((req) => {
  const site = aureliaSite(), body = input(req), user = aureliaAccess.me(site, token(req)), lng = language(body);
  const guest = user ? aureliaAccess.guest(site, token(req)) : undefined;
  const service = conciergeService.chat({ ...body, propertyId: site.id }, lng, undefined, guest);
  const message = String(body.message ?? '').toLowerCase();
  const room = /phòng|phong|room|chambre|客室|객실|客房/.test(message);
  const bookingCode = message.match(/\b(?:aur|lux)-[a-z0-9-]{4,40}\b/i)?.[0].toUpperCase();
  const folio = Boolean(bookingCode) || /hóa đơn|hoa don|bill|invoice|facture|請求|청구|账单|发票/.test(message);
  const folioReply = ['Dạ, em có thể giúp anh/chị tra cứu hóa đơn.', 'I can help you find your bill.', 'Je peux vous aider à retrouver votre facture.',
    'お支払い明細をご案内いたします。', '결제 내역을 찾아드릴게요.', '我可以帮助您查询账单。'][languages.indexOf(lng)];
  const verified = !guest && aureliaAccess.session(site, token(req));
  const reference = verified && verified.bookingId ? repo.findReservationById(verified.bookingId) : undefined;
  const welcome = ['Dạ, em chào anh/chị ', 'Welcome, ', 'Bienvenue, ', 'ようこそ、', '환영합니다, ', '欢迎您，'][languages.indexOf(lng)];
  const greeting = reference && !message ? welcome + reference.guestName + '. ' + service.answer : service.answer;
  return { ...service, answer: folio ? folioReply : greeting, bookingCode,
    action: folio ? 'BILL' : 'action' in service ? service.action : room ? 'ROOM' : undefined,
    offer: guest ? returnOffer(site, guest, lng) : undefined };
}));
aureliaRouter.post('/service-requests/:id/confirm', run(async (req, res) => {
  const site = aureliaSite(), guest = aureliaAccess.guest(site, token(req));
  const result = await confirmGuestRequest(site, guest.id, String(req.params.id));
  changed(res, site.id);
  return result;
}));
aureliaRouter.post('/chat/support', run((req, res) => {
  const site = aureliaSite(), guest = aureliaAccess.guest(site, token(req));
  const message = optionalField(input(req), 'message', 500);
  const requests = experienceState().requests;
  if (!message || requests.filter((row) => row.guestId === guest.id && !row.resolvedAt).length >= 5) throw new ValidationError('Vui lòng kiểm tra các yêu cầu đang được xử lý.');
  const row = { id: randomUUID(), propertyId: site.id, guestId: guest.id, message, createdAt: new Date().toISOString() };
  requests.unshift(row);
  notifyAurelia(site, 'CHECKOUT', 'Concierge có yêu cầu hỗ trợ', 'Mở mục Phản hồi khách hàng để tiếp nhận.');
  changed(res, site.id);
  return { reference: row.id.slice(0, 8).toUpperCase() };
}));
export function mountAureliaWebhooks(app: Express) {
  app.post('/api/aurelia/webhooks/momo', express.json({ limit: '32kb' }), async (req, res) => {
    try {
      const propertyId = await momoNotification(input(req));
      if (propertyId) changed(res, propertyId);
      res.status(204).end();
    } catch (error) {
      res.status(error instanceof InvalidPaymentProof ? 400 : 500).end();
    }
  });
  app.post('/api/aurelia/webhooks/stripe', express.raw({ type: 'application/json', limit: '96kb' }), run(async (req, res) => {
    if (!Buffer.isBuffer(req.body)) throw new InvalidPaymentProof('Unrecognized payment payload.');
    const propertyId = await stripeNotification(req.body, req.header('stripe-signature'));
    if (propertyId) changed(res, propertyId);
    return { received: true };
  }));
  app.post('/api/aurelia/webhooks/payos', express.json({ limit: '96kb' }), run(async (req, res) => {
    const propertyId = await payosNotification(input(req));
    if (propertyId) changed(res, propertyId);
    return { received: true };
  }));
}
export function mountAureliaCheckout(app: Express) {
  app.get('/api/aurelia/invoices/:folioId/pdf', async (req, res, next) => {
    try {
      const receipt = await runWorkspace(undefined, async () => {
        const folio = guestFolio(aureliaSite(), token(req), { folioId: req.params.folioId });
        if (folio.balance > 0 || folio.totalPayments <= 0) throw new NotFoundError('Hóa đơn chỉ hiển thị sau thanh toán.');
        const receipt = issuanceFor(folio.id)?.receipt;
        if (!receipt?.pdfUrl) throw new NotFoundError('Tệp PDF chưa sẵn sàng.');
        return receipt;
      });
      const pdf = await readIssuerPdf(receipt);
      const name = ('Aurelia-' + receipt.series + '-' + receipt.number).replace(/[^a-zA-Z0-9-]/g, '');
      res.set('Cache-Control', 'no-store').attachment(name + '.pdf').type('application/pdf').send(pdf);
    } catch (error) {
      if (error instanceof NotFoundError) res.status(404).json({ error: error.message });
      else if (error instanceof ValidationError) res.status(400).json({ error: error.message });
      else next(error);
    }
  });
  app.post('/api/aurelia/checkout', protectMutation, run((req) => checkout(token(req), input(req))));
}

