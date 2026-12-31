import { hasPermission } from '../../domain/services/rbacPolicy';
import { readBuyer } from '../../application/services/billingBuyer';
import { paymentPreference } from '../../application/services/billingPayment';
import { Router, Request, RequestHandler, Response } from 'express';
import { dashboardService, ForbiddenError } from '../../application/services/dashboardService';
import {
  NotFoundError,
  operationsService,
  ValidationError,
} from '../../application/services/operationsService';
import { automationService } from '../../application/services/automationService';
import { teaCoverageService } from '../../application/services/teaCoverageService';
import { frontDeskCare } from '../../application/services/guestCareService';
import { workforceService } from '../../application/services/workforceService';
import { intelligenceRouter } from './intelligenceRouter';
import { authScopeMiddleware } from '../middleware/authScopeMiddleware';

import { handleBusinessRequest } from './businessActions';

export const apiRouter = Router();

apiRouter.use(authScopeMiddleware);
apiRouter.use((req,res,next)=>{
  const actor=req.maisonanScope!.user;
  const menus=actor.permissions?.filter(p=>p.startsWith('desk:'))??[];
  if (!menus.length) return next();
  const route=req.path.toLowerCase();
  const allowed=/^\/(context|dashboard|organization|workforce)(\/|$)/.test(route)
    || (menus.includes('desk:housekeeping') && /^\/operations\/(housekeeping-|maintenance-|room-block)/.test(route))
    || (menus.includes('desk:front-desk') && /^\/(reservations|rooms|operations\/(front-desk|reservations|reservations-workspace|rooms-rates)|business\/(guests|billing))(\/|$)/.test(route))
    || (menus.includes('desk:experiences') && /^\/business\/(experiences|services|touchpoints)(\/|$)/.test(route));
  if(!allowed){res.status(403).json({error:'Ngoài nhiệm vụ bộ phận.'});return;}
  next();
});

function requireAny(...permissions: string[]): RequestHandler {
  return (req, res, next) => {
    if (!permissions.some((permission) => hasPermission(req.maisonanScope!.user, permission))) {
      res.status(403).json({ error: 'Vai trò hiện tại không có quyền truy cập.' });
      return;
    }
    next();
  };
}
apiRouter.use('/operations', requireAny('operations:read'));
apiRouter.use('/operations', (req,res,next)=>{
  const actor=req.maisonanScope!.user;
  if (req.method!=='GET' && (!hasPermission(actor,'operations:write') ||
    (/^\/(rate-plans|seasonal-rules)(?:\/|$)/i.test(req.path) && !['GROUP_OWNER','PROPERTY_GM'].includes(actor.roleCode)))) {
    res.status(403).json({error:'Không có quyền thay đổi nghiệp vụ này.'});return;
  }
  next();
});
apiRouter.use('/rooms', requireAny('operations:read'));
apiRouter.use('/reservations', requireAny('operations:read'));
apiRouter.use('/dashboard', requireAny('dashboard:read'));
apiRouter.use('/search', requireAny('operations:read', 'finance:read'));
apiRouter.use('/organization', requireAny('organization:read'));
apiRouter.use('/governance', requireAny('admin:rbac', 'admin:audit'));
apiRouter.patch('/organization/group', requireAny('organization:write'), (req, res) => {
  try {
    const updated = dashboardService.updateGroup(req.maisonanScope!, req.body ?? {});
    if (!updated) { res.status(400).json({ error: 'Kiểm tra thông tin tập đoàn.' }); return; }
    res.json(updated);
  } catch (error) { handleActionError(res, error, 'Không thể lưu thông tin tập đoàn.'); }
});
apiRouter.use('/intelligence', intelligenceRouter);

apiRouter.get('/automation', requireAny('intelligence:read'), (req, res) => res.json(automationService.view(req.maisonanScope!)));
apiRouter.post('/automation/rules', requireAny('intelligence:read'), (req, res) => {
  try { res.json(automationService.toggle(req.maisonanScope!, req.body ?? {})); }
  catch (error) { handleActionError(res, error, 'Không thể cập nhật quy tắc.'); }
});
apiRouter.post('/automation/refunds/decision', requireAny('finance:audit'), (req, res) => {
  try { res.json(automationService.decideRefund(req.maisonanScope!, req.body ?? {}, req.header('x-maisonan-review-key'))); }
  catch (error) { handleActionError(res, error, 'Không thể ghi nhận quyết định hoàn tiền.'); }
});

apiRouter.get('/workforce', requireAny('dashboard:read'), async (req, res) => {
  try { res.json(await workforceService.view(req.maisonanScope!)); }
  catch (error) { handleActionError(res, error, 'Không thể tải dữ liệu nhân sự.'); }
});
apiRouter.get('/workforce/my-estimate', requireAny('dashboard:read'), (req, res) => {
  res.json({ estimate: workforceService.myEstimate(req.maisonanScope!) ?? null });
});
apiRouter.get('/workforce/tea-coverage', requireAny('dashboard:read'), async (req, res) => {
  try { res.json(await teaCoverageService.view(req.maisonanScope!)); }
  catch (error) { handleActionError(res, error, 'Không thể tải đề xuất phân ca.'); }
});
const workforceActions = {
  'tea-shift': teaCoverageService.plan,
  'tea-decision': teaCoverageService.decide,
  punch: workforceService.punch.bind(workforceService),
  shift: workforceService.correctShift.bind(workforceService),
  policy: workforceService.savePolicy.bind(workforceService),
  upsell: workforceService.attributeUpsell.bind(workforceService),
  run: workforceService.run.bind(workforceService),
  'confirm-attendance': workforceService.confirmAttendance.bind(workforceService),
  'lock-attendance': workforceService.lockAttendance.bind(workforceService),
  'reopen-attendance': workforceService.reopenAttendance.bind(workforceService),
  approve: workforceService.approve.bind(workforceService),
};
apiRouter.post('/workforce/:action', requireAny('dashboard:read'), async (req, res) => {
  try {
    const action = String(req.params.action);
    if (!Object.hasOwn(workforceActions, action)) throw new NotFoundError('Không tìm thấy thao tác nhân sự.');
    res.json(await workforceActions[action as keyof typeof workforceActions](req.maisonanScope!, req.body ?? {}));
  } catch (error) { handleActionError(res, error, 'Không thể xử lý dữ liệu nhân sự.'); }
});
apiRouter.get('/business/:workspace', handleBusinessRequest);
apiRouter.post('/business/:workspace/:action', handleBusinessRequest);

function handleActionError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof ForbiddenError) {
    res.status(403).json({ error: err.message });
    return;
  }
  if (err instanceof ValidationError) {
    res.status(400).json({ error: err.message });
    return;
  }
  if (err instanceof NotFoundError) {
    res.status(404).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: fallback });
}

apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    service: 'Maison An Platform API',
    status: 'OK',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/context', (req: Request, res: Response) => {
  res.json(dashboardService.getContextBootstrap(req.maisonanScope!));
});

apiRouter.get('/dashboard/executive', (req: Request, res: Response) => {
  res.json(dashboardService.getExecutiveDashboard(req.maisonanScope!));
});

apiRouter.get('/organization', (req: Request, res: Response) => {
  res.json(dashboardService.getOrganizationOverview(req.maisonanScope!));
});

apiRouter.get('/governance/rbac', (req: Request, res: Response) => {
  res.json(dashboardService.getGovernanceData(req.maisonanScope!));
});

apiRouter.get('/search', (req: Request, res: Response) => {
  const q = String(req.query.q ?? '');
  res.json(dashboardService.globalSearch(req.maisonanScope!, q));
});

apiRouter.patch('/rooms/:roomId/status', (req: Request, res: Response) => {
  try {
    const roomId = String(req.params.roomId);
    const updated = operationsService.updateRoomThreeAxis(req.maisonanScope!, roomId, req.body ?? {});
    res.json({ room: updated });
  } catch (err) {
    handleActionError(res, err, 'Failed to update room status');
  }
});

apiRouter.patch('/alerts/:alertId/acknowledge', (req: Request, res: Response) => {
  try {
    const alertId = String(req.params.alertId);
    const updated = dashboardService.acknowledgeAlert(req.maisonanScope!, alertId);
    if (!updated) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    res.json({ alert: updated });
  } catch (err) {
    handleActionError(res, err, 'Failed to acknowledge alert');
  }
});

// ============================================================================
// CORE OPERATIONS: 1. ROOMS & RATE PLANS
// ============================================================================

apiRouter.get('/operations/rooms-rates', (req: Request, res: Response) => {
  res.json(operationsService.getRoomRackAndRates(req.maisonanScope!));
});

apiRouter.post('/operations/rate-plans', (req: Request, res: Response) => {
  try {
    const saved = operationsService.upsertRatePlan(req.maisonanScope!, req.body ?? {});
    res.status(201).json({ ratePlan: saved });
  } catch (err) {
    handleActionError(res, err, 'Failed to save rate plan');
  }
});

apiRouter.post('/operations/seasonal-rules', (req: Request, res: Response) => {
  try {
    const saved = operationsService.upsertSeasonalRule(req.maisonanScope!, req.body ?? {});
    res.status(201).json({ seasonalRule: saved });
  } catch (err) {
    handleActionError(res, err, 'Failed to save seasonal rule');
  }
});

// ============================================================================
// CORE OPERATIONS: 2. RESERVATIONS & GROUP ALLOTMENTS
// ============================================================================

apiRouter.get('/reservations', (req: Request, res: Response) => {
  res.json({ items: dashboardService.getReservations(req.maisonanScope!) });
});

apiRouter.get('/operations/reservations-workspace', (req: Request, res: Response) => {
  res.json(operationsService.getReservationsWorkspace(req.maisonanScope!));
});

apiRouter.post('/operations/reservations', (req: Request, res: Response) => {
  try {
    const input = req.body ?? {};
    const method = paymentPreference(input.preferredPaymentMethod);
    if (input.preferredPaymentMethod && !method) throw new ValidationError('Phương thức thanh toán đăng ký chưa hợp lệ.');
    const buyerInput = input.billingBuyer;
    if (buyerInput !== undefined && (!buyerInput || typeof buyerInput !== 'object' || Array.isArray(buyerInput))) throw new ValidationError('Hồ sơ người mua chưa hợp lệ.');
    const reservation = operationsService.createReservation(req.maisonanScope!, {
      ...input, preferredPaymentMethod: method, billingBuyer: buyerInput ? readBuyer(buyerInput) : undefined,
    });
    res.status(201).json({ reservation });
  } catch (err) {
    handleActionError(res, err, 'Failed to create reservation');
  }
});

apiRouter.post('/operations/reservations/:reservationId/action', (req: Request, res: Response) => {
  try {
    const { action, ...payload } = req.body ?? {};
    const reservation = operationsService.updateReservationAction(
      req.maisonanScope!,
      String(req.params.reservationId),
      action,
      payload
    );
    res.json({ reservation });
  } catch (err) {
    handleActionError(res, err, 'Failed to update reservation');
  }
});

apiRouter.post('/operations/allotments', (req: Request, res: Response) => {
  try {
    const allotment = operationsService.createGroupAllotment(req.maisonanScope!, req.body ?? {});
    res.status(201).json({ allotment });
  } catch (err) {
    handleActionError(res, err, 'Failed to create group allotment');
  }
});

apiRouter.post('/operations/allotments/:allotmentId/release', (req: Request, res: Response) => {
  try {
    const allotment = operationsService.releaseGroupAllotment(
      req.maisonanScope!,
      String(req.params.allotmentId)
    );
    res.json({ allotment });
  } catch (err) {
    handleActionError(res, err, 'Failed to release allotment');
  }
});

// ============================================================================
// CORE OPERATIONS: 3. FRONT DESK (CHECK-IN, FOLIO, PAYMENTS/REFUNDS, CHECK-OUT)
// ============================================================================

apiRouter.get('/operations/front-desk/guest-care', (req, res) => res.json(frontDeskCare(req.maisonanScope!)));
apiRouter.get('/operations/front-desk', (req: Request, res: Response) => {
  res.json(operationsService.getFrontDeskWorkspace(req.maisonanScope!));
});

apiRouter.post('/operations/front-desk/check-in', (req: Request, res: Response) => {
  try {
    const result = operationsService.checkInGuest(req.maisonanScope!, req.body ?? {});
    res.status(201).json(result);
  } catch (err) {
    handleActionError(res, err, 'Failed to check in guest');
  }
});

apiRouter.post('/operations/front-desk/folios/:folioId/charges', (req: Request, res: Response) => {
  try {
    const folio = operationsService.postFolioCharge(
      req.maisonanScope!,
      String(req.params.folioId),
      req.body ?? {}
    );
    res.status(201).json({ folio });
  } catch (err) {
    handleActionError(res, err, 'Failed to post folio charge');
  }
});

apiRouter.post('/operations/front-desk/folios/:folioId/payments', (req: Request, res: Response) => {
  try {
    const folio = operationsService.postFolioPayment(
      req.maisonanScope!,
      String(req.params.folioId),
      req.body ?? {}
    );
    res.status(201).json({ folio });
  } catch (err) {
    handleActionError(res, err, 'Failed to record payment');
  }
});

apiRouter.post('/operations/front-desk/folios/:folioId/refunds', (req: Request, res: Response) => {
  try {
    const result = automationService.requestRefund(req.maisonanScope!, String(req.params.folioId), req.body ?? {});
    res.status(result.pendingApproval ? 202 : 201).json(result);
  } catch (err) {
    handleActionError(res, err, 'Failed to issue refund');
  }
});

apiRouter.post('/operations/front-desk/stays/:stayId/check-out', async (req: Request, res: Response) => {
  try {
    const result = operationsService.checkOutStay(
      req.maisonanScope!,
      String(req.params.stayId)
    );
    await automationService.assignTurnover(result.generatedTask);
    res.json(result);
  } catch (err) {
    handleActionError(res, err, 'Failed to check out stay');
  }
});

// ============================================================================
// CORE OPERATIONS: 4. HOUSEKEEPING & ENGINEERING
// ============================================================================

apiRouter.get('/operations/housekeeping-engineering', (req: Request, res: Response) => {
  res.json(operationsService.getHousekeepingEngineeringWorkspace(req.maisonanScope!));
});

apiRouter.post('/operations/housekeeping-tasks', (req: Request, res: Response) => {
  try {
    const task = operationsService.createHousekeepingTask(req.maisonanScope!, req.body ?? {});
    res.status(201).json({ task });
  } catch (err) {
    handleActionError(res, err, 'Failed to create housekeeping task');
  }
});

apiRouter.patch('/operations/housekeeping-tasks/:taskId', (req: Request, res: Response) => {
  try {
    const task = operationsService.updateHousekeepingTask(
      req.maisonanScope!,
      String(req.params.taskId),
      req.body ?? {}
    );
    res.json({ task });
  } catch (err) {
    handleActionError(res, err, 'Failed to update housekeeping task');
  }
});

apiRouter.post('/operations/maintenance-tickets', (req: Request, res: Response) => {
  try {
    const result = operationsService.createMaintenanceTicket(req.maisonanScope!, req.body ?? {});
    res.status(201).json(result);
  } catch (err) {
    handleActionError(res, err, 'Failed to create maintenance ticket');
  }
});

apiRouter.patch('/operations/maintenance-tickets/:ticketId', (req: Request, res: Response) => {
  try {
    const ticket = operationsService.updateMaintenanceTicket(
      req.maisonanScope!,
      String(req.params.ticketId),
      req.body ?? {}
    );
    res.json({ ticket });
  } catch (err) {
    handleActionError(res, err, 'Failed to update maintenance ticket');
  }
});

apiRouter.post('/operations/room-blocks/:blockId/release', (req: Request, res: Response) => {
  try {
    const block = operationsService.releaseRoomBlock(
      req.maisonanScope!,
      String(req.params.blockId)
    );
    res.json({ block });
  } catch (err) {
    handleActionError(res, err, 'Failed to release room block');
  }
});


