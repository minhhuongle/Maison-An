import { Request, Response, Router } from 'express';
import { conciergeService } from '../../application/services/conciergeService';
import { BusinessInput } from '../../application/services/businessValidation';
import { NotFoundError, ValidationError } from '../../application/services/operationsService';
import { pulseService } from '../../application/services/pulseService';
import { isLanguage } from '../../domain/entities/language';
import { touchpointService } from '../../application/services/touchpointService';
import { publishServiceEvent } from './serviceEvents';

const cookieKey = 'maisonan_guest';
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/api/guest' };
const visits = new Map<string, { expires: number; count: number }>();
export const guestRouter = Router();
function input(req: Request): BusinessInput {
  return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
}
function token(req: Request) {
  const cookie = req.header('cookie')?.match(/(?:^|;\s*)maisonan_guest=([A-Za-z0-9_-]{43})(?:;|$)/);
  return cookie?.[1];
}
function handler(action: (req: Request, res: Response) => unknown) {
  return async (req: Request, res: Response) => {
    try {
      if (req.method !== 'GET') {
        const now = Date.now();
        if (visits.size >= 5000) for (const [key, item] of visits) if (item.expires <= now) visits.delete(key);
        if (visits.size >= 5000) { res.status(429).json({ error: 'Vui lòng thử lại sau.' }); return; }
        const ip = req.ip ?? '';
        const key = ip + '/' + req.path;
        const entry = visits.get(key);
        const counter = entry && entry.expires > now ? entry : { expires: now + 600000, count: 0 };
        visits.set(key, counter);
        if (++counter.count > (req.path === '/challenge' ? 8 : 60)) { res.status(429).json({ error: 'Vui lòng thử lại sau.' }); return; }
      }
      res.json(await action(req, res));
    } catch (error) {
      const status = error instanceof ValidationError ? 400 : error instanceof NotFoundError ? 404 : 500;
      if (status === 500) console.error('Guest portal:', error instanceof Error ? error.name : 'unknown');
      res.status(status).json({ error: status === 500 ? 'Cổng khách hàng chưa thể xử lý yêu cầu.' : (error as Error).message });
    }
  };
}
guestRouter.get('/touchpoint', handler((req) => touchpointService.publicView(req.query.token)));
guestRouter.post('/touchpoint/request', handler((req, res) => {
  const row = touchpointService.request(input(req));
  res.once('finish', () => { if (res.statusCode < 300) publishServiceEvent(row.propertyId); });
  return { reference: row.id.slice(0, 8).toUpperCase(), dueAt: row.dueAt };
}));
guestRouter.get('/session', handler((req) => conciergeService.current(String(req.query.propertyId ?? ''), token(req))));
guestRouter.get('/catalog', handler(() => conciergeService.catalog()));
guestRouter.get('/availability', handler((req) => conciergeService.availability(req.query)));
guestRouter.post('/challenge', handler((req) => {
  const body = input(req);
  return conciergeService.begin(body, isLanguage(body.language) ? body.language : 'vi');
}));
guestRouter.post('/verify', handler((req, res) => {
  const session = conciergeService.verify(input(req));
  if (!session) return { verified: false };
  res.cookie(cookieKey, session.token, { ...cookieOptions, maxAge: 12 * 3600000 });
  return { verified: true, name: session.name, offer: session.offer };
}));
guestRouter.post('/signout', handler((req, res) => {
  const result = conciergeService.clear(token(req));
  res.clearCookie(cookieKey, cookieOptions);
  return result;
}));
guestRouter.post('/chat', handler((req) => {
  const body = input(req);
  return conciergeService.chat(body, isLanguage(body.language) ? body.language : 'vi', token(req));
}));
guestRouter.post('/booking', handler((req) => conciergeService.book(input(req), token(req))));
guestRouter.post('/support', handler((req) => conciergeService.request(input(req), token(req))));
guestRouter.get('/feedback', handler((req) => pulseService.survey(String(req.query.ticket ?? ''))));
guestRouter.post('/feedback', handler((req) => pulseService.respond(String(input(req).ticket ?? ''), input(req))));

