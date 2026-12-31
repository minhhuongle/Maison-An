import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { dashboardService, ForbiddenError } from '../application/services/dashboardService';
import { guestService } from '../application/services/guestService';
import { inventoryService } from '../application/services/inventoryService';
import { assertPropertyInScope, NotFoundError, operationsService, ValidationError } from '../application/services/operationsService';
import { workspaceAttribute } from '../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repository } from '../dataAccess/repositories/hospitalityRepository';
import { hasPermission, ResolvedScope } from '../domain/services/rbacPolicy';
import { automationEnabled, logAutomation } from '../application/services/automationState';
import { addDays, businessDate, detectRisks, forecasts, monthlyRevpar } from './operatingSignals';

const agents = {
  Assistant: 'Phân tích câu hỏi và chọn công cụ theo ngữ cảnh',
  Forecast: 'Dự báo công suất, doanh thu và định biên',
  Analytics: 'So sánh chỉ số vận hành theo kỳ',
  Recommendation: 'Soạn phương án giá và bổ sung tồn kho',
  Automation: 'Thực thi công cụ sau phê duyệt',
  'Guest Intelligence': 'Tóm tắt khách VIP và sở thích lưu trú',
  'Risk Detection': 'Phát hiện tín hiệu giao dịch bất thường',
  Operations: 'Soạn phiếu buồng phòng VIP',
} as const;
type Agent = keyof typeof agents;
const toolPaths = {
  ownPayroll: 'GET /workforce/my-estimate',
  route: 'POST /intelligence/copilot',
  forecast: 'GET /intelligence/tools/forecasts',
  dashboard: 'GET /dashboard/executive',
  monthlyRevpar: 'GET /intelligence/tools/monthly-revpar',
  vipArrivals: 'GET /intelligence/tools/vip-arrivals',
  lowStock: 'GET /intelligence/tools/low-stock',
  risks: 'GET /intelligence/tools/risks',
  recommendations: 'GET /intelligence/recommendations',
  purchaseDraft: 'POST /intelligence/drafts/purchase-request',
  vipDraft: 'POST /intelligence/drafts/vip-tasks',
  applyPricing: 'POST /operations/seasonal-rules',
  housekeeping: 'POST /operations/housekeeping-tasks',
  purchaseRecord: 'POST /intelligence/proposals/:id/decision',
} as const;
type Tool = keyof typeof toolPaths;
export interface ToolExecution {
  id: string;
  agent: Agent;
  api: typeof toolPaths[Tool];
  mode: 'READ' | 'DRAFT' | 'APPROVED_WRITE';
  status: 'SUCCESS' | 'FAILED';
  startedAt: string;
  durationMs: number;
  propertyIds: string[];
  actorId: string;
  actor: string;
  proposalId?: string;
}
type ProposalAction =
  | { kind: 'VIP_TASKS'; roomIds: string[] }
  | { kind: 'PURCHASE_REQUEST'; sku: string; quantity: number; unit: string; initialStock: number; threshold: number }
  | { kind: 'RATE_ADJUSTMENT'; ratePlanId: string; roomTypeId: string; date: string; before: number; after: number };
type DecisionStatus = 'PENDING' | 'REJECTED' | 'EXECUTED' | 'APPROVED' | 'FAILED';
interface Proposal {
  id: string;
  propertyId: string;
  title: string;
  detail: string;
  action: ProposalAction;
  status: DecisionStatus;
  source: 'COPILOT' | 'RECOMMENDATION';
  createdAt: string;
  requestedBy: string;
  review?: { by: string; userId: string; at: string; decision: 'APPROVE' | 'REJECT'; reason: string };
  result?: string;
}
interface DecisionAudit {
  id: string;
  propertyId: string;
  event: string;
  reference: string;
  actor: string;
  actorId: string;
  createdAt: string;
  detail: string;
}
type Trace = ToolExecution[];

export function requireIntelligence(scope: ResolvedScope) {
  if (!hasPermission(scope.user, 'intelligence:read')) throw new ForbiddenError('Vai trò hiện tại không có quyền dùng Intelligence Center.');
}
function requireFinance(scope: ResolvedScope) {
  if (!hasPermission(scope.user, 'finance:read')) throw new ForbiddenError('Cần quyền đọc dữ liệu tài chính.');
}
function requireRiskReview(scope: ResolvedScope) {
  if (!hasPermission(scope.user, 'finance:audit')) throw new ForbiddenError('Cần quyền Finance/Auditor để kiểm tra tín hiệu rủi ro.');
}

function reviewSecret(userId: string): string | undefined {
  try {
    const keys = JSON.parse(process.env.MAISONAN_APPROVAL_KEYS ?? '{}') as Record<string, unknown>;
    const key = Object.hasOwn(keys, userId) ? keys[userId] : undefined;
    return typeof key === 'string' && /^[a-f0-9]{64}$/i.test(key) ? key.toLowerCase() : undefined;
  } catch {
    return undefined;
  }
}
export function confirmReviewer(scope: ResolvedScope, submitted?: string) {
  const secret = reviewSecret(scope.user.id);
  if (!secret || !submitted || submitted.length > 512) throw new ForbiddenError('Cần mã phê duyệt cá nhân đã được cấu hình.');
  const digest = createHash('sha256').update(submitted).digest();
  if (!timingSafeEqual(Buffer.from(secret, 'hex'), digest)) throw new ForbiddenError('Mã phê duyệt cá nhân không hợp lệ.');
}

function canDecide(scope: ResolvedScope, kind: ProposalAction['kind']) {
  if (!hasPermission(scope.user, 'intelligence:review')) return false;
  return kind !== 'RATE_ADJUSTMENT' || ['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode);
}
const roomLabel = (id: string) => repository.findRoomById(id)?.roomNumber ?? id;
const activeTask = (roomId: string, propertyId: string) => repository.getHousekeepingTasks([propertyId])
  .some((task) => task.roomId === roomId && (task.status === 'PENDING' || task.status === 'IN_PROGRESS'));
const amount = (value: number) => value.toLocaleString('vi-VN');

class IntelligenceControl {
  private get executions() { return workspaceAttribute<ToolExecution[]>('intelligenceControl/executions', () => []); }
  private get auditLogs() { return workspaceAttribute<DecisionAudit[]>('intelligenceControl/auditLogs', () => []); }
  private get proposals() { return workspaceAttribute('intelligenceControl/proposals', () => new Map<string, Proposal>()); }
  private get proposalKeys() { return workspaceAttribute('intelligenceControl/proposalKeys', () => new Map<string, string>()); }
  private get riskReviews() { return workspaceAttribute('intelligenceControl/riskReviews', () => new Map<string, { by: string; at: string; reason: string }>()); }

  public run<T>(scope: ResolvedScope, agent: Agent, tool: Tool, mode: ToolExecution['mode'], work: () => T, trace?: Trace, proposalId?: string): T {
    const start = Date.now();
    const execution: ToolExecution = {
      id: randomUUID(), agent, api: toolPaths[tool], mode, status: 'FAILED', startedAt: new Date(start).toISOString(),
      durationMs: 0, propertyIds: [...scope.allowedPropertyIds], actorId: scope.user.id, actor: scope.user.fullName, proposalId,
    };
    try {
      const result = work();
      execution.status = 'SUCCESS';
      return result;
    } finally {
      execution.durationMs = Date.now() - start;
      this.executions.unshift(execution);
      if (this.executions.length > 1000) this.executions.length = 1000;
      trace?.push(execution);
    }
  }

  public dashboard(scope: ResolvedScope, trace?: Trace) {
    return this.run(scope, 'Analytics', 'dashboard', 'READ', () => dashboardService.getExecutiveDashboard(scope), trace);
  }

  public forecast(scope: ResolvedScope, trace?: Trace) {
    return this.run(scope, 'Forecast', 'forecast', 'READ', () => forecasts(scope), trace);
  }

  public revpar(scope: ResolvedScope, trace?: Trace) {
    requireFinance(scope);
    return this.run(scope, 'Analytics', 'monthlyRevpar', 'READ', () => monthlyRevpar(scope), trace);
  }

  public vip(scope: ResolvedScope, trace?: Trace) {
    this.requireOperationsRead(scope);
    return this.run(scope, 'Guest Intelligence', 'vipArrivals', 'READ', () => {
      const today = businessDate();
      const profiles = new Map(guestService.workspace(scope).guests.map((guest) => [guest.id, guest]));
      return repository.getReservations(scope.allowedPropertyIds)
        .filter((reservation) => (reservation.status === 'CONFIRMED' || reservation.status === 'CHECKED_IN') &&
          reservation.vipLevel >= 2 && reservation.checkInDate >= today && reservation.checkInDate <= addDays(today, 3) &&
          reservation.rooms.some((room) => room.status === 'RESERVED'))
        .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))
        .map((reservation) => ({
          propertyId: reservation.propertyId, guestName: reservation.guestName, vipLevel: reservation.vipLevel,
          checkInDate: reservation.checkInDate, confirmationCode: reservation.confirmationCode,
          preferences: profiles.get(reservation.guestId)?.preferences, specialRequests: reservation.specialRequests,
          rooms: reservation.rooms.filter((room) => room.status === 'RESERVED').map(({ roomId, roomNumber }) => ({ roomId, roomNumber })),
        }));
    }, trace);
  }

  public stock(scope: ResolvedScope, trace?: Trace) {
    this.requireOperationsRead(scope);
    return this.run(scope, 'Recommendation', 'lowStock', 'READ', () =>
      inventoryService.workspace(scope).items.filter((item) => item.lowStock), trace);
  }

  public risks(scope: ResolvedScope, trace?: Trace) {
    requireRiskReview(scope);
    return this.run(scope, 'Risk Detection', 'risks', 'READ', () =>
      detectRisks(scope).map((risk) => ({ ...risk, review: this.riskReviews.get(risk.id) })), trace);
  }

  public draftPurchases(scope: ResolvedScope, trace?: Trace) {
    const items = this.stock(scope, trace);
    return this.run(scope, 'Recommendation', 'purchaseDraft', 'DRAFT', () =>
      items.slice(0, 20).map((item) => this.proposalView(scope, this.purchaseProposal(scope, item, 'COPILOT'))), trace);
  }

  public draftVipTasks(scope: ResolvedScope, trace?: Trace) {
    const bookings = this.vip(scope, trace);
    return this.run(scope, 'Operations', 'vipDraft', 'DRAFT', () => scope.allowedPropertyIds.flatMap((propertyId) => {
      const roomIds = [...new Set(bookings.filter((row) => row.propertyId === propertyId)
        .flatMap((row) => row.rooms.map((room) => room.roomId).filter((id): id is string => Boolean(id))))]
        .filter((roomId) => {
          const room = repository.findRoomById(roomId);
          return room?.propertyId === propertyId && room.occupancyStatus === 'VACANT' &&
            room.availabilityStatus !== 'BLOCKED' && room.housekeepingStatus === 'DIRTY' && !activeTask(roomId, propertyId);
        }).sort();
      if (!roomIds.length) return [];
      const proposal = this.addProposal(scope, `vip/${propertyId}/${businessDate()}/${roomIds.join(',')}`, {
        propertyId, title: 'Tạo phiếu dọn phòng ưu tiên cho khách VIP',
        detail: `Tạo ${roomIds.length} phiếu turnover mức ưu tiên Cao cho phòng ${roomIds.map(roomLabel).join(', ')}.`,
        action: { kind: 'VIP_TASKS', roomIds }, source: 'COPILOT',
      });
      return [this.proposalView(scope, proposal)];
    }), trace);
  }

  public recommendations(scope: ResolvedScope, forecast = this.forecast(scope)) {
    return this.run(scope, 'Recommendation', 'recommendations', 'DRAFT', () => {
      if (hasPermission(scope.user, 'operations:read')) {
        for (const item of inventoryService.workspace(scope).items.filter((row) => row.lowStock && automationEnabled(row.propertyId, 'STOCK'))) {
          this.purchaseProposal(scope, item, 'RECOMMENDATION');
        }
      }
      for (const row of forecast) {
        if (!hasPermission(scope.user, 'finance:read')) break;
        if (!automationEnabled(row.propertyId, 'PRICING')) continue;
        if (!row.latestActual || row.latestActual < addDays(businessDate(), -30)) continue;
        const roomTypes = repository.getRoomTypes([row.propertyId]);
        const deluxeId = roomTypes.find((type) => type.category === 'DELUXE')?.id;
        const plans = repository.getRatePlans([row.propertyId]).filter((rate) => rate.isActive &&
          rate.rateCategory !== 'GROUP' && rate.rateCategory !== 'PACKAGE');
        const plan = plans.find((rate) => rate.roomTypeId === deluxeId) ?? plans[0];
        if (!plan) continue;
        const roomType = roomTypes.find((type) => type.id === plan.roomTypeId);
        if (!roomType) continue;
        const days = row.days.filter((entry) => entry.date > businessDate() && entry.occupancy !== null);
        const changes = [
          { day: days.find((entry) => entry.occupancy! > 85), change: 12 },
          { day: days.find((entry) => entry.occupancy! < 40), change: -8 },
        ];
        for (const { day, change } of changes) {
          if (!day) continue;
          const base = operationsService.resolveRateSnapshot(row.propertyId, roomType.id, plan.id, day.date).nightlyRate;
          const after = Math.round(base * (100 + change) / 100);
          if (base <= 0 || after <= 0 || after === base) continue;
          this.addProposal(scope, `rate/${plan.id}/${day.date}`, {
            propertyId: row.propertyId, title: `${change > 0 ? 'Tăng' : 'Giảm'} ${Math.abs(change)}% giá ${roomType.name}`,
            detail: `${day.date} · tỷ lệ lấp đầy dự báo ${day.occupancy}% · ${amount(base)} → ${amount(after)} ${row.currency} · gói ${plan.code}.`,
            action: { kind: 'RATE_ADJUSTMENT', ratePlanId: plan.id, roomTypeId: roomType.id, date: day.date, before: base, after },
            source: 'RECOMMENDATION',
          });
        }
      }

      return [...this.proposals.values()].reverse()
        .filter((proposal) => scope.allowedPropertyIds.includes(proposal.propertyId))
        .filter((proposal) => proposal.action.kind === 'RATE_ADJUSTMENT'
          ? hasPermission(scope.user, 'finance:read')
          : hasPermission(scope.user, 'operations:read'))
        .map((proposal) => this.proposalView(scope, proposal));
    });
  }

  public workspace(scope: ResolvedScope) {
    requireIntelligence(scope);
    const forecast = this.forecast(scope);
    const proposals = this.recommendations(scope, forecast);
    const showRisks = hasPermission(scope.user, 'finance:audit');
    const risks = showRisks ? this.risks(scope) : [];
    const allowed = new Set(scope.allowedPropertyIds);
    const canReadAudit = hasPermission(scope.user, 'admin:audit') || hasPermission(scope.user, 'intelligence:review');
    const executions = this.executions.filter((execution) =>
      execution.propertyIds.length > 0 && execution.propertyIds.every((id) => allowed.has(id)) &&
      (canReadAudit || execution.actorId === scope.user.id));
    return {
      agents: (Object.keys(agents) as Agent[]).map((name) => {
        const activity = executions.filter((entry) => entry.agent === name);
        return { name, description: agents[name], count: activity.length, lastRun: activity[0]?.startedAt, status: activity[0]?.status ?? 'READY' };
      }),
      forecasts: forecast, proposals, risks, showRisks,
      canReviewRisks: showRisks && Boolean(reviewSecret(scope.user.id)),
      toolExecutions: executions.slice(0, 40),
      auditLogs: this.auditLogs.filter((entry) => allowed.has(entry.propertyId) &&
        (canReadAudit || entry.actorId === scope.user.id)).slice(0, 60),
    };
  }

  public decide(scope: ResolvedScope, id: string, decision: unknown, reason: unknown, credential?: string) {
    requireIntelligence(scope);
    const proposal = this.proposals.get(id);
    if (!proposal) throw new NotFoundError('Không tìm thấy đề xuất.');
    assertPropertyInScope(scope, proposal.propertyId);
    if (!canDecide(scope, proposal.action.kind)) throw new ForbiddenError('Vai trò hiện tại không có quyền phê duyệt đề xuất này.');
    confirmReviewer(scope, credential);
    if (decision !== 'APPROVE' && decision !== 'REJECT') throw new ValidationError('Chọn phê duyệt hoặc từ chối.');
    if (decision === 'APPROVE' && process.env.MAISONAN_PAUSE_AGENT_WRITES === '1') {
      throw new ValidationError('Đang tạm dừng thực thi đề xuất. Quyết định phê duyệt chưa được ghi.');
    }
    if (proposal.status !== 'PENDING') throw new ValidationError('Đề xuất đã được xử lý.');
    const note = this.reviewNote(reason);
    if (decision === 'REJECT' && !note) throw new ValidationError('Vui lòng nhập lý do từ chối.');
    if (decision === 'APPROVE') this.validateAction(scope, proposal);
    proposal.review = { by: scope.user.fullName, userId: scope.user.id, at: new Date().toISOString(), decision, reason: note };
    proposal.status = decision === 'REJECT' ? 'REJECTED' : 'APPROVED';
    this.audit(scope, proposal.propertyId, decision === 'REJECT' ? 'AI_PROPOSAL_REJECTED' : 'AI_PROPOSAL_APPROVED', id, note);
    if (decision === 'APPROVE') {
      try {
        proposal.result = this.execute({ ...scope, allowedPropertyIds: [proposal.propertyId] }, proposal);
        if (proposal.action.kind !== 'PURCHASE_REQUEST') proposal.status = 'EXECUTED';
        this.audit(scope, proposal.propertyId, 'AI_PROPOSAL_APPLIED', id, proposal.result);
      } catch {
        proposal.status = 'FAILED';
        proposal.result = 'Thao tác đã gặp lỗi. Kiểm tra ToolExecutions và nhật ký trước khi tạo đề xuất mới.';
        this.audit(scope, proposal.propertyId, 'AI_PROPOSAL_FAILED', id, proposal.result);
      }
    }
    return this.proposalView(scope, proposal);
  }

  public reviewRisk(scope: ResolvedScope, id: string, reason: unknown, credential?: string) {
    requireRiskReview(scope);
    confirmReviewer(scope, credential);
    const risk = detectRisks(scope).find((candidate) => candidate.id === id);
    if (!risk) throw new NotFoundError('Không tìm thấy tín hiệu trong phạm vi dữ liệu.');
    if (this.riskReviews.has(id)) throw new ValidationError('Tín hiệu này đã được kiểm tra.');
    const note = this.reviewNote(reason);
    if (!note) throw new ValidationError('Vui lòng ghi nhận kết quả kiểm tra.');
    const review = { by: scope.user.fullName, at: new Date().toISOString(), reason: note };
    this.riskReviews.set(id, review);
    this.audit(scope, risk.propertyId, 'AI_RISK_REVIEWED', risk.reference, note);
    return review;
  }

  private requireOperationsRead(scope: ResolvedScope) {
    if (!hasPermission(scope.user, 'operations:read')) throw new ForbiddenError('Cần quyền đọc dữ liệu vận hành.');
  }

  private purchaseProposal(scope: ResolvedScope, item: ReturnType<IntelligenceControl['stock']>[number], source: Proposal['source']) {
    const quantity = Math.max(1, item.minStockThreshold * 2 - item.quantity);
    return this.addProposal(scope, `stock/${item.propertyId}/${item.sku}/${item.quantity}/${item.minStockThreshold}`, {
      propertyId: item.propertyId, title: `Đề xuất nhập bổ sung ${item.name}`,
      detail: `${item.sku} · tồn ${item.quantity}, ngưỡng ${item.minStockThreshold}. Đề xuất ${quantity} ${item.unit}.`,
      action: { kind: 'PURCHASE_REQUEST', sku: item.sku, quantity, unit: item.unit, initialStock: item.quantity, threshold: item.minStockThreshold },
      source,
    });
  }

  private addProposal(scope: ResolvedScope, key: string, input: Pick<Proposal, 'propertyId' | 'title' | 'detail' | 'action' | 'source'>) {
    const previous = this.proposalKeys.get(key);
    if (previous) return this.proposals.get(previous)!;
    const proposal: Proposal = {
      ...input, id: randomUUID(), createdAt: new Date().toISOString(), status: 'PENDING',
      requestedBy: input.source === 'COPILOT' ? scope.user.fullName : 'Recommendation Agent',
    };
    this.proposalKeys.set(key, proposal.id);
    this.proposals.set(proposal.id, proposal);
    if (input.source === 'RECOMMENDATION') {
      logAutomation(input.propertyId, input.action.kind === 'RATE_ADJUSTMENT' ? 'PRICING' : 'STOCK', input.title, 'WAITING');
    }
    return proposal;
  }

  private proposalView(scope: ResolvedScope, proposal: Proposal) {
    return {
      ...proposal,
      toolExecutions: this.executions.filter((execution) => execution.proposalId === proposal.id),
      canDecide: proposal.status === 'PENDING' && canDecide(scope, proposal.action.kind),
      reviewConfigured: Boolean(reviewSecret(scope.user.id)),
      plannedApi: proposal.action.kind === 'VIP_TASKS' ? toolPaths.housekeeping
        : proposal.action.kind === 'RATE_ADJUSTMENT' ? toolPaths.applyPricing : toolPaths.purchaseRecord,
    };
  }

  private validateAction(scope: ResolvedScope, proposal: Proposal) {
    const { action, propertyId } = proposal;
    if (action.kind === 'VIP_TASKS') {
      const members = new Set(this.vip({ ...scope, allowedPropertyIds: [propertyId] }).flatMap((row) => row.rooms.map((room) => room.roomId)));
      if (action.roomIds.some((id) => {
        const room = repository.findRoomById(id);
        return !members.has(id) || room?.propertyId !== propertyId || room.occupancyStatus !== 'VACANT' ||
          room.housekeepingStatus !== 'DIRTY' || room.availabilityStatus === 'BLOCKED' || activeTask(id, propertyId);
      })) throw new ValidationError('Danh sách phòng đã thay đổi. Hãy hỏi Copilot để tạo nháp mới.');
    } else if (action.kind === 'RATE_ADJUSTMENT') {
      const plan = repository.findRatePlanById(action.ratePlanId);
      const fresh = this.forecast({ ...scope, allowedPropertyIds: [propertyId] })[0];
      const demand = fresh?.days.find((day) => day.date === action.date)?.occupancy;
      const validDemand = demand != null && (action.after > action.before ? demand > 85 : demand < 40);
      if (!validDemand || !fresh?.latestActual || fresh.latestActual < addDays(businessDate(), -30) ||
        !plan?.isActive || plan.propertyId !== propertyId || plan.roomTypeId !== action.roomTypeId ||
        action.date <= businessDate() || operationsService.resolveRateSnapshot(propertyId, action.roomTypeId, plan.id, action.date).nightlyRate !== action.before) {
        throw new ValidationError('Ngày hoặc giá gốc đã thay đổi. Cần xem lại đề xuất.');
      }
    } else {
      const item = inventoryService.workspace({ ...scope, allowedPropertyIds: [propertyId] }).items.find((row) => row.sku === action.sku);
      if (!item?.lowStock || item.quantity !== action.initialStock || item.minStockThreshold !== action.threshold || item.unit !== action.unit) {
        throw new ValidationError('Số liệu tồn kho đã thay đổi. Hãy xem đề xuất mới.');
      }
    }
  }

  private execute(scope: ResolvedScope, proposal: Proposal): string {
    const { action, propertyId, id } = proposal;
    if (proposal.review?.decision !== 'APPROVE' || proposal.status !== 'APPROVED') throw new ForbiddenError('Cần phê duyệt trước khi thực thi.');
    if (action.kind === 'VIP_TASKS') {
      const tasks = action.roomIds.map((roomId) => this.run(scope, 'Automation', 'housekeeping', 'APPROVED_WRITE', () =>
        operationsService.createHousekeepingTask(scope, {
          roomId, priority: 'HIGH', taskType: 'TURNOVER', shift: 'MORNING', notes: `Đề xuất VIP đã duyệt · ${id}`,
        }), undefined, id));
      return `Đã tạo ${tasks.length} phiếu buồng phòng cho phòng ${tasks.map((task) => task.roomNumber).join(', ')}.`;
    }
    if (action.kind === 'RATE_ADJUSTMENT') {
      const date = action.date;
      this.run(scope, 'Automation', 'applyPricing', 'APPROVED_WRITE', () => operationsService.upsertSeasonalRule(scope, {
        id: `ai-${id}`, propertyId, ratePlanId: action.ratePlanId, name: `Giá đề xuất ngày ${date}`,
        seasonType: 'WEEKDAY', startDate: date, endDate: date, multiplierPct: Math.round(action.after / action.before * 100),
        overrideRate: action.after,
        priority: Math.min(0, ...repository.getSeasonalRules([propertyId])
          .filter((rule) => rule.ratePlanId === action.ratePlanId).map((rule) => rule.priority - 1)),
      }), undefined, id);
      return `Đã áp dụng giá ${amount(action.after)} cho ngày ${date}.`;
    }
    return this.run(scope, 'Automation', 'purchaseRecord', 'APPROVED_WRITE',
      () => `Đã phê duyệt phiếu đề xuất nhập ${action.quantity} ${action.unit} · ${action.sku}.`, undefined, id);
  }

  private reviewNote(value: unknown): string {
    if (value === undefined) return '';
    if (typeof value !== 'string' || value.length > 500) throw new ValidationError('Ghi chú tối đa 500 ký tự.');
    return value.trim();
  }

  private audit(scope: ResolvedScope, propertyId: string, event: string, reference: string, detail: string) {
    const entry = { id: randomUUID(), propertyId, event, reference, actor: scope.user.fullName, actorId: scope.user.id, createdAt: new Date().toISOString(), detail };
    this.auditLogs.unshift(entry);
    repository.appendAuditLog({
      id: entry.id, action: event, actorName: entry.actor, actorRole: scope.user.roleCode, resourceType: 'Intelligence',
      resourceId: reference, scopeContext: repository.getProperties().find((property) => property.id === propertyId)?.name ?? propertyId,
      details: detail, createdAt: entry.createdAt,
    });
  }
}

export const intelligenceControl = new IntelligenceControl();

