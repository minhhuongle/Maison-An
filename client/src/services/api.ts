import {
  AvailabilityStatus,
  BookingChannel,
  ContextBootstrap,
  CopilotResponse,
  ExecutiveDashboardPayload,
  Folio,
  FolioItem,
  FrontDeskWorkspacePayload,
  GuestDocument,
  HousekeepingEngineeringPayload,
  HousekeepingStatus,
  HousekeepingTask,
  MaintenanceTicket,
  OperationalStatus,
  PaymentRecord,
  RatePlan,
  RefundRecord,
  ReservationsWorkspacePayload,
  RoomsRatesPayload,
  ScopeParams,
  SeasonalRule,
} from '../types/maisonan';

import { Account, AccountAction, AccountDraft, AccountsData } from '../types/accounts';
import { sessionExpired } from './auth';
import { apiUrl } from './apiOrigin';
import { Decision, IntelligenceProposal, IntelligenceWorkspace } from '../types/intelligence';
import type { BillingBuyer, InvoiceReview, IssueResult, PaymentQuote } from '../types/billing';
import { BusinessPage, Workspaces } from '../types/business';
import type { DailyExperienceOps, GuestCareSuggestion, TeaCoverage } from '../types/experienceOps';

function buildQuery(scope: ScopeParams, extra?: Record<string, string>): string {
  const params = new URLSearchParams();
  if (scope.groupId) params.set('groupId', scope.groupId);
  if (scope.brandId) params.set('brandId', scope.brandId);
  if (scope.propertyId) params.set('propertyId', scope.propertyId);
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => params.set(k, v));
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

async function requestJson<T>(
  path: string,
  scope: ScopeParams,
  init?: RequestInit,
  extraQuery?: Record<string, string>
): Promise<T> {
  const url = apiUrl(`/api/v1${path}${buildQuery(scope, extraQuery)}`);
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'x-maisonan-request': '1',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event(sessionExpired));
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const maisonanApi = {
  billingQuote(scope: ScopeParams, folioId: string) {
    return requestJson<PaymentQuote>('/business/billing/payment-quote', scope, { method: 'POST', body: JSON.stringify({ folioId }) });
  },
  getTaxInvoice(scope: ScopeParams, folioId: string) {
    return requestJson<InvoiceReview>('/business/billing/invoice', scope, { method: 'POST', body: JSON.stringify({ folioId }) });
  },
  updateTaxInvoiceBuyer(scope: ScopeParams, input: { folioId: string; revision: string; name: string; taxId: string }) {
    return requestJson<InvoiceReview>('/business/billing/invoice-buyer', scope, { method: 'POST', body: JSON.stringify(input) });
  },
  issueTaxInvoice(scope: ScopeParams, folioId: string, revision: string) {
    return requestJson<IssueResult>('/tax-invoices/issue', scope, { method: 'POST', body: JSON.stringify({ folioId, revision }) });
  },
  serviceEvents(scope: ScopeParams) {
    return new EventSource(apiUrl('/api/v1/service-events' + buildQuery(scope)), { withCredentials: true });
  },
  dailyExperienceOps(scope: ScopeParams, propertyId: string, day: string) {
    return requestJson<DailyExperienceOps>('/business/experiences/daily-ops', scope, { method: 'POST', body: JSON.stringify({ propertyId, day }) });
  },
  frontDeskCare(scope: ScopeParams) {
    return requestJson<GuestCareSuggestion[]>('/operations/front-desk/guest-care', scope);
  },
  teaCoverage(scope: ScopeParams) {
    return requestJson<TeaCoverage>('/workforce/tea-coverage', scope);
  },
  getAccounts() {
    return requestJson<AccountsData>('/accounts', {});
  },

  changeAccount(id: string, action: AccountAction, draft?: AccountDraft) {
    return requestJson<Account>(`/accounts/${encodeURIComponent(id)}`, {}, action === 'delete'
      ? { method: 'DELETE' }
      : { method: 'PATCH', body: JSON.stringify({ action, ...draft }) });
  },

  getBusiness<T extends BusinessPage>(scope: ScopeParams, page: T) {
    return requestJson<Workspaces[T]>(`/business/${page}`, scope);
  },

  businessAction(scope: ScopeParams, page: BusinessPage, action: string, payload: object) {
    return requestJson<unknown>(`/business/${page}/${action}`, scope, {
      method: 'POST', body: JSON.stringify(payload),
    });
  },

  getContext(scope: ScopeParams) {
    return requestJson<ContextBootstrap>('/context', scope);
  },

  getExecutiveDashboard(scope: ScopeParams) {
    return requestJson<ExecutiveDashboardPayload>('/dashboard/executive', scope);
  },

  getOrganization(scope: ScopeParams) {
    return requestJson<{
      groups: ContextBootstrap['hierarchy']['groups'];
      inventory: ExecutiveDashboardPayload['inventory'];
      brands: ContextBootstrap['hierarchy']['brands'];
      buildings: Array<{ id: string; propertyId: string; name: string; totalFloors: number }>;
      floors: Array<{ id: string; propertyId: string; buildingId: string; name: string; wing?: string }>;
      roomTypes: Array<{ id: string; propertyId: string; name: string }>;
      rooms: Array<{ id: string; buildingId: string; floorId: string; roomTypeId: string; roomNumber: string; occupancyStatus: string }>;
      properties: Array<
        ContextBootstrap['hierarchy']['properties'][number] & {
          brandName: string;
          buildingCount: number;
          floorCount: number;
          trackedRoomsCount: number;
        }
      >;
    }>('/organization', scope);
  },

  updateGroup(input: { name: string; legalName: string; headquarters: string }) {
    return requestJson<ContextBootstrap['hierarchy']['groups'][number]>('/organization/group', {}, {
      method: 'PATCH', body: JSON.stringify(input),
    });
  },

  getGovernance(scope: ScopeParams) {
    return requestJson<{
      roles: ContextBootstrap['activeRole'][];
      auditLogs: Array<{
        id: string;
        actorName: string;
        actorRole: string;
        action: string;
        resourceType: string;
        resourceId: string;
        scopeContext: string;
        details?: string;
        createdAt: string;
      }>;
    }>('/governance/rbac', scope);
  },

  search(scope: ScopeParams, q: string) {
    return requestJson<{
      properties: ContextBootstrap['hierarchy']['properties'];
      rooms: Array<{
        id: string;
        roomNumber: string;
        guestName?: string;
        occupancyStatus: string;
        propertyId: string;
      }>;
      reservations: Array<{
        id: string;
        confirmationCode: string;
        guestName: string;
        propertyCode: string;
      }>;
    }>('/search', scope, undefined, { q });
  },

  updateRoomStatus(
    scope: ScopeParams,
    roomId: string,
    patch: {
      occupancyStatus?: OperationalStatus;
      housekeepingStatus?: HousekeepingStatus;
      availabilityStatus?: AvailabilityStatus;
      notes?: string;
    }
  ) {
    return requestJson<{ room: unknown }>(`/rooms/${roomId}/status`, scope, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  acknowledgeAlert(scope: ScopeParams, alertId: string) {
    return requestJson<{ alert: unknown }>(`/alerts/${alertId}/acknowledge`, scope, {
      method: 'PATCH',
    });
  },

  // 1. Rooms & Rate Plans
  getRoomsAndRates(scope: ScopeParams) {
    return requestJson<RoomsRatesPayload>('/operations/rooms-rates', scope);
  },

  saveRatePlan(
    scope: ScopeParams,
    body: {
      id?: string;
      propertyId: string;
      roomTypeId: string;
      code: string;
      name: string;
      rateCategory: RatePlan['rateCategory'];
      weekdayRate: number;
      weekendRate: number;
      peakRate: number;
      packageInclusions?: string;
      cancellationPolicy: string;
    }
  ) {
    return requestJson<{ ratePlan: RatePlan }>('/operations/rate-plans', scope, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  saveSeasonalRule(
    scope: ScopeParams,
    body: {
      propertyId: string;
      ratePlanId: string;
      name: string;
      seasonType: SeasonalRule['seasonType'];
      startDate: string;
      endDate: string;
      multiplierPct: number;
      overrideRate?: number;
      priority?: number;
    }
  ) {
    return requestJson<{ seasonalRule: SeasonalRule }>(
      '/operations/seasonal-rules',
      scope,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  // 2. Reservations & Group Allotments
  getReservationsWorkspace(scope: ScopeParams) {
    return requestJson<ReservationsWorkspacePayload>(
      '/operations/reservations-workspace',
      scope
    );
  },

  createReservation(
    scope: ScopeParams,
    body: {
      propertyId: string;
      reservationType: 'INDIVIDUAL' | 'GROUP';
      allotmentId?: string;
      guestName: string;
      guestPhone?: string;
      guestEmail?: string;
      preferredPaymentMethod?: PaymentRecord['method'];
      billingBuyer?: BillingBuyer;
      vipLevel?: number;
      bookingChannel: BookingChannel;
      checkInDate: string;
      checkOutDate: string;
      paidAmount?: number;
      specialRequests?: string;
      rooms: Array<{ roomTypeId: string; ratePlanId?: string; roomId?: string }>;
    }
  ) {
    return requestJson<{ reservation: unknown }>('/operations/reservations', scope, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateReservationAction(
    scope: ScopeParams,
    reservationId: string,
    body: {
      action: 'CANCEL' | 'NO_SHOW' | 'MODIFY_DATES';
      reason?: string;
      checkInDate?: string;
      checkOutDate?: string;
    }
  ) {
    return requestJson<{ reservation: unknown }>(
      `/operations/reservations/${reservationId}/action`,
      scope,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  createGroupAllotment(
    scope: ScopeParams,
    body: {
      propertyId: string;
      roomTypeId: string;
      groupCode: string;
      groupName: string;
      organization: string;
      allocatedRooms: number;
      contractedRate: number;
      startDate: string;
      endDate: string;
      cutoffDate: string;
    }
  ) {
    return requestJson<{ allotment: unknown }>('/operations/allotments', scope, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  releaseGroupAllotment(scope: ScopeParams, allotmentId: string) {
    return requestJson<{ allotment: unknown }>(
      `/operations/allotments/${allotmentId}/release`,
      scope,
      { method: 'POST' }
    );
  },

  // 3. Front Desk
  getFrontDeskWorkspace(scope: ScopeParams) {
    return requestJson<FrontDeskWorkspacePayload>('/operations/front-desk', scope);
  },

  checkInGuest(
    scope: ScopeParams,
    body: {
      reservationId: string;
      reservationRoomId: string;
      roomId: string;
      documentType: GuestDocument['documentType'];
      documentNumber: string;
      issuingCountry: string;
      expiryDate?: string;
      depositAmount?: number;
      depositMethod?: PaymentRecord['method'];
    }
  ) {
    return requestJson<{ stay: unknown; folio: Folio }>(
      '/operations/front-desk/check-in',
      scope,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  postFolioCharge(
    scope: ScopeParams,
    folioId: string,
    body: {
      category: FolioItem['category'];
      description: string;
      quantity: number;
      unitPrice: number;
    }
  ) {
    return requestJson<{ folio: Folio }>(
      `/operations/front-desk/folios/${folioId}/charges`,
      scope,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  postFolioPayment(
    scope: ScopeParams,
    folioId: string,
    body: {
      amount: number;
      method: PaymentRecord['method'];
      referenceNo?: string;
      notes?: string;
    }
  ) {
    return requestJson<{ folio: Folio }>(
      `/operations/front-desk/folios/${folioId}/payments`,
      scope,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  postFolioRefund(
    scope: ScopeParams,
    folioId: string,
    body: {
      amount: number;
      method: RefundRecord['method'];
      reason: string;
    }
  ) {
    return requestJson<{ folio: Folio; pendingApproval: boolean }>(
      `/operations/front-desk/folios/${folioId}/refunds`,
      scope,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  checkOutStay(scope: ScopeParams, stayId: string) {
    return requestJson<{ stay: unknown; folio: Folio; generatedTask: HousekeepingTask }>(
      `/operations/front-desk/stays/${stayId}/check-out`,
      scope,
      { method: 'POST' }
    );
  },

  // 4. Housekeeping & Engineering
  getHousekeepingEngineering(scope: ScopeParams) {
    return requestJson<HousekeepingEngineeringPayload>(
      '/operations/housekeeping-engineering',
      scope
    );
  },

  createHousekeepingTask(
    scope: ScopeParams,
    body: {
      roomId: string;
      taskType: HousekeepingTask['taskType'];
      priority: HousekeepingTask['priority'];
      shift: HousekeepingTask['shift'];
      assignedTo?: string;
      notes?: string;
    }
  ) {
    return requestJson<{ task: HousekeepingTask }>(
      '/operations/housekeeping-tasks',
      scope,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  updateHousekeepingTask(
    scope: ScopeParams,
    taskId: string,
    patch: {
      expectedRevision?: number;
      status?: HousekeepingTask['status'];
      assignedTo?: string;
      shift?: HousekeepingTask['shift'];
      priority?: HousekeepingTask['priority'];
    }
  ) {
    return requestJson<{ task: HousekeepingTask }>(
      `/operations/housekeeping-tasks/${taskId}`,
      scope,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  createMaintenanceTicket(
    scope: ScopeParams,
    body: {
      propertyId: string;
      roomId?: string;
      assetId?: string;
      maintenanceType: MaintenanceTicket['maintenanceType'];
      category: MaintenanceTicket['category'];
      title: string;
      description?: string;
      severity: MaintenanceTicket['severity'];
      assignedTo?: string;
      requiresRoomBlock?: boolean;
      scheduledDueAt?: string;
    }
  ) {
    return requestJson<{ ticket: MaintenanceTicket }>(
      '/operations/maintenance-tickets',
      scope,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  updateMaintenanceTicket(
    scope: ScopeParams,
    ticketId: string,
    patch: { status: MaintenanceTicket['status']; assignedTo?: string }
  ) {
    return requestJson<{ ticket: MaintenanceTicket }>(
      `/operations/maintenance-tickets/${ticketId}`,
      scope,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  releaseRoomBlock(scope: ScopeParams, blockId: string) {
    return requestJson<{ block: unknown }>(
      `/operations/room-blocks/${blockId}/release`,
      scope,
      { method: 'POST' }
    );
  },

  getIntelligenceWorkspace(scope: ScopeParams) {
    return requestJson<IntelligenceWorkspace>('/intelligence/workspace', scope);
  },

  decideIntelligence(scope: ScopeParams, id: string, decision: Decision, reason: string, key: string) {
    return requestJson<IntelligenceProposal>(`/intelligence/proposals/${encodeURIComponent(id)}/decision`, scope, {
      method: 'POST', headers: { 'x-maisonan-review-key': key }, body: JSON.stringify({ decision, reason }),
    });
  },

  reviewIntelligenceRisk(scope: ScopeParams, id: string, reason: string, key: string) {
    return requestJson<unknown>(`/intelligence/risks/${encodeURIComponent(id)}/review`, scope, {
      method: 'POST', headers: { 'x-maisonan-review-key': key }, body: JSON.stringify({ reason }),
    });
  },

  getAutomation(scope: ScopeParams) {
    return requestJson<import('../types/automation').AutomationData>('/automation', scope);
  },
  setAutomationRule(scope: ScopeParams, input: object) {
    return requestJson('/automation/rules', scope, { method: 'POST', body: JSON.stringify(input) });
  },
  decideRefund(scope: ScopeParams, input: object, key: string) {
    return requestJson('/automation/refunds/decision', scope, {
      method: 'POST', headers: { 'x-maisonan-review-key': key }, body: JSON.stringify(input),
    });
  },
  getWorkforce(scope: ScopeParams) {
    return requestJson<import('../types/automation').WorkforceData>('/workforce', scope);
  },
  workforceAction(scope: ScopeParams, action: string, input: object) {
    return requestJson('/workforce/' + action, scope, { method: 'POST', body: JSON.stringify(input) });
  },

  decideLumi(scope: ScopeParams, id: string, decision: Decision, reason: string, key: string, language: import('../i18n/locales').Language) {
    return requestJson<import('../types/maisonan').LumiAction>(`/intelligence/copilot/proposals/${encodeURIComponent(id)}/decision`, scope, {
      method: 'POST', headers: { 'x-maisonan-review-key': key }, body: JSON.stringify({ decision, reason, language }),
    });
  },

  queryCopilot(scope: ScopeParams, currentPage: string, language: import('../i18n/locales').Language, question?: string) {
    return requestJson<CopilotResponse>('/intelligence/copilot', scope, {
      method: 'POST',
      body: JSON.stringify({ currentPage, question, language }),
    });
  },
};
