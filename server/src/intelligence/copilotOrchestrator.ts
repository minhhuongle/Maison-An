import { hospitalityRepository as repository } from '../dataAccess/repositories/hospitalityRepository';
import { hasPermission, ResolvedScope } from '../domain/services/rbacPolicy';
import { inventoryService } from '../application/services/inventoryService';
import { workforceService } from '../application/services/workforceService';
import { Language, localeFor } from '../domain/entities/language';
import { intelligenceControl as tools, requireIntelligence } from './intelligenceControl';
import { lumiIntent, lumiText } from './lumiTranslations';

type Proposal = ReturnType<typeof tools.decide>;
const clean = (value: string) => value.replace(/\b(?:GET|POST|PATCH|PUT|DELETE)\s+\/\S+|\/?api\/[^\s,;]+|\b(?:ToolExecutions|AuditLogs)\b|\x60[^\x60]*\x60|\{[^}]*\}/gi, '').trim();
const money = (value: number, code: string, language: Language) => code === 'VND' && language === 'vi'
  ? value.toLocaleString(localeFor.vi) + ' VNĐ'
  : new Intl.NumberFormat(localeFor[language], { style: 'currency', currency: code, currencyDisplay: code === 'VND' ? 'code' : 'symbol' }).format(value);
const calendarDate = (value: string, language: Language) => new Intl.DateTimeFormat(localeFor[language], {
  dateStyle: 'medium', timeZone: 'Asia/Bangkok',
}).format(new Date(value + 'T00:00:00+07:00'));

export function lumiAction(scope: ResolvedScope, proposal: Proposal, language: Language) {
  const t = lumiText(language);
  const property = repository.getProperties().find((row) => row.id === proposal.propertyId);
  const action = proposal.action;
  let title: string;
  let impact: string;
  let object: string;
  switch (action.kind) {
    case 'VIP_TASKS':
      title = t('vipTask');
      object = action.roomIds.map((id) => repository.findRoomById(id)?.roomNumber).filter(Boolean).join(', ');
      impact = t('vipImpact');
      break;
    case 'PURCHASE_REQUEST':
      title = t('stockTask');
      object = clean(inventoryService.workspace({ ...scope, allowedPropertyIds: [proposal.propertyId] }).items.find((item) => item.sku === action.sku)?.name ?? t('stockItem'));
      impact = t('requestedQuantity') + ' · ' + action.quantity.toLocaleString(localeFor[language]) + ' ' + clean(action.unit);
      break;
    case 'RATE_ADJUSTMENT':
      title = t('rateTask');
      object = clean(repository.getRoomTypes([proposal.propertyId]).find((row) => row.id === action.roomTypeId)?.name ?? t('roomType')) + ' · ' + calendarDate(action.date, language);
      impact = money(action.before, property?.currency ?? 'VND', language) + ' → ' + money(action.after, property?.currency ?? 'VND', language);
  }
  return { id: proposal.id, title, target: [property?.name && clean(property.name), object].filter(Boolean).join(' · '), impact,
    status: proposal.status, canDecide: proposal.canDecide, reviewConfigured: proposal.reviewConfigured };
}

class CopilotOrchestrator {
  public generateBrief({ currentPage, question, scope, language }: { currentPage: string; question?: string; scope: ResolvedScope; language: Language }) {
    requireIntelligence(scope);
    const t = lumiText(language);
    return tools.run(scope, 'Assistant', 'route', 'READ', () => {
      const insights: { id: string; tag: 'REVENUE' | 'OPERATIONS' | 'RISK'; title: string; detail: string }[] = [];
      const proposals: Proposal[] = [];
      const intent = lumiIntent(question ?? '');
      const q = intent.query;
      const number = new Intl.NumberFormat(localeFor[language]);
      const properties = repository.getProperties().filter((row) => scope.allowedPropertyIds.includes(row.id));
      const label = (id: string) => clean(properties.find((row) => row.id === id)?.name ?? t('property'));
      const contextLabel = properties.length === 1 ? label(properties[0].id)
        : properties.length ? t('scopeCount', { count: number.format(properties.length) }) : t('emptyScope');
      const add = (tag: (typeof insights)[number]['tag'], title: string, detail: string) =>
        insights.push({ id: String(insights.length + 1), tag, title: clean(title), detail: clean(detail) });
      const operations = hasPermission(scope.user, 'operations:read');
      const finance = hasPermission(scope.user, 'finance:read');
      const stockDraft = t('stockPrompt');
      const vipOverview = t('vipPrompt');
      const forecastPrompt = t('forecastPrompt');
      const payrollPrompt = t('payrollPrompt');
      let answer: string;
      if (intent.payroll) {
        const estimate = tools.run(scope, 'Operations', 'ownPayroll', 'READ', () => workforceService.myEstimate(scope));
        answer = estimate ? t('payrollReady')
          : t('payrollMissing');
        if (estimate) add('OPERATIONS', money(estimate.net, estimate.currency, language),
          estimate.finalized ? t('payrollApproved') : t('payrollPending'));
      } else if (intent.vipDraft && operations) {
        proposals.push(...tools.draftVipTasks(scope).filter((row) => row.status === 'PENDING'));
        answer = proposals.length ? t('vipDraft')
          : t('vipNoTasks');
      } else if (intent.stockDraft && operations) {
        proposals.push(...tools.draftPurchases(scope).filter((row) => row.status === 'PENDING'));
        answer = proposals.length ? t('stockPrepared')
          : t('stockNoTasks');
      } else if (intent.metrics && finance) {
        const { month, comparisons } = tools.revpar(scope);
        const metric = q.includes('revpar') ? 'revpar' : q.includes('adr') ? 'adr' : 'revenue';
        const name = { revpar: 'RevPAR', adr: 'ADR', revenue: t('revenue') }[metric];
        answer = t('period', { metric: name, month: new Intl.DateTimeFormat(localeFor[language], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z')) });
        comparisons.sort((a, b) => a.currency.localeCompare(b.currency) || (b[metric] ?? -1) - (a[metric] ?? -1)).forEach((row) => {
          const value = row[metric];
          add('REVENUE', row.name, value === null ? t('missing')
            : money(value, row.currency, language) + ' · ' + t('sampleDays', { count: number.format(row.sampleDays) }));
        });
      } else if (intent.risks && hasPermission(scope.user, 'finance:audit')) {
        const risks = tools.risks(scope);
        answer = risks.length ? t('risks', { count: number.format(risks.length) })
          : t('noRisks');
      } else if (intent.forecast || (!q && currentPage === 'reservations')) {
        const forecast = tools.forecast(scope);
        for (const row of forecast.slice(0, 4)) {
          const peak = row.days.filter((day) => day.occupancy !== null).sort((a, b) => b.occupancy! - a.occupancy!)[0];
          if (peak?.occupancy == null) continue;
          const peakLabel = (peak.occupancy / 100).toLocaleString(localeFor[language], { style: 'percent', maximumFractionDigits: 1 });
          add('REVENUE', row.name, t('peak', { percent: peakLabel, date: calendarDate(peak.date, language) }));
        }
        if (finance && (!q || intent.pricing)) proposals.push(...tools.recommendations(scope, forecast)
          .filter((row) => row.action.kind === 'RATE_ADJUSTMENT' && row.status === 'PENDING').slice(0, 5));
        answer = insights.length ? t('forecastReady')
          : t('forecastMissing');
      } else if ((intent.arrivals || (!q && currentPage === 'front-desk')) && operations) {
        const arrivals = tools.vip(scope);
        for (const row of arrivals.slice(0, 6)) {
          const rooms = row.rooms.map((room) => room.roomNumber).filter(Boolean).join(', ');
          const preferences = [row.preferences?.room, row.preferences?.dietary, row.preferences?.notes, row.specialRequests].filter(Boolean).join(' · ');
          add('OPERATIONS', `${row.guestName} · VIP ${row.vipLevel}`, [label(row.propertyId), calendarDate(row.checkInDate, language),
            rooms ? t('room', { rooms }) : t('roomUnassigned'), preferences].filter(Boolean).join(' · '));
        }
        answer = arrivals.length ? t('vipCount', { count: number.format(arrivals.length) })
          : t('vipEmpty');
      } else if ((intent.stock || (!q && currentPage === 'inventory')) && operations) {
        const stock = tools.stock(scope);
        stock.slice(0, 6).forEach((row) => add('RISK', row.name, [label(row.propertyId),
          t('stockData', { quantity: number.format(row.quantity), unit: row.unit, min: number.format(row.minStockThreshold) })].join(' · ')));
        answer = stock.length ? t('stockCount', { count: number.format(stock.length) })
          : t('stockEmpty');
      } else if ((!q && currentPage === 'dashboard') || intent.dashboard) {
        const dash = tools.dashboard(scope);
        const open = dash.alerts.filter((alert) => alert.status === 'OPEN').length;
        const pct = (dash.kpis.occupancyRate / 100).toLocaleString(localeFor[language], { style: 'percent', maximumFractionDigits: 1 });
        answer = t('dashboardReady');
        add('OPERATIONS', t('occupancy'), pct);
        add('OPERATIONS', t('alerts'), open.toLocaleString(localeFor[language]));
      } else {
        answer = t('help');
      }
      const pages: Record<string, string> = { dashboard: t('dashboard'), reservations: t('reservations'),
        'front-desk': t('frontDesk'), inventory: t('inventory'), workforce: t('workforce'),
        automation: t('automation') };
      const quick = currentPage === 'inventory' && operations ? [t('stockQuestion'), stockDraft]
        : currentPage === 'front-desk' && operations ? [vipOverview, t('vipQuestion')]
        : currentPage === 'workforce' ? [payrollPrompt] : [forecastPrompt];
      if (finance) quick.push(t('revparPrompt'));
      return { contextLabel, pageLabel: pages[currentPage] ?? t('workspace'), answer: question?.trim() ? answer : t('greeting') + '\n' + answer, insights,
        proposals: proposals.map((proposal) => lumiAction(scope, proposal, language)), generatedAt: new Date().toISOString(), suggestedPrompts: quick };
    });
  }
}

export const copilotOrchestrator = new CopilotOrchestrator();

