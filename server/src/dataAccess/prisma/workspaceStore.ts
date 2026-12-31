import { AsyncLocalStorage } from 'node:async_hooks';
import { Prisma } from '@prisma/client';
import { AuditLogEntry, UserPersona } from '../../domain/entities/hospitality';
import type { HospitalityDataset } from '../seed/hospitalitySeed';
import { emptyExperience, experienceNamespace, ExperienceState } from '../../domain/entities/experience';
import { customerLedger, membershipHistoryNamespace, type MembershipHistory } from '../../domain/services/customerLedger';
import { prisma } from './client';

export const collections = [
  'ratePlans', 'seasonalRules', 'groupAllotments', 'reservations', 'guestDocuments', 'stayRecords',
  'folios', 'housekeepingTasks', 'roomAssets', 'maintenanceTickets', 'roomBlocks', 'alerts',
  'dailyMetrics', 'channelRevenues',
] as const;
type Collection = typeof collections[number];
type BusinessData = Pick<HospitalityDataset, Collection>;
type WorkspaceDataset = Omit<HospitalityDataset, 'users'>;
interface Workspace {
  tx: Prisma.TransactionClient;
  dataset: WorkspaceDataset;
  roles: Awaited<ReturnType<Prisma.TransactionClient['role']['findMany']>>;
  attributes: Map<string, unknown>;
  storedNames: Map<string,string>;
}
const local = new AsyncLocalStorage<Workspace>();
class WorkspaceRollback<T> {
  constructor(readonly result: T) {}
}
const writeLock = 'workspace-write-lock';
const dashboardCollections: Collection[] = ['reservations', 'stayRecords', 'folios', 'roomBlocks', 'groupAllotments', 'alerts', 'dailyMetrics', 'channelRevenues'];
let queue: Promise<unknown> = Promise.resolve();

export function serializeDatabase<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.then(() => undefined, () => undefined);
  return result;
}

export function workspace() {
  const state = local.getStore();
  if (!state) throw new Error('Workspace transaction required');
  return state;
}

export function workspaceAttribute<T>(key: string, initialize: () => T): T {
  const { attributes } = workspace();
  if (!attributes.has(key)) attributes.set(key, initialize());
  return attributes.get(key) as T;
}

const encode = (value: unknown): string => JSON.stringify(value, (_key, item) =>
  item instanceof Map ? { $maisonanMap: Array.from(item.entries()) } : item);
const decode = (value: Prisma.JsonValue) => JSON.parse(JSON.stringify(value), (_key, item) =>
  item && typeof item === 'object' && Array.isArray(item.$maisonanMap ?? item.$luxoraMap) ? new Map(item.$maisonanMap ?? item.$luxoraMap) : item) as unknown;
const json = (value: unknown) => JSON.parse(encode(value)) as Prisma.InputJsonValue;
const present = <T extends object>(row: T) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value ?? undefined]));

interface RecordIdentity {
  id?: string;
  propertyId?: string;
  businessDate?: string;
  channel?: string;
}
function businessEntries(dataset: BusinessData) {
  return collections.flatMap((collection) => dataset[collection].map((item, position) => {
    const row = item as RecordIdentity;
    const recordId = row.id ?? `${row.propertyId}/${row.businessDate ?? row.channel}`;
    return { collection, recordId, position, propertyId: row.propertyId, payload: item };
  }));
}
export function businessRows(dataset: BusinessData) {
  return businessEntries(dataset).map(({ payload, ...row }) => ({ ...row, payload: json(payload) }));
}

async function load(tx: Prisma.TransactionClient, actor?: UserPersona, dashboard = false) {
  const organization = dashboard ? { hotelGroupId: actor!.hotelGroupId } : undefined;
  const property = organization && { property: organization };
  const scope = dashboard ? {
    property: { ...organization, ...(actor!.scopeLevel === 'BRAND' ? { brandId: actor!.brandId ?? '' } : {}),
      ...(actor!.scopeLevel === 'PROPERTY' ? { id: actor!.propertyId ?? '' } : {}) },
  } : undefined;
  const [hotelGroups, brands, properties, buildings, floors, roomTypes, rooms, records, attributes, logs, roles] = await Promise.all([
    tx.hotelGroup.findMany({ where: organization ? { id: organization.hotelGroupId } : undefined, orderBy: { code: 'asc' } }),
    tx.brand.findMany({ where: organization, orderBy: { code: 'asc' } }),
    tx.property.findMany({ where: organization, orderBy: { code: 'asc' } }), tx.building.findMany({ where: property, orderBy: { code: 'asc' } }),
    tx.floor.findMany({ where: property, orderBy: { floorNumber: 'asc' } }), tx.roomType.findMany({ where: scope, orderBy: { code: 'asc' } }),
    tx.room.findMany({ where: scope, orderBy: { roomNumber: 'asc' } }),
    tx.businessRecord.findMany({ where: dashboard ? { ...scope, collection: { in: dashboardCollections } } : undefined, orderBy: { position: 'asc' } }),
    tx.workspaceState.findMany({ where: { namespace: dashboard ? { in: [experienceNamespace, 'luxoraExperience', 'qrTouchpoints'] } : { notIn: ['seed', writeLock] } } }),
    !dashboard && actor?.scopeLevel === 'GROUP' ? tx.auditLog.findMany({ where: { hotelGroupId: actor.hotelGroupId }, orderBy: { createdAt: 'desc' }, take: 300 }) : [],
    dashboard ? [] : tx.role.findMany({ orderBy: { code: 'asc' } }),
  ]);
  const business = Object.fromEntries(collections.map((key) => [key, []])) as unknown as BusinessData;
  for (const record of records) {
    const collection = record.collection as Collection;
    if (collections.includes(collection)) (business[collection] as unknown[]).push(dashboard ? record.payload : decode(record.payload));
  }
  const auditLogs = logs.map(({ userId: _userId, hotelGroupId: _group, createdAt, ...entry }) =>
    ({ ...entry, details: entry.details ?? undefined, createdAt: createdAt.toISOString() }) as AuditLogEntry);
  const dataset = { ...business, hotelGroups, brands, properties, buildings, floors: floors.map(present), roomTypes, rooms: rooms.map(present), auditLogs } as WorkspaceDataset;
  // Read pre-rename snapshots in place. A normal write must not fork a second set of guest records.
  const storedNames=new Map<string,string>();
  const values=new Map<string,unknown>();
  for(const row of attributes){
    const name=row.namespace.replace(/^luxora(Experience|ConciergeAccess)$/, 'maisonan$1');
    if(name!==row.namespace&&values.has(name))continue;
    storedNames.set(name,row.namespace);
    values.set(name,decode(row.payload));
  }
  return { state: { tx,dataset,roles,storedNames,attributes:values },records };
}

function retainPositions(rows: ReturnType<typeof businessEntries>, previous: Map<string, { position: number }>) {
  for (const collection of collections) {
    const current = rows.filter((row) => row.collection === collection);
    const anchors = current.flatMap((row, index) => {
      const position = previous.get(`${collection}/${row.recordId}`)?.position;
      return position === undefined ? [] : [{ index, position }];
    });
    if (!anchors.length || anchors.some((anchor, i) => i > 0 &&
        anchor.position - anchors[i - 1].position < anchor.index - anchors[i - 1].index)) continue;
    const first = anchors[0], last = anchors[anchors.length - 1];
    if (first.position - first.index < -2147483648 || last.position + current.length - last.index - 1 > 2147483647) continue;
    let position = first.position - first.index;
    for (const row of current) {
      row.position = previous.get(`${collection}/${row.recordId}`)?.position ?? position;
      position = row.position + 1;
    }
  }
}

async function save(tx: Prisma.TransactionClient, state: Workspace, before: {
  records: Awaited<ReturnType<Prisma.TransactionClient['businessRecord']['findMany']>>;
  rooms: Map<string, string>;
  groups: Map<string, string>;
  attributes: Map<string, string>;
  audits: Set<string>;
}, actor?: UserPersona) {
  let customerDataChanged = before.attributes.get(experienceNamespace) !== encode(state.attributes.get(experienceNamespace));
  const records = new Map(before.records.map((row) => [`${row.collection}/${row.recordId}`, row]));
  for (const room of state.dataset.rooms) {
    if (before.rooms.get(room.id) === encode(room)) continue;
    const { id, ...fields } = room;
    await tx.room.update({ where: { id }, data: {
      ...fields, guestName: fields.guestName ?? null, notes: fields.notes ?? null,
      vipTier: fields.vipTier ?? null, checkOutDate: fields.checkOutDate ?? null,
    } });
  }
  for (const group of state.dataset.hotelGroups) {
    if (before.groups.get(group.id) === encode(group)) continue;
    const { id, ...data } = group;
    await tx.hotelGroup.update({ where: { id }, data });
  }
  const changed = businessEntries(state.dataset);
  retainPositions(changed, records);
  for (const { payload, ...record } of changed) {
    const key = `${record.collection}/${record.recordId}`;
    const previous = records.get(key);
    records.delete(key);
    const content = encode(payload);
    const contentChanged = !previous || encode(previous.payload) !== content;
    if (!contentChanged && previous.position === record.position) continue;
    if (contentChanged && ['folios', 'stayRecords', 'reservations'].includes(record.collection)) customerDataChanged = true;
    const data = { ...record, payload: JSON.parse(content) as Prisma.InputJsonValue };
    await tx.businessRecord.upsert({
      where: { collection_recordId: { collection: record.collection, recordId: record.recordId } },
      update: data, create: data,
    });
  }
  for (const row of records.values()) {
    if (['folios', 'stayRecords', 'reservations'].includes(row.collection)) customerDataChanged = true;
    await tx.businessRecord.delete({ where: { collection_recordId: { collection: row.collection, recordId: row.recordId } } });
  }
  if (customerDataChanged || (await tx.customerProfile.count()) === 0) {
    const current = new Map((await tx.customerProfile.findMany()).map((row) => [row.hotelGroupId + '/' + row.guestId, row]));
    const experience = state.attributes.get(experienceNamespace) as ExperienceState | undefined ?? emptyExperience();
    const history = state.attributes.get(membershipHistoryNamespace) as MembershipHistory | undefined ?? new Map();
    const verifiedCustomers = new Set(experience.identities.filter((row) => row.portalVerified).map((row) => row.id));
    for (const group of state.dataset.hotelGroups) {
      const ids = state.dataset.properties.filter((property) => property.hotelGroupId === group.id).map((property) => property.id);
      for (const { guestId, name, email, phone, loyaltyTier, totalSpent, nights } of customerLedger(state.dataset, experience, ids)) {
        const previous = current.get(group.id + '/' + guestId);
        current.delete(group.id + '/' + guestId);
        if (previous?.loyaltyTier !== loyaltyTier && (previous || verifiedCustomers.has(guestId))) {
          const key = group.id + '/' + guestId;
          history.set(key, [...(history.get(key) ?? []), { tier: loyaltyTier, previousTier: previous?.loyaltyTier, at: new Date().toISOString() }]);
          state.attributes.set(membershipHistoryNamespace, history);
        }
        const values = { name, email: email ?? null, phone: phone ?? null, loyaltyTier, totalSpent: BigInt(totalSpent), nights };
        if (previous && Object.entries(values).every(([key, value]) => previous[key as keyof typeof values] === value)) continue;
        await tx.customerProfile.upsert({ where: { hotelGroupId_guestId: { hotelGroupId: group.id, guestId } },
          create: { hotelGroupId: group.id, guestId, ...values }, update: values });
      }
    }
    for (const { hotelGroupId, guestId } of current.values()) {
      await tx.customerProfile.delete({ where: { hotelGroupId_guestId: { hotelGroupId, guestId } } });
    }
  }
  for (const [name, data] of state.attributes) {
    if (before.attributes.get(name) === encode(data)) continue;
    const namespace=state.storedNames.get(name)??name;
    const payload = json(data);
    await tx.workspaceState.upsert({ where: { namespace }, create: { namespace, payload }, update: { payload } });
  }
  if (actor) {
    const audit = state.dataset.auditLogs.filter((entry) => !before.audits.has(entry.id));
    if (audit.length) await tx.auditLog.createMany({ data: audit.map((entry) => ({
      ...entry, hotelGroupId: actor.hotelGroupId, userId: actor.id, createdAt: new Date(entry.createdAt),
    })) });
  }
}

export function runWorkspace<T>(actor: UserPersona | undefined, work: () => Promise<T>, commit: (value: T) => boolean = () => true,
    lockBeforeRead = true): Promise<T> {
  return serializeDatabase(() => prisma.$transaction(async (tx) => {
    // SQLite acquires the writer lock before the application reads data used to validate a write.
    if (lockBeforeRead) await tx.workspaceState.upsert({
      where: { namespace: writeLock }, create: { namespace: writeLock, payload: 0 }, update: { payload: 0 },
    });
    const { state, records } = await load(tx, actor);
    const before = {
      records,
      rooms: new Map(state.dataset.rooms.map((row) => [row.id, encode(row)])),
      groups: new Map(state.dataset.hotelGroups.map((row) => [row.id, encode(row)])),
      attributes: new Map([...state.attributes].map(([key, value]) => [key, encode(value)])),
      audits: new Set(state.dataset.auditLogs.map((row) => row.id)),
    };
    const result = await local.run(state, work);
    if (!commit(result)) throw new WorkspaceRollback(result);
    await save(tx, state, before, actor);
    return result;
  }, { timeout: 30_000 })).catch((error: unknown) => {
    if (error instanceof WorkspaceRollback) return error.result as T;
    throw error;
  });
}

export function readDashboardWorkspace<T>(actor: UserPersona, work: () => Promise<T>): Promise<T> {
  // Bound the SQLite connection queue as well as writers competing with long reporting reads.
  return serializeDatabase(() => prisma.$transaction(async (tx) => {
    const { state } = await load(tx, actor, true);
    return local.run(state, work);
  }, { timeout: 15_000 }));
}

