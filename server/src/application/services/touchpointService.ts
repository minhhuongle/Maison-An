import { randomBytes, randomUUID } from 'node:crypto';
import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { hospitalityRepository as repo } from '../../dataAccess/repositories/hospitalityRepository';
import { cabanas, teaTables } from '../../domain/entities/experience';
import type { ResolvedScope } from '../../domain/services/rbacPolicy';
import { choice, field, type BusinessInput } from './businessValidation';
import { auditAutomation } from './automationState';
import { ForbiddenError } from './dashboardService';
import { assertPropertyInScope, assertWritePermission, NotFoundError, ValidationError } from './operationsService';

export const actions = ['TOWELS', 'DRINKS', 'TEA_REFILL', 'CLEAR_TABLE', 'ASSIST', 'PAYMENT'] as const;
type Action = typeof actions[number];
type Zone = 'ROOM' | 'TEA' | 'POOL';
interface Location { id: string; propertyId: string; zone: Zone; label: string; token: string }
interface ServiceRequest {
  id: string; propertyId: string; locationId: string; zone: Zone; label: string; action: Action;
  status: 'OPEN' | 'ACK' | 'DONE'; createdAt: string; dueAt: string; updatedAt?: string; handledBy?: string;
}
const options: Record<Zone, Action[]> = {
  ROOM: ['TOWELS', 'DRINKS', 'ASSIST', 'PAYMENT'],
  TEA: ['DRINKS', 'TEA_REFILL', 'CLEAR_TABLE', 'ASSIST', 'PAYMENT'],
  POOL: ['TOWELS', 'DRINKS', 'CLEAR_TABLE', 'ASSIST', 'PAYMENT'],
};
const data = () => workspaceAttribute('qrTouchpoints', () => ({ locations: new Map<string, Location>(), requests: [] as ServiceRequest[] }));
const zonesFor = (scope: ResolvedScope): Zone[] => {
  if (/housekeeping|buồng phòng/i.test(scope.user.department)) return ['ROOM'];
  if (/pool|hồ bơi/i.test(scope.user.department)) return ['POOL'];
  if (/f&b|fnb|food and beverage|ẩm thực/i.test(scope.user.department)) return ['TEA', 'POOL'];
  return ['ROOM', 'TEA', 'POOL'];
};

function catalog(propertyId: string) {
  const rooms = repo.getRooms([propertyId]).map((room) => ({ zone: 'ROOM' as const, key: room.id, label: room.roomNumber }));
  const tea = teaTables.map((row) => ({ zone: 'TEA' as const, key: row.id, label: row.id }));
  const pool = cabanas.map((row) => ({ zone: 'POOL' as const, key: row.id, label: row.id }));
  return [...rooms, ...tea, ...pool];
}

function resolve(raw: unknown) {
  if (typeof raw !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(raw)) throw new NotFoundError('Không tìm thấy điểm phục vụ.');
  const location = [...data().locations.values()].find((row) => row.token === raw);
  const property = location && repo.getProperties().find((row) => row.id === location.propertyId && row.status === 'OPERATIONAL');
  const active = property && location && catalog(property.id).find(({ zone, key }) => location.id === property.id + '/' + zone + '/' + key);
  if (!location || !property || !active) throw new NotFoundError('Không tìm thấy điểm phục vụ.');
  return { location: { ...location, label: active.label }, property };
}

function configuredOrigin() {
  try {
    const url = new URL(process.env.MAISONAN_GUEST_ORIGIN || '');
    if (!url.username && !url.password && (url.protocol === 'https:' || (url.protocol === 'http:' && process.env.NODE_ENV !== 'production'))) return url.origin;
  } catch { /* use the application origin */ }
}

export const touchpointService = {
  view(scope: ResolvedScope) {
    const state = data(), zones = zonesFor(scope);
    const properties = repo.getProperties().filter((row) => scope.allowedPropertyIds.includes(row.id) && row.status === 'OPERATIONAL');
    const locations = properties.flatMap((property) => catalog(property.id).filter((row) => zones.includes(row.zone)).map((row) => {
      const id = property.id + '/' + row.zone + '/' + row.key;
      const location = state.locations.get(id) ?? { id, propertyId: property.id, zone: row.zone, label: row.label, token: randomBytes(32).toString('base64url') };
      location.label = row.label;
      state.locations.set(id, location);
      return location;
    }));
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    return { locations, origin: configuredOrigin(), properties: properties.map(({ id, name }) => ({ id, name })),
      requests: state.requests.filter((row) => scope.allowedPropertyIds.includes(row.propertyId) && zones.includes(row.zone) &&
        (row.status !== 'DONE' || (row.updatedAt ?? '') >= since)) };
  },
  publicView(token: unknown) {
    const { location, property } = resolve(token);
    return { property: property.name, label: location.label, zone: location.zone, actions: options[location.zone] };
  },
  request(input: BusinessInput) {
    const { location } = resolve(input.token);
    const action = choice(input, 'action', actions);
    if (!options[location.zone].includes(action)) throw new ValidationError('Yêu cầu này không áp dụng tại vị trí hiện tại.');
    const state = data();
    const existing = state.requests.find((row) => row.locationId === location.id && row.action === action && row.status !== 'DONE');
    if (existing) return existing;
    const now = Date.now();
    const row: ServiceRequest = { id: randomUUID(), propertyId: location.propertyId, locationId: location.id, label: location.label,
      zone: location.zone, action, status: 'OPEN', createdAt: new Date(now).toISOString(), dueAt: new Date(now + 600000).toISOString() };
    state.requests = state.requests.filter((item) => item.status !== 'DONE' || Date.parse(item.updatedAt ?? '') > now - 30 * 86400000);
    state.requests.unshift(row);
    return row;
  },
  update(scope: ResolvedScope, input: BusinessInput) {
    assertWritePermission(scope, 'Không có quyền điều phối phục vụ.');
    const row = data().requests.find((item) => item.id === field(input, 'id'));
    if (!row) throw new NotFoundError('Không tìm thấy yêu cầu.');
    assertPropertyInScope(scope, row.propertyId);
    if (!zonesFor(scope).includes(row.zone)) throw new ForbiddenError('Yêu cầu thuộc khu vực khác.');
    const action = choice(input, 'action', ['ACK', 'DONE'] as const);
    if (row.status === 'DONE' || action === row.status) return row;
    if (action === 'DONE' && row.status !== 'ACK') throw new ValidationError('Hãy tiếp nhận yêu cầu trước khi hoàn tất.');
    row.status = action;
    row.handledBy = scope.user.fullName;
    row.updatedAt = new Date().toISOString();
    auditAutomation(scope, row.propertyId, 'QR_SERVICE_' + action, row.id);
    return row;
  },
};

