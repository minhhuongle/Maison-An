import { Request, Response } from 'express';
import { touchpointService } from '../../application/services/touchpointService';
import { publishServiceEvent } from './serviceEvents';
import { experienceService, operationalProperty } from '../../application/services/experienceService';
import { decideLounge, confirmLoungeHold, forecastFor, refreshLoungeProposals } from '../../application/services/cabanaWeatherService';
import { experienceOpsState } from '../../application/services/experienceOpsState';
import { teaPrep } from '../../application/services/guestCareService';
import { canManageAutomation } from '../../application/services/automationState';
import { pulseService } from '../../application/services/pulseService';
import { billingPayment } from '../../application/services/billingPayment';
import { invoiceView, updateInvoiceBuyer } from '../../application/services/taxInvoiceService';
import { commerceService } from '../../application/services/commerceService';
import { guestService } from '../../application/services/guestService';
import { inventoryService } from '../../application/services/inventoryService';
import { integrationService } from '../../application/services/integrationService';
import { BusinessInput } from '../../application/services/businessValidation';
import { progressGuestRequest } from '../../application/services/guestRequestTasks';
import { ForbiddenError } from '../../application/services/dashboardService';
import { NotFoundError, ValidationError } from '../../application/services/operationsService';
import { hasPermission, ResolvedScope } from '../../domain/services/rbacPolicy';

interface Workspace {
  read: (scope: ResolvedScope) => unknown;
  actions: Record<string, (scope: ResolvedScope, input: BusinessInput) => unknown>;
}
const workspaces = new Map<string, Workspace>([
  ['touchpoints', { read: touchpointService.view, actions: { update: touchpointService.update } }],
  ['experiences', {
    read: experienceService.workspace.bind(experienceService),
    actions: { availability: experienceService.scopedAvailability.bind(experienceService), book: experienceService.create.bind(experienceService),
      update: experienceService.update.bind(experienceService), capacity: experienceService.setCapacity.bind(experienceService),
      'lounge-decision': decideLounge, 'lounge-book': confirmLoungeHold,
      'daily-ops': (scope, input) => {
        const availability = experienceService.scopedAvailability(scope, input);
        const property = operationalProperty(availability.propertyId);
        refreshLoungeProposals(property);
        return { prep: teaPrep(property), weather: forecastFor(property.id, availability.day), dayPassPolicy: availability.dayPassPolicy,
          canApprove: canManageAutomation(scope), proposals: experienceOpsState().lounge.filter((row) => row.propertyId === property.id && row.day === availability.day) };
      },
    },
  }],
  ['pulse', {
    read: pulseService.view.bind(pulseService),
    actions: { handle: pulseService.handle.bind(pulseService), request: pulseService.handleRequest.bind(pulseService), 'request-task': progressGuestRequest,
      import: pulseService.importReview.bind(pulseService), sync: pulseService.sync.bind(pulseService),
      seo: pulseService.saveSeo.bind(pulseService), rank: pulseService.recordRank.bind(pulseService) },
  }],
  ['guests', {
    read: guestService.workspace.bind(guestService),
    actions: {
      profile: guestService.saveProfile.bind(guestService),
      'billing-buyer': guestService.saveBillingBuyer.bind(guestService),
      ticket: guestService.createTicket.bind(guestService),
      'ticket-status': guestService.updateTicket.bind(guestService),
      survey: guestService.saveSurvey.bind(guestService),
    },
  }],
  ['services', {
    read: commerceService.services.bind(commerceService),
    actions: {
      service: commerceService.createService.bind(commerceService),
      event: commerceService.createEvent.bind(commerceService),
      'booking-status': commerceService.updateBooking.bind(commerceService),
    },
  }],
  ['billing', {
    read: commerceService.billing.bind(commerceService),
    actions: {
      split: commerceService.splitFolio.bind(commerceService),
      invoice: invoiceView,
      'invoice-buyer': updateInvoiceBuyer,
      reconcile: commerceService.reconcile.bind(commerceService),
      'payment-quote': billingPayment.quote,
      payment: billingPayment.confirm,
    },
  }],
  ['inventory', {
    read: inventoryService.workspace.bind(inventoryService),
    actions: {
      item: inventoryService.saveItem.bind(inventoryService),
      movement: inventoryService.recordMovement.bind(inventoryService),
    },
  }],
  ['channels', {
    read: integrationService.workspace.bind(integrationService),
    actions: {
      sync: integrationService.run.bind(integrationService),
      toggle: integrationService.toggle.bind(integrationService),
    },
  }],
]);

export async function handleBusinessRequest(req: Request, res: Response): Promise<void> {
  try {
    const workspace = String(req.params.workspace);
    const action = String(req.params.action ?? '');
    const selected = workspaces.get(workspace);
    if (!selected) throw new NotFoundError('Không tìm thấy phân hệ.');
    const scope = req.maisonanScope!;
    if (workspace === 'channels' && !hasPermission(scope.user, 'integrations:read')) {
      throw new ForbiddenError('Vai trò hiện tại không có quyền xem tích hợp.');
    }
    if (!(workspace === 'channels' && req.method === 'GET') && !hasPermission(scope.user, 'operations:read') &&
      !(workspace === 'billing' && hasPermission(scope.user, 'finance:read'))) {
      throw new ForbiddenError('Vai trò hiện tại không có quyền truy cập phân hệ.');
    }
    if (req.method === 'GET') {
      res.json(await selected.read(scope));
      return;
    }
    const handler = Object.hasOwn(selected.actions, action) ? selected.actions[action] : undefined;
    if (!handler) throw new NotFoundError('Không tìm thấy thao tác.');
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new ValidationError('Dữ liệu thao tác phải là đối tượng JSON.');
    }
    const result = await handler(scope, req.body);
    if ((workspace === 'touchpoints' && action === 'update') || (workspace === 'pulse' && ['handle', 'request', 'request-task'].includes(action))) {
      res.once('finish', () => { if (res.statusCode < 300) publishServiceEvent((result as { propertyId: string }).propertyId); });
    }
    res.json(result);
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : error instanceof ForbiddenError ? 403 : error instanceof NotFoundError ? 404 : 500;
    if (status === 500) console.error(error);
    res.status(status).json({ error: status === 500 ? 'Không thể xử lý yêu cầu.' : (error as Error).message });
  }
}

