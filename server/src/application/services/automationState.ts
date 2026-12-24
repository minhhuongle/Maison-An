import { randomUUID } from 'node:crypto';
import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { ResolvedScope, hasPermission } from '../../domain/services/rbacPolicy';

export const rules = ['PAYROLL', 'ROOM_ASSIGNMENT', 'TURNOVER', 'OTA_STOP_SELL', 'GUEST_ESCALATION', 'RECEIVABLES', 'PRICING', 'STOCK', 'REFUNDS', 'TEA_STAFF_COVERAGE'] as const;
export type Rule = typeof rules[number];
export interface RuleLog {
  id: string; propertyId: string; rule: Rule; status: 'DONE' | 'WAITING' | 'FAILED'; description: string; at: string;
}
export const automationState = () => workspaceAttribute('automation', () => ({
  settings: new Map<string, boolean>(), logs: [] as RuleLog[], completed: new Map<string, string>(),
}));
const key = (propertyId: string, rule: Rule) => propertyId + '/' + rule;
export const automationEnabled = (propertyId: string, rule: Rule) => automationState().settings.get(key(propertyId, rule)) ?? rule !== 'OTA_STOP_SELL';
export const configureAutomation = (propertyId: string, rule: Rule, enabled: boolean) => automationState().settings.set(key(propertyId, rule), enabled);
export const canManageAutomation = (scope: ResolvedScope) => ['GROUP_OWNER', 'PROPERTY_GM'].includes(scope.user.roleCode) && hasPermission(scope.user, 'operations:write');
export const canReviewRefunds = (scope: ResolvedScope) => hasPermission(scope.user, 'finance:audit');
export function logAutomation(propertyId: string, rule: Rule, description: string, status: RuleLog['status'] = 'DONE') {
  const logs = automationState().logs;
  logs.unshift({ id: randomUUID(), propertyId, rule, description, status, at: new Date().toISOString() });
  if (logs.length > 1000) logs.length = 1000;
}
export function auditAutomation(scope: ResolvedScope, propertyId: string, action: string, resourceId: string) {
  repo.appendAuditLog({ id: randomUUID(), action, actorName: scope.user.fullName, actorRole: scope.user.roleCode,
    resourceType: 'Automation', resourceId, scopeContext: propertyId, createdAt: new Date().toISOString() });
}
