export interface ToolExecution {
  id: string;
  agent: string;
  api: string;
  mode: 'READ' | 'DRAFT' | 'APPROVED_WRITE';
  status: 'SUCCESS' | 'FAILED';
  startedAt: string;
  durationMs: number;
  actor: string;
  proposalId?: string;
}
export type Decision = 'APPROVE' | 'REJECT';
export interface IntelligenceProposal {
  id: string;
  propertyId: string;
  title: string;
  detail: string;
  action: { kind: 'VIP_TASKS' | 'PURCHASE_REQUEST' | 'RATE_ADJUSTMENT' };
  status: 'PENDING' | 'REJECTED' | 'EXECUTED' | 'APPROVED' | 'FAILED';
  source: 'COPILOT' | 'RECOMMENDATION';
  createdAt: string;
  requestedBy: string;
  review?: { by: string; at: string; decision: Decision; reason: string };
  result?: string;
  canDecide: boolean;
  reviewConfigured: boolean;
  plannedApi: string;
  toolExecutions: ToolExecution[];
}
export interface Forecast {
  propertyId: string;
  name: string;
  currency: string;
  latestActual: string | null;
  accuracy: number | null;
  errorPoints: number | null;
  samples: number;
  algorithm: string;
  horizon: number;
  generatedAt: string;
  validation: Array<{
    leadDays: number; samples: number;
    seasonal: { mae: number; rmse: number } | null;
    movingAverage: { mae: number; rmse: number } | null;
    lastObserved: { mae: number; rmse: number } | null;
  }>;
  days: Array<{ date: string; onBooks: number; occupancy: number | null; revenue: number | null; staffing: number | null }>;
}
export interface RiskSignal {
  id: string;
  propertyId: string;
  type: 'REFUND' | 'DISCOUNT' | 'OTA_CANCELLATION';
  title: string;
  detail: string;
  reference: string;
  detectedAt: string;
  review?: { by: string; at: string; reason: string };
}
export interface IntelligenceWorkspace {
  agents: Array<{ name: string; description: string; status: 'READY' | 'SUCCESS' | 'FAILED'; count: number; lastRun?: string }>;
  forecasts: Forecast[];
  proposals: IntelligenceProposal[];
  risks: RiskSignal[];
  showRisks: boolean;
  canReviewRisks: boolean;
  toolExecutions: ToolExecution[];
  auditLogs: Array<{ id: string; event: string; propertyId: string; reference: string; actor: string; createdAt: string; detail: string }>;
}

