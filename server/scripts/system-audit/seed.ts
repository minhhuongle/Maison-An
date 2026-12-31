import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import { prisma } from '../../src/dataAccess/prisma/client';
import { runWorkspace, workspace } from '../../src/dataAccess/prisma/workspaceStore';
import { ROLE_DEFINITIONS, resolveEffectiveScope } from '../../src/domain/services/rbacPolicy';
import { experienceNamespace } from '../../src/domain/entities/experience';
import { businessDate } from '../../src/intelligence/operatingSignals';
import { workforceService } from '../../src/application/services/workforceService';
import { fixtures } from './fixtures';
import { auditDemoMarker, isLocalAuditDemo, samplePasswordMarker } from '../../src/runtime';
import { initializeAureliaDemo } from '../../src/application/services/aureliaAccess';

async function seed() {
  const { assertFile, database, databaseUrl, demo, ensureSandbox } = await import('./paths.mjs');
  ensureSandbox();
  if (process.env.MAISONAN_SQLITE_URL !== databaseUrl(database)) throw new Error('Seed chỉ ghi vào SQLite demo.');
  const marker = auditDemoMarker;
  const dry = process.argv.includes('--dry-run');
  const credentials = resolve(demo, 'DEMO_ACCOUNTS.local.md');
  assertFile(credentials);
  const prior = existsSync(database) ? await prisma.workspaceState.findUnique({ where: { namespace: marker } }) : null;
  if (prior && !dry) {
    if (!existsSync(credentials)) throw new Error('Seed đã tồn tại. Tệp đăng nhập cục bộ không tìm thấy.');
    console.log('UNCHANGED', JSON.stringify(prior.payload));
    return;
  }
  const today = prior && typeof prior.payload === 'object' && prior.payload !== null && !Array.isArray(prior.payload)
    ? String(prior.payload.businessDate) : businessDate();
  const { data, experience, people, preferences, workforce, periods, loginGuestIndexes } = fixtures(today);
  const plan = {
    businessDate: today, properties: data.properties.length, rooms: data.rooms.length, personnel: people.length,
    activeStaff: people.filter((person) => person.active).length, staffLogins: people.filter((person) => person.login).length,
    profiles: experience.identities.length, domesticProfiles: 140, internationalProfiles: 60, guestLogins: loginGuestIndexes.length,
    reservations: data.reservations.length, stayRecords: data.stayRecords.length, experienceBookings: experience.bookings.length,
    folios: data.folios.length, payments: data.folios.flatMap((folio) => folio.payments).length,
    refunds: data.folios.flatMap((folio) => folio.refunds).length, attendanceShifts: workforce.shifts.length,
    payrollPeriods: periods, payrollDrafts: periods.length * data.properties.length,
  };
  if (dry) {
    console.log('DRY_RUN', JSON.stringify(plan));
    return;
  }
  if (!isLocalAuditDemo()) throw new Error('Mật khẩu mẫu chỉ được tạo trong SQLite demo cục bộ.');

  // The empty directory is an exclusive lock across processes, including concurrent seed attempts.
  const lock = resolve(demo, 'seed.lock');
  mkdirSync(lock, { mode: 0o700 });
  let wroteCredentials = false;
  try {
    if (existsSync(credentials)) throw new Error('Có tệp đăng nhập demo cũ. Kiểm tra trước khi tạo dữ liệu mới.');
    const admin = people[0].persona;
    const finance = people.find(({ persona }) => persona.roleCode === 'FINANCE_AUDITOR')!.persona;
    const rows: string[] = [];
    const access = { accounts: new Map(), sessions: new Map(), challenges: new Map() };
    const accounts = await Promise.all(people.map(async ({ persona, login, active }) => {
      const password = login ? '123456' : randomBytes(24).toString('base64url');
      if (login) rows.push(`| Nhân sự | ${persona.title} · ${persona.scopeLevel} | ${persona.email} | ${password} |`);
      return { id: persona.id, fullName: persona.fullName, email: persona.email, title: persona.title, department: persona.department,
        passwordHash: await bcrypt.hash(password, login ? 12 : 10), isActive: active, status: active ? 'ACTIVE' : 'SUSPENDED' };
    }));
    for (const person of loginGuestIndexes.map((i) => experience.identities[i])) {
      const password = '123456';
      const scenario = ['Chưa đặt chỗ', 'Sắp đến', 'Đang ở', 'Đã trả phòng', 'Khách VIP'][access.accounts.size];
      rows.push(`| Khách | ${scenario} | ${person.email} | ${password} |`);
      access.accounts.set(admin.hotelGroupId + '/' + person.email, { ...person, passwordHash: await bcrypt.hash(password, 12), demo: 'SIGNUP' });
    }
    const accountDoc = ['# Tài khoản demo cục bộ', '', 'Chỉ dùng với cơ sở dữ liệu trong .audit-demo.',
      '', '| Cổng | Vai trò / kịch bản | Email | Mật khẩu |', '| --- | --- | --- | --- |', ...rows, ''].join('\n');
    const ownerScope = resolveEffectiveScope(admin, {}, data.properties);
    const financeScope = resolveEffectiveScope(finance, {}, data.properties);
    await runWorkspace(admin, async () => {
      const { tx, dataset, attributes } = workspace();
      if (await tx.hotelGroup.count() || await tx.user.count() || await tx.businessRecord.count() || await tx.workspaceState.count()) {
        throw new Error('SQLite demo phải trống trước lần chạy seed đầu tiên.');
      }
      await tx.hotelGroup.createMany({ data: data.hotelGroups });
      await tx.brand.createMany({ data: data.brands });
      await tx.property.createMany({ data: data.properties });
      await tx.building.createMany({ data: data.buildings });
      await tx.floor.createMany({ data: data.floors });
      await tx.roomType.createMany({ data: data.roomTypes });
      await tx.room.createMany({ data: data.rooms });
      await tx.role.createMany({ data: Object.values(ROLE_DEFINITIONS) });
      await tx.user.createMany({ data: accounts });
      await tx.userAssignment.createMany({ data: people.map(({ persona }) => ({
        userId: persona.id, roleCode: persona.roleCode, scopeLevel: persona.scopeLevel, hotelGroupId: persona.hotelGroupId,
        brandId: persona.brandId, propertyId: persona.propertyId,
      })) });
      Object.assign(dataset, data);
      attributes.set(experienceNamespace, experience);
      attributes.set('aurelia/access', access);
      attributes.set('guestService/profiles', preferences);
      attributes.set('workforce', workforce);
      for (const property of data.properties) {
        for (const period of periods) {
          const draft = period === periods[2] ? await workforceService.run(ownerScope, { propertyId: property.id, period }) :
            await workforceService.lockAttendance(ownerScope, { propertyId: property.id, period });
          if (period !== periods[2]) workforceService.approve(ownerScope, { id: draft.id });
          if (period === periods[0]) workforceService.approve(financeScope, { id: draft.id });
        }
      }
      attributes.set(marker, plan);
      attributes.set(samplePasswordMarker, { enabled: true });
      const file = openSync(credentials, 'wx', 0o600);
      wroteCredentials = true;
      try {
        writeFileSync(file, accountDoc, 'utf8');
      } finally {
        closeSync(file);
      }
    }, () => true, false);
    console.log('CREATED', JSON.stringify(plan));
  } catch (error) {
    if (wroteCredentials) rmSync(credentials);
    throw error;
  } finally {
    rmdirSync(lock);
  }
}

seed().then(() => {
  if (!process.argv.includes('--dry-run')) return initializeAureliaDemo();
}).catch((error: unknown) => {
  // Prisma diagnostics may include the rejected row. Keep credentials and identities out of terminal logs.
  if (error instanceof Error && error.name === 'Error' && !error.message.includes('\n')) console.error(error.message);
  else {
    const detail = error instanceof Error ? error.message.match(/Unknown argument `\w+`|Argument `\w+` is missing|Invalid value for argument `\w+`/)?.[0] : undefined;
    console.error('Seed thất bại', error instanceof Error ? error.name : 'Unknown error', detail ?? '');
  }
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
