import cors from 'cors';
import type { RequestHandler } from 'express';

export function configureFrontendOrigins(value = process.env.MAISONAN_FRONTEND_ORIGINS) {
  const configured = value?.split(',').map((entry) => entry.trim()).filter(Boolean) ?? [];
  const defaults = process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173'];
  const origins = new Set([...defaults, ...configured].map((entry) => {
    const url = new URL(entry);
    if (entry !== url.origin || !['https:', 'http:'].includes(url.protocol) || (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')) {
      throw new Error('MAISONAN_FRONTEND_ORIGINS must contain exact frontend origins, with HTTPS in production');
    }
    return url.origin;
  }));
  const enforce: RequestHandler = (req, res, next) => {
    const origin = req.header('origin');
    if (origin && !origins.has(origin)) {
      res.status(403).json({ error: 'Yêu cầu cần được gửi từ ứng dụng Aurelia Grand Saigon.' });
      return;
    }
    next();
  };
  return [enforce, cors({
    origin: (origin, respond) => respond(null, Boolean(origin && origins.has(origin))),
    credentials: true, methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-MaisonAn-Request'], maxAge: 600,
  })];
}

