import './environment';
import express, { ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { apiRouter } from './presentation/routes/apiRouter';
import { authenticate, authRouter, initializeAuth, protectMutation } from './routes/auth';
import { runWorkspace } from './dataAccess/prisma/workspaceStore';
import { releaseExpiredWalkIns } from './application/services/aureliaBooking';
import { NotFoundError } from './application/services/operationsService';
import { transactionalWorkspace } from './presentation/middleware/workspaceMiddleware';
import { automationService } from './application/services/automationService';
import { integrationService } from './application/services/integrationService';
import { guestRouter } from './presentation/routes/guestRouter';
import { aureliaPublicRouter, aureliaRouter, mountAureliaCheckout, mountAureliaWebhooks } from './presentation/routes/aureliaRouter';
import { pulseService } from './application/services/pulseService';
import { startEveningCare } from './application/services/guestCareService';
import { startCabanaWeather } from './application/services/cabanaWeatherService';
import { accountRouter } from './routes/accounts';
import { prisma } from './dataAccess/prisma/client';

import { publishServiceEvent, serviceEvents } from './presentation/routes/serviceEvents';
import { configureFrontendOrigins } from './routes/frontendOrigin';
import { aureliaSite, initializeAureliaDemo } from './application/services/aureliaAccess';
import { invoiceRouter } from './presentation/routes/invoiceRouter';
import { auditDemoMarker, isLocalAuditDemo, registrationDemoCode, runtimeConfig, samplePasswordMarker } from './runtime';

const app = express();
const { port, serveFrontend } = runtimeConfig();
let closing = false;
if (process.env.AURELIA_TRUST_LOOPBACK_PROXY === '1') app.set('trust proxy', 'loopback');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' }, contentSecurityPolicy: {
  directives: { imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'], fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'] },
} }));
app.use('/api', ...configureFrontendOrigins());
mountAureliaWebhooks(app);
app.use(express.json({ limit: '128kb' }));
mountAureliaCheckout(app);
app.use('/api', protectMutation);
app.get('/api/v1/health', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  if (closing) { res.status(503).json({ status: 'NOT_READY' }); return; }
  try {
    await prisma.hotelGroup.findFirst({ select: { id: true } });
    res.json({ status: 'OK' });
  } catch {
    res.status(503).json({ status: 'NOT_READY' });
  }
});
app.use('/api/auth', authRouter);
app.use('/api/public', transactionalWorkspace(aureliaPublicRouter));
app.use('/api/aurelia', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, transactionalWorkspace(aureliaRouter));
app.use('/api/guest', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, transactionalWorkspace(guestRouter));
app.use('/api/v1/accounts', authenticate, accountRouter);
app.get('/api/v1/service-events', authenticate, serviceEvents);
app.use('/api/v1/tax-invoices', authenticate, (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, invoiceRouter);
app.use('/api/v1', authenticate, (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, transactionalWorkspace(apiRouter));
app.use('/api', (_req, res) => { res.status(404).json({ error: 'Không tìm thấy API.' }); });
if (serveFrontend) {
  const root = resolve(__dirname, '../../client/dist');
  const index = resolve(root, 'index.html');
  if (!existsSync(index) || !existsSync(resolve(root, 'aurelia-saigon/index.html'))) throw new Error('Build the frontend before starting Express');
  app.use(express.static(root, { redirect: false }));
  app.get('/aurelia-saigon', (_req, res) => res.sendFile(resolve(root, 'aurelia-saigon/index.html')));
  app.get(/^\/(?!api(?:\/|$))[^.]*$/, (_req, res) => res.sendFile(index));
}
const reportError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) { next(error); return; }
  if (error?.status === 400 || error?.status === 413) { res.status(error.status).json({ error: 'Dữ liệu gửi lên không hợp lệ.' }); return; }
  if (['P1008', 'P2028', 'P2034'].includes(error?.code)) {
    res.set('Retry-After', '1').status(503).json({ error: 'Cơ sở dữ liệu đang bận. Vui lòng kiểm tra trạng thái trước khi gửi lại.' });
    return;
  }
  console.error('Maison An request failed', error?.code ?? error?.name ?? 'unknown');
  res.status(500).json({ error: 'Aurelia Grand Saigon chưa thể hoàn tất yêu cầu.' });
};
app.use(reportError);

async function main() {
  await prisma.user.findFirst({ select: { tokenVersion: true } });
  const localAudit = isLocalAuditDemo();
  const markers = await prisma.workspaceState.findMany({ where: { namespace: { in: [auditDemoMarker, samplePasswordMarker] } }, select: { namespace: true } });
  const seededAudit = markers.some(({ namespace }) => namespace === auditDemoMarker);
  if ((registrationDemoCode() && !seededAudit) ||
      (markers.some(({ namespace }) => namespace === samplePasswordMarker) && !(localAudit && seededAudit))) {
    throw new Error('This configuration requires a seeded local audit SQLite database');
  }
  await initializeAuth();
  if (process.env.NODE_ENV !== 'production' && process.env.AURELIA_DEMO_MODE === '1' && process.env.MAISONAN_AUDIT_RUN !== 'v6') await initializeAureliaDemo();
  const ready = () => {
    integrationService.start();
    automationService.start();
    pulseService.start();
    startCabanaWeather();
    startEveningCare();
    setInterval(() => {
      void runWorkspace(undefined, async () => {
        const site = aureliaSite();
        return releaseExpiredWalkIns(site) ? site.id : undefined;
      }).then((propertyId) => { if (propertyId) publishServiceEvent(propertyId); }).catch((error: unknown) => {
        if (!(error instanceof NotFoundError)) console.error('Aurelia walk-in expiry could not complete');
      });
    }, 60_000).unref();
    console.log(`Maison An Backend listening on http://localhost:${port}`);
  };
  const host = process.env.MAISONAN_BIND_HOST;
  const server = host ? app.listen(port, host, ready) : app.listen(port, ready);
  server.on('error', (error) => { console.error(error.name); process.exitCode = 1; void prisma.$disconnect(); });
  function stop() {
    if (closing) return;
    closing = true;
    const deadline = setTimeout(() => server.closeAllConnections(), 8_000).unref();
    server.close(() => {
      clearTimeout(deadline);
      void prisma.$disconnect().finally(() => process.exit(process.exitCode ?? 0));
    });
  }
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; void prisma.$disconnect(); });

