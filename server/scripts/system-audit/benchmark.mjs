import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { resolve, basename, dirname } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';
import { backupDatabase } from '../sqlite-backup.mjs';
import { database, databaseUrl, demo, isolatedEnv, server, ensureSandbox, assertFile } from './paths.mjs';
import { readDemoCredentials } from './demoCredentials.mjs';

ensureSandbox();
const args = process.argv.slice(2);
const output = resolve(demo, 'v6-benchmark.json');
const fixture = resolve(demo, 'DEMO_ACCOUNTS.local.md');
assertFile(fixture);
assertFile(output);
const logins = new Map(readDemoCredentials(await readFile(fixture, 'utf8')).map(({ email, password }) => [email, password]));
const userDirectory = new PrismaClient({ datasourceUrl: databaseUrl(database) });
const staffEmails = new Map((await userDirectory.user.findMany({ select: { id: true, email: true } }))
  .map(({ id, email }) => [id, email]));
await userDirectory.$disconnect();
const temporary = await mkdtemp(resolve(demo, 'v6-load-'));
const original = resolve(temporary, 'base.db');
const secret = randomBytes(32).toString('base64url');
const origin = 'http://localhost:14602';
const live = resolve(server, 'dist/index.js');
const capturedBaseline = args[args.indexOf('--before') + 1];
const before = args.includes('--before') ? resolve(demo, capturedBaseline || '', 'index.js') : undefined;
if (before && (!basename(dirname(before)).startsWith('v6-baseline-build-') || dirname(dirname(before)) !== demo)) {
  throw new Error('Expected an isolated baseline build name in .audit-demo');
}
const levels = [1, 5, 10, 20, 50];
const datasets = [['A', 200, 420], ['B', 1000, 5000], ['C', 5000, 20000]];
const report = { testedAt: new Date().toISOString(), matrix: [], concurrency: [] };
const children = new Set();
const round = (value) => Math.round(value * 100) / 100;

async function service(entry, dbFile, port) {
  const child = spawn(process.execPath, ['--import', new URL('./local-fetch.mjs', import.meta.url).href,
    '--require', resolve(server, 'scripts/system-audit/benchmark-profile.cjs'), entry], {
    cwd: server, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    env: { ...isolatedEnv(database, port, origin), MAISONAN_SQLITE_URL: databaseUrl(dbFile),
      MAISONAN_JWT_SECRET: secret, MAISONAN_BENCH_ENTRY: entry },
  });
  children.add(child);
  child.once('exit', () => children.delete(child));
  for (let i = 0; i < 100 && child.exitCode === null; i++) {
    try {
      const response = await fetch('http://127.0.0.1:' + port + '/api/v1/health', { signal: AbortSignal.timeout(1200) });
      if (response.ok) return { port, child };
    } catch { /* Start on loopback before sending requests. */ }
    await wait(150);
  }
  throw new Error('Could not start the isolated backend on port ' + port);
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}

async function call(host, path, body, cookie, method) {
  const response = await fetch('http://127.0.0.1:' + host.port + '/api/' + path, {
    method: method || (body ? 'POST' : 'GET'), signal: AbortSignal.timeout(25_000),
    headers: { Origin: origin, 'X-MaisonAn-Request': '1', ...(cookie && { Cookie: cookie }), ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  return { status: response.status, payload: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

async function login(host, role, suffix) {
  const email = role === 'staff' ? staffEmails.get('demo-staff-' + suffix) : 'audit-guest-' + suffix + '@example.com';
  const password = logins.get(email);
  assert.ok(password, 'Synthetic account is missing');
  const result = await call(host, (role === 'guest' ? 'aurelia' : 'auth') + '/login', { email, password });
  assert.equal(result.status, 200);
  assert.ok(result.cookie);
  return result.cookie;
}

async function sample(instance) {
  const reply = once(instance.child, 'message');
  instance.child.send('sample');
  return (await reply)[0];
}

async function load(entry, dbFile, label, phase) {
  const instance = await service(entry, dbFile, 14635);
  try {
    const cookie = await login(instance, 'staff', '001');
    const path = 'v1/dashboard/executive';
    assert.equal((await call(instance, path, null, cookie)).status, 200);
    for (const concurrency of levels) {
      const start = await sample(instance);
      const begin = performance.now();
      const times = [];
      let errors = 0;
      await Promise.all(Array.from({ length: concurrency }, async () => {
        const then = performance.now();
        try { if ((await call(instance, path, null, cookie)).status !== 200) errors++; } catch { errors++; }
        times.push(performance.now() - then);
      }));
      const elapsed = performance.now() - begin;
      const end = await sample(instance);
      times.sort((a, b) => a - b);
      const percentile = (p) => round(times[Math.ceil(times.length * p) - 1]);
      const row = { dataset: label, phase, concurrency, errors, mean: round(times.reduce((a, b) => a + b, 0) / times.length),
        p50: percentile(.5), p95: percentile(.95), p99: percentile(.99), throughput: round((times.length - errors) * 1000 / elapsed),
        queriesPerRequest: round((end.queries - start.queries) / times.length), parameterBytes: end.parameterBytes - start.parameterBytes,
        queryMilliseconds: end.queryMilliseconds - start.queryMilliseconds, lockQueries: end.lockQueries - start.lockQueries,
        lockQueryMilliseconds: end.lockMilliseconds - start.lockMilliseconds,
        cpuMilliseconds: round((end.cpu.user + end.cpu.system - start.cpu.user - start.cpu.system) / 1000), rssMiB: round(end.memory / 1048576) };
      report.matrix.push(row);
      console.log(JSON.stringify(row));
      await writeFile(output, JSON.stringify(report, null, 2));
    }
  } finally { await stop(instance.child); }
}

async function measureBooking(entry, original, phase) {
  const dbFile = resolve(temporary, 'booking-' + phase + '.db');
  await backupDatabase(original, dbFile);
  const instance = await service(entry, dbFile, 14635);
  try {
    const cookie = await login(instance, 'guest', '001');
    const { payload: catalog } = await call(instance, 'aurelia/catalog');
    const checkIn = new Date(Date.parse(catalog.today) + 112 * 86400000);
    const checkOut = new Date(checkIn.getTime() + 86400000);
    const fields = { checkIn: checkIn.toISOString().slice(0, 10), checkOut: checkOut.toISOString().slice(0, 10),
      roomTypeId: catalog.rooms[0].id, people: 2 };
    const quote = await call(instance, 'aurelia/rooms/quote', fields, cookie);
    assert.ok(quote.payload.available);
    const before = await sample(instance);
    const start = performance.now();
    const response = await call(instance, 'aurelia/rooms/book', { ...fields, total: quote.payload.total, requestId: randomUUID() }, cookie);
    const duration = round(performance.now() - start);
    const after = await sample(instance);
    assert.equal(response.status, 200);
    const result = { phase, duration, queries: after.queries - before.queries, writes: after.writeQueries - before.writeQueries,
      writeParameterBytes: after.writeBytes - before.writeBytes, lockQueryMilliseconds: after.lockMilliseconds - before.lockMilliseconds };
    (report.bookingWrite ??= []).push(result);
    console.log(JSON.stringify({ bookingWrite: result }));
  } finally { await stop(instance.child); }
}

async function scale(dbFile, customers, bookings) {
  const db = new PrismaClient({ datasourceUrl: databaseUrl(dbFile) });
  try {
    const template = await db.businessRecord.findFirstOrThrow({ where: { collection: 'reservations', property: { code: 'AUR-GRAND-SGN' } } })
      .catch(() => db.businessRecord.findFirstOrThrow({ where: { collection: 'reservations' } }));
    const property = await db.property.findUniqueOrThrow({ where: { id: template.propertyId } });
    const initialCustomers = await db.customerProfile.count();
    const initialBookings = await db.businessRecord.count({ where: { collection: 'reservations' } });
    for (let i = initialCustomers; i < customers; i += 250) {
      await db.customerProfile.createMany({ data: Array.from({ length: Math.min(250, customers - i) }, (_, offset) => {
        const id = i + offset;
        return { hotelGroupId: property.hotelGroupId, guestId: 'bench-guest-' + id, name: 'Benchmark ' + id,
          email: 'benchmark-' + id + '@example.com', loyaltyTier: 'MEMBER', nights: 0, totalSpent: 0 };
      }) });
    }
    let payloadBytes = 0;
    const guests = await db.customerProfile.findMany({ select: { guestId: true }, where: { hotelGroupId: property.hotelGroupId } });
    for (let i = initialBookings; i < bookings; i += 250) {
      await db.businessRecord.createMany({ data: Array.from({ length: Math.min(250, bookings - i) }, (_, offset) => {
        const number = i + offset, id = 'bench-res-' + number;
        const payload = { ...template.payload, id, guestId: guests[number % guests.length].guestId, guestName: 'Benchmark',
          guestEmail: null, guestPhone: null, confirmationCode: 'BENCH-' + number, status: 'CANCELLED', paidAmount: 0,
          allotmentId: null, rooms: template.payload.rooms.map((room, n) => ({ ...room, id: id + '-' + n, reservationId: id,
            status: 'CANCELLED', roomId: null, roomNumber: null })) };
        payloadBytes += Buffer.byteLength(JSON.stringify(payload));
        return { collection: 'reservations', recordId: id, propertyId: property.id, position: 100000 + number, payload };
      }) });
    }
    assert.equal(await db.customerProfile.count(), customers);
    assert.equal(await db.businessRecord.count({ where: { collection: 'reservations' } }), bookings);
    (report.datasets ??= []).push({ customers, bookings, addedBookingPayloadBytes: payloadBytes });
  } finally { await db.$disconnect(); }
}

async function concurrency(dbFile) {
  const [a, b] = [await service(live, dbFile, 14635), await service(live, dbFile, 14636)];
  const db = new PrismaClient({ datasourceUrl: databaseUrl(dbFile) });
  const results = report.concurrency;
  const record = (name, responses) => {
    results.push({ scenario: name, http: responses.map((response) => response.status) });
    console.log(JSON.stringify(results.at(-1)));
  };
  const addDays = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
  try {
    const owner = await login(a, 'staff', '001');
    const guestA = await login(a, 'guest', '001');
    const guestB = await login(b, 'guest', '002');
    const { payload: catalog } = await call(a, 'aurelia/catalog');
    const roomTypeId = catalog.rooms[0].id;
    const { propertyId } = await db.roomType.findUniqueOrThrow({ where: { id: roomTypeId } });
    const last = await db.room.findFirstOrThrow({ where: { roomTypeId, occupancyStatus: 'VACANT', availabilityStatus: 'OPEN' }, select: { id: true } });
    await db.room.updateMany({ where: { roomTypeId, id: { not: last.id } }, data: { availabilityStatus: 'BLOCKED' } });
    async function quote(days, cookie) {
      const checkIn = addDays(catalog.today, days);
      const body = { roomTypeId, checkIn, checkOut: addDays(checkIn, 1), people: 2 };
      const quote = await call(a, 'aurelia/rooms/quote', body, cookie);
      assert.ok(quote.payload.available, 'Fixture night already sold out');
      return { ...body, total: quote.payload.total, requestId: randomUUID() };
    }
    async function assertLastRoom(scenario, requests, date) {
      record(scenario, requests);
      assert.equal(requests.filter((request) => [200, 201].includes(request.status)).length, 1);
      assert.ok(requests.every((request) => [200, 201, 400, 409, 503].includes(request.status)));
      const rows = await db.businessRecord.findMany({ where: { collection: 'reservations', propertyId }, select: { payload: true } });
      assert.equal(rows.filter((row) => row.payload.checkInDate === date &&
        row.payload.status === 'CONFIRMED' && row.payload.rooms.some((item) => item.roomTypeId === roomTypeId)).length, 1);
    }
    const q = await quote(100, guestA), other = { ...q, requestId: randomUUID() };
    await assertLastRoom('Two guests competing for the last room across processes', await Promise.all([
      call(a, 'aurelia/rooms/book', q, guestA), call(b, 'aurelia/rooms/book', other, guestB),
    ]), q.checkIn);
    const next = await quote(104, guestA);
    await assertLastRoom('PMS and Aurelia competing for the last room', await Promise.all([
      call(a, 'v1/operations/reservations', { propertyId, reservationType: 'INDIVIDUAL', guestName: 'Synthetic PMS walk-in', bookingChannel: 'DIRECT_WEB',
        checkInDate: next.checkIn, checkOutDate: next.checkOut, rooms: [{ roomTypeId }] }, owner),
      call(b, 'aurelia/rooms/book', next, guestA),
    ]), next.checkIn);
    const repeat = await quote(106, guestA);
    const replies = await Promise.all([call(a, 'aurelia/rooms/book', repeat, guestA), call(b, 'aurelia/rooms/book', repeat, guestA)]);
    record('Concurrent retry of the same customer request', replies);
    assert.ok(replies.every((reply) => [200, 201].includes(reply.status)));
    assert.ok(replies[0].payload.reservationId && replies[0].payload.reservationId === replies[1].payload.reservationId);
    assert.equal(await db.businessRecord.count({ where: { collection: 'folios', propertyId, recordId: { not: '' } } }) > 0, true);
    const folios = await db.businessRecord.findMany({ where: { collection: 'folios', propertyId }, select: { payload: true } });
    assert.equal(folios.filter((folio) => folio.payload.reservationId === replies[0].payload.reservationId).length, 1);
    const folio = folios.find((row) => row.payload.reservationId === replies[0].payload.reservationId).payload;
    const payment = { folioId: folio.id };
    const paid = await Promise.all([call(a, 'aurelia/demo-payment', payment, guestA), call(b, 'aurelia/demo-payment', payment, guestA)]);
    record('Concurrent retry of the same simulated payment', paid);
    assert.ok(paid.every((reply) => reply.status === 200));
    const ledger = await db.businessRecord.findUniqueOrThrow({ where: { collection_recordId: { collection: 'folios', recordId: folio.id } } });
    assert.equal(ledger.payload.payments.length, 1);
    assert.equal(ledger.payload.totalPayments, folio.balance);

    const existing = await db.businessRecord.findMany({ where: { collection: 'stayRecords', propertyId }, select: { payload: true } });
    let checkedIn;
    for (const candidate of existing.filter((row) => row.payload.status === 'CHECKED_IN')) {
      const row = await db.businessRecord.findUnique({ where: { collection_recordId: {
        collection: 'folios', recordId: candidate.payload.folioId,
      } } });
      if (row?.payload.status === 'OPEN' && row.payload.balance >= 0) {
        checkedIn = { stay: candidate.payload, folio: row.payload };
        break;
      }
    }
    assert.ok(checkedIn, 'Benchmark fixture needs a checked-in guest');
    const folioPath = 'v1/operations/front-desk/folios/' + checkedIn.folio.id;
    if (checkedIn.folio.balance) {
      assert.equal((await call(a, folioPath + '/payments', {
        amount: checkedIn.folio.balance, method: 'CASH', referenceNo: 'RACE-CHECKOUT',
      }, owner)).status, 201);
    }
    const checkout = 'v1/operations/front-desk/stays/' + checkedIn.stay.id + '/check-out';
    const services = await Promise.all([call(a, checkout, {}, owner), call(b, folioPath + '/charges',
      { category: 'LAUNDRY', description: 'Race service charge', quantity: 1, unitPrice: 90000 }, owner)]);
    record('Checkout versus last service charge', services);
    assert.equal(services.filter((entry) => entry.status < 300).length, 1);
    const refreshed = await db.businessRecord.findUniqueOrThrow({ where: { collection_recordId: { collection: 'folios', recordId: checkedIn.folio.id } } });
    assert.equal(refreshed.payload.balance, services[0].status < 300 ? 0 : 90000);

    const tasks = await db.businessRecord.findMany({ where: { collection: 'housekeepingTasks', propertyId }, select: { payload: true } });
    const task = tasks.find((row) => row.payload.status === 'PENDING')?.payload;
    assert.ok(task, 'Benchmark fixture needs a pending housekeeping task');
    const taskUrl = 'v1/operations/housekeeping-tasks/' + task.id;
    const version = task.revision ?? 0;
    const changes = await Promise.all([
      call(a, taskUrl, { expectedRevision: version, priority: 'HIGH' }, owner, 'PATCH'),
      call(b, taskUrl, { expectedRevision: version, status: 'IN_PROGRESS' }, owner, 'PATCH'),
    ]);
    record('Competing housekeeping task edits from the same revision', changes);
    assert.equal(changes.filter((entry) => entry.status === 200).length, 1);
    assert.equal(changes.filter((entry) => entry.status === 400).length, 1);
    const storedTask = await db.businessRecord.findUniqueOrThrow({ where: { collection_recordId: { collection: 'housekeepingTasks', recordId: task.id } } });
    assert.equal(storedTask.payload.revision, version + 1);
  } finally {
    await db.$disconnect();
    await Promise.all([stop(a.child), stop(b.child)]);
  }
}

async function pushSchema(dbFile) {
  const child = spawn(process.execPath, ['scripts/database.mjs', 'push'], {
    cwd: server, windowsHide: true, stdio: 'ignore',
    env: { ...isolatedEnv(database), MAISONAN_SQLITE_URL: databaseUrl(dbFile) },
  });
  const [status] = await once(child, 'exit');
  assert.equal(status, 0, 'Could not apply the additive SQLite index on the benchmark copy');
}

try {
  await backupDatabase(database, original);
  if (before) {
    await measureBooking(before, original, 'before');
    await measureBooking(live, original, 'after');
  }
  if (!args.includes('--concurrency-only')) {
    for (const [label, customers, bookings] of datasets) {
      const dbFile = resolve(temporary, label + '.db');
      await backupDatabase(original, dbFile);
      await scale(dbFile, customers, bookings);
      if (before && !args.includes('--after-only')) await load(before, dbFile, label, 'before');
      await pushSchema(dbFile);
      await load(live, dbFile, label, 'after');
    }
  }
  if (!args.includes('--matrix-only')) {
    const dbFile = resolve(temporary, 'race.db');
    await backupDatabase(original, dbFile);
    await concurrency(dbFile);
  }
} finally {
  await Promise.all([...children].map(stop));
  await writeFile(output, JSON.stringify(report, null, 2));
  // Each path is known and located in the newly created benchmark directory.
  for (const name of ['base', 'A', 'B', 'C', 'race', 'booking-before', 'booking-after']) {
    for (const suffix of ['', '-shm', '-wal', '-journal']) {
      await rm(resolve(temporary, name + '.db' + suffix), { force: true }).catch(() => {});
    }
  }
  await rmdir(temporary).catch(() => {});
}

