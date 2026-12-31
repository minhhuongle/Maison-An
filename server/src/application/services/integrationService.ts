import { createHash, randomUUID } from 'node:crypto';
import { workspaceAttribute, runWorkspace } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repository } from '../../dataAccess/repositories/hospitalityRepository';
import { Property } from '../../domain/entities/hospitality';
import { ResolvedScope } from '../../domain/services/rbacPolicy';
import { assertPropertyInScope, assertWritePermission, operationsService, ValidationError } from './operationsService';
import { automationEnabled, logAutomation } from './automationState';
import { BusinessInput, choice, field } from './businessValidation';

const providers = [
  { code: 'CHANNEL_MANAGER', name: 'Channel Manager', kind: 'OTA' },
  { code: 'BOOKING_COM', name: 'Booking.com', kind: 'OTA' },
  { code: 'AGODA', name: 'Agoda', kind: 'OTA' },
  { code: 'EXPEDIA', name: 'Expedia', kind: 'OTA' },
  { code: 'PAYMENT_GATEWAY', name: 'Payment Gateway', kind: 'PAYMENT' },
  { code: 'SMART_LOCK', name: 'Smart Lock', kind: 'DEVICE' },
  { code: 'RESTAURANT_POS', name: 'POS nhà hàng', kind: 'POS' },
] as const;

type Provider = typeof providers[number];
const codes = providers.map(({ code }) => code);
const snapshotDays = 14;
const supportsStopSell = (provider: Provider) => provider.code === 'BOOKING_COM' || provider.code === 'AGODA';
const intervalMs = 10_000;
interface ChannelSyncLog {
  id: string;
  propertyId: string;
  provider: Provider['code'];
  operation: 'AVAILABILITY_RATES' | 'HEALTH_CHECK';
  trigger: 'MANUAL' | 'AUTO';
  status: 'SUCCESS' | 'FAILED' | 'SKIPPED';
  message: string;
  createdAt: string;
}

function environment(provider: Provider) {
  const url = process.env[`MAISONAN_${provider.code}_URL`];
  const token = process.env[`MAISONAN_${provider.code}_TOKEN`];
  try {
    const endpoint = new URL(url ?? '');
    if (endpoint.protocol === 'https:' && !endpoint.username && !endpoint.password && token) return { endpoint, token };
  } catch {
    return undefined;
  }
  return undefined;
}

function dateAt(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const read = (type: 'year' | 'month' | 'day') => parts.find((part) => part.type === type)?.value;
  return `${read('year')}-${read('month')}-${read('day')}`;
}

function availability(property: Property) {
  const ids = [property.id];
  const timezone = repository.getHotelGroups().find((group) => group.id === property.hotelGroupId)?.timezone ?? 'Asia/Ho_Chi_Minh';
  const today = dateAt(timezone);
  const start = Date.parse(today + 'T00:00:00Z');
  const roomTypes = repository.getRoomTypes(ids);
  const rooms = repository.getRooms(ids);
  const reservations = repository.getReservations(ids).filter(({ status }) => status === 'CONFIRMED' || status === 'CHECKED_IN');
  const stays = repository.getStayRecords(ids).filter(({ status }) => status === 'CHECKED_IN');
  const blocks = repository.getRoomBlocks(ids).filter(({ status }) => status === 'ACTIVE');
  const allotments = repository.getGroupAllotments(ids).filter(({ status }) => status === 'ACTIVE');

  return Array.from({ length: snapshotDays }, (_, index) => {
    const date = new Date(start + index * 86_400_000).toISOString().slice(0, 10);
    return {
      date,
      roomTypes: roomTypes.map((type) => {
        const units = rooms.filter((room) => room.roomTypeId === type.id);
        const closed = new Set(units.filter((room) => {
          const scheduled = blocks.filter((block) => block.roomId === room.id);
          return scheduled.some((block) => block.startDate <= date && date < block.endDate) ||
            (!scheduled.length && (room.occupancyStatus === 'OUT_OF_ORDER' || room.availabilityStatus === 'BLOCKED')) ||
            (date === today && room.occupancyStatus === 'OCCUPIED') ||
            stays.some((stay) => stay.roomId === room.id && date < stay.checkOutDate);
        }).map((room) => room.id));
        let unassigned = 0;
        for (const reservation of reservations) {
          if (reservation.checkInDate > date || reservation.checkOutDate <= date) continue;
          for (const item of reservation.rooms) {
            if (item.roomTypeId !== type.id || item.status === 'CANCELLED' || item.status === 'CHECKED_OUT') continue;
            if (item.roomId && units.some((room) => room.id === item.roomId)) closed.add(item.roomId);
            else unassigned++;
          }
        }
        const held = allotments.filter((group) => group.roomTypeId === type.id && group.startDate <= date && date < group.endDate)
          .reduce((total, group) => total + Math.max(0, group.allocatedRooms - group.pickedUpRooms - group.releasedRooms), 0);
        const rate = operationsService.resolveRateSnapshot(property.id, type.id, undefined, date);
        return {
          roomType: type.code, available: Math.max(0, units.length - closed.size - unassigned - held),
          ratePlan: rate.ratePlanCode, rate: rate.nightlyRate,
        };
      }),
    };
  });
}

class IntegrationService {
  private get logs() { return workspaceAttribute<ChannelSyncLog[]>('integrationService/logs', () => []); }
  private get enabled() { return workspaceAttribute('integrationService/enabled', () => new Map<string, boolean>()); }
  private get delivered() { return workspaceAttribute('integrationService/delivered', () => new Map<string, string>()); }
  private get attempts() { return workspaceAttribute('integrationService/attempts', () => new Map<string, { fingerprint: string; id: string }>()); }
  private get lastAttempt() { return workspaceAttribute('integrationService/lastAttempt', () => new Map<string, number>()); }
  private pending = new Set<string>();

  public stopSellReady() {
    return providers.some((provider) => supportsStopSell(provider) && Boolean(environment(provider)));
  }

  public workspace(scope: ResolvedScope) {
    const properties = repository.getProperties().filter((property) => scope.allowedPropertyIds.includes(property.id));
    return {
      connections: properties.flatMap((property) => providers.map((provider) => {
        const key = this.key(property, provider);
        const configured = Boolean(environment(provider));
        const last = this.logs.find((log) => log.propertyId === property.id && log.provider === provider.code);
        return {
          propertyId: property.id, ...provider, configured, enabled: this.enabled.get(key) ?? false,
          status: !configured ? 'UNCONFIGURED' : this.pending.has(key) ? 'SYNCING' : last?.status ?? 'READY',
          lastSyncedAt: this.logs.find((log) => log.propertyId === property.id && log.provider === provider.code && log.status === 'SUCCESS')?.createdAt,
        };
      })),
      logs: this.logs.filter((log) => scope.allowedPropertyIds.includes(log.propertyId)),
      snapshots: properties.map((property) => ({ propertyId: property.id, currency: property.currency, days: availability(property) })),
    };
  }

  public toggle(scope: ResolvedScope, input: BusinessInput) {
    const { property, provider } = this.selection(scope, input);
    if (provider.kind !== 'OTA' || !environment(provider) || typeof input.enabled !== 'boolean') {
      throw new ValidationError('Cần cấu hình cầu nối OTA trước khi bật đồng bộ tự động.');
    }
    this.enabled.set(this.key(property, provider), input.enabled);
    return { enabled: input.enabled };
  }

  public async run(scope: ResolvedScope, input: BusinessInput) {
    const { property, provider } = this.selection(scope, input);
    return this.sync(property, provider, 'MANUAL');
  }

  public start() {
    let running = false;
    setInterval(() => {
      if (running || !providers.some((provider) => provider.kind === 'OTA' && environment(provider))) return;
      running = true;
      void runWorkspace(undefined, async () => {
        const jobs = repository.getProperties().flatMap((property) => providers
          .filter((provider) => provider.kind === 'OTA' && environment(provider) && (this.enabled.get(this.key(property, provider)) || (supportsStopSell(provider) && automationEnabled(property.id, 'OTA_STOP_SELL'))))
          .map((provider) => this.sync(property, provider, 'AUTO')));
        await Promise.all(jobs);
      }).catch((error: unknown) => {
        console.error('Maison An integration scheduler:', error instanceof Error ? error.name : 'unknown error');
      }).finally(() => { running = false; });
    }, intervalMs).unref();
  }

  private selection(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền thao tác kết nối.');
    const propertyId = field(input, 'propertyId', 100);
    assertPropertyInScope(scope, propertyId);
    const property = repository.getProperties().find(({ id }) => id === propertyId)!;
    const providerCode = choice(input, 'provider', codes);
    return { property, provider: providers.find(({ code }) => code === providerCode)! };
  }

  private key(property: Property, provider: Provider): string {
    return `${property.id}/${provider.code}`;
  }

  private async sync(property: Property, provider: Provider, trigger: ChannelSyncLog['trigger']) {
    const key = this.key(property, provider);
    if (this.pending.has(key)) {
      if (trigger === 'AUTO') return;
      throw new ValidationError('Cơ sở và kênh này đang đồng bộ.');
    }
    const operation = provider.kind === 'OTA' ? 'AVAILABILITY_RATES' : 'HEALTH_CHECK';
    const config = environment(provider);
    if (!config) return this.record(property, provider, operation, trigger, 'SKIPPED', 'Chưa cấu hình cầu nối HTTPS và token.');
    if (trigger === 'AUTO' && Date.now() - (this.lastAttempt.get(key) ?? 0) < intervalMs) return;
    const stopSell = supportsStopSell(provider) && automationEnabled(property.id, 'OTA_STOP_SELL');
    const days = operation === 'AVAILABILITY_RATES' ? availability(property) : undefined;
    const payload = {
      schemaVersion: 1, operation, propertyCode: property.code, provider: provider.code, currency: property.currency,
      days: stopSell ? days?.map((day) => ({ ...day, roomTypes: day.roomTypes.map((row) => ({ ...row, stopSell: row.available <= 2 })) })) : days,
    };
    const body = JSON.stringify(payload);
    const fingerprint = createHash('sha256').update(body).digest('hex');
    const previous = this.attempts.get(key);
    if (trigger === 'AUTO' && !previous && this.delivered.get(key) === fingerprint) return;
    const attempt = previous?.fingerprint === fingerprint ? previous : { fingerprint, id: randomUUID() };
    this.attempts.set(key, attempt);
    this.pending.add(key);
    this.lastAttempt.set(key, Date.now());
    try {
      const response = await fetch(config.endpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}`, 'Idempotency-Key': attempt.id },
        body,
      });
      if (!response.ok) {
        await response.body?.cancel();
        return this.record(property, provider, operation, trigger, 'FAILED', `Cầu nối trả về HTTP ${response.status}.`);
      }
      const result = await response.json().catch(() => null);
      if (result?.status !== 'SUCCESS') {
        return this.record(property, provider, operation, trigger, 'FAILED', 'Cầu nối chưa xác nhận hoàn tất.');
      }
      this.delivered.set(key, fingerprint);
      this.attempts.delete(key);
      return this.record(property, provider, operation, trigger, 'SUCCESS', 'Cầu nối xác nhận hoàn tất.');
    } catch {
      return this.record(property, provider, operation, trigger, 'FAILED', 'Cầu nối không phản hồi hoặc quá thời gian chờ.');
    } finally {
      this.pending.delete(key);
    }
  }

  private record(property: Property, provider: Provider, operation: ChannelSyncLog['operation'], trigger: ChannelSyncLog['trigger'], status: ChannelSyncLog['status'], message: string) {
    const log = { id: randomUUID(), propertyId: property.id, provider: provider.code, operation, trigger, status, message, createdAt: new Date().toISOString() };
    this.logs.unshift(log);
    if (supportsStopSell(provider) && automationEnabled(property.id, 'OTA_STOP_SELL')) {
      logAutomation(property.id, 'OTA_STOP_SELL', provider.name + ' · ' + message, status === 'SUCCESS' ? 'DONE' : status === 'FAILED' ? 'FAILED' : 'WAITING');
    }
    if (this.logs.length > 1000) this.logs.length = 1000;
    return log;
  }
}

export const integrationService = new IntegrationService();

