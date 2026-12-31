import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, renameSync, mkdirSync, rmdirSync } from 'node:fs';
import { resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient, type Prisma } from '@prisma/client';
import { assertFile, database, databaseUrl, demo, ensureSandbox, ui } from './paths.mjs';
import { readDemoCredentials, renderDemoCredentials } from './demoCredentials.mjs';
import { demoStaffById, legacyDemoEmail } from './demoStaff';
import { writeDemoWorkbook } from './demoWorkbook';
import { auditDemoMarker, isLocalAuditDemo, samplePasswordMarker } from '../../src/runtime';
import { ROLE_DEFINITIONS } from '../../src/domain/services/rbacPolicy';
import type { DataScopeLevel, RoleCode } from '../../src/domain/entities/hospitality';
import { demoLoginRoles } from './fixtures';

const marker = auditDemoMarker;
const samplePassword = '123456';
type GuestAccount = { id: string; name:string; propertyId:string; email: string; demo?: string; passwordHash: string; passwordChangedAt?: string };
function guestPayload(value:unknown):GuestAccess {
 const result=value as GuestAccess;
 for(const map of [result.accounts,result.sessions]){
  const old=map as unknown as Record<string,unknown>;
  if(!old.$maisonanMap&&Array.isArray(old.$luxoraMap)){
   old.$maisonanMap=old.$luxoraMap;delete old.$luxoraMap;
  }
 }
 return result;
}
type GuestAccess = { accounts: { $maisonanMap: [string, GuestAccount][] }; sessions: { $maisonanMap: [string, { guestId: string }][] } };
const credentials = resolve(demo, 'DEMO_ACCOUNTS.local.md');
const pending = resolve(demo, 'DEMO_ACCOUNTS.pending.local.md');
const workbook = resolve(demo, 'MAISONAN_DEMO_ACCOUNTS.xlsx');
const workbookPending = resolve(demo, 'MAISONAN_DEMO_ACCOUNTS.pending.xlsx');
const includeProperty = { assignment: { include: { property: true } } } as const;
type Staff = Prisma.UserGetPayload<{ include: typeof includeProperty }>;
type StaffSample = { id: string; email: string; fullName: string; title: string; roleCode: RoleCode;
  scopeLevel: DataScopeLevel; brandId?: string; propertyId?: string; department?: string };

function assertAssignment(account: StaffSample, user: Staff) {
  const assignment = user.assignment;
  if (![account.email, legacyDemoEmail(account.id)].includes(user.email) || user.status !== 'ACTIVE' || !user.isActive ||
      !assignment || assignment.roleCode !== account.roleCode || assignment.scopeLevel !== account.scopeLevel ||
      assignment.propertyId !== (account.propertyId ?? null) ||
      assignment.brandId !== (account.brandId ?? assignment.property?.brandId ?? null) ||
      (account.department !== undefined && user.department !== account.department)) {
    throw new Error('Hồ sơ demo đã khác phạm vi dự kiến: ' + account.id);
  }
  return assignment;
}

async function exportWorkbook(db: PrismaClient, rows: ReturnType<typeof readDemoCredentials>) {
  const [staff, roles, access, properties] = await Promise.all([
    db.user.findMany({ include: { assignment: { include: { property: true, brand: true } } }, orderBy: { id: 'asc' } }),
    db.role.findMany({ orderBy: { code: 'asc' } }),
    db.workspaceState.findUnique({ where: { namespace: 'aurelia/access' } }),
    db.property.findMany({ select: { id: true, name: true } }),
  ]);
  const accounts = access?.payload ? guestPayload(access.payload).accounts.$maisonanMap : [];
  const propertyNames = new Map(properties.map(({ id, name }) => [id, name]));
  const issued = new Set(rows.map(({ email }) => email));
  const roleDescriptions = new Map(roles.map(({ code, description }) => [code, description]));
  const headings = ['STT', 'Mã tài khoản', 'Họ tên', 'Email đăng nhập', 'Chức danh', 'Role code', 'Department', 'Property',
    'Data scope', 'Account status', 'Chú thích quyền hạn', 'Vị trí lấy thông tin đăng nhập demo'];
  const info = 'DEMO_ACCOUNTS.local.md (cùng thư mục)';
  const location = (email: string) => issued.has(email) ? info : 'Chưa cấp thông tin đăng nhập demo';
  const staffRows = (people: typeof staff) => [headings, ...people.map((person, i) => {
    const a = person.assignment, area = a?.property?.name ?? a?.brand?.name ?? '';
    const permissions = (a && roleDescriptions.get(a.roleCode) || '') + (area ? ' · ' + area : '');
    return [i + 1, person.id, person.fullName, person.email, person.title, a?.roleCode ?? '', person.department,
      a?.property?.name ?? '', a?.scopeLevel ?? '', person.status, permissions, location(person.email)];
  })];
  const management = staff.filter((user) => user.assignment && user.assignment.roleCode !== 'STAFF');
  const sheets = [
    { name: '01_Management', rows: staffRows(management) },
    { name: '02_Employees', rows: staffRows(staff.filter((user) => !management.includes(user))) },
    { name: '03_Customers', rows: [headings, ...accounts.map(([, guest], i) => [
      i + 1, guest.id, guest.name, guest.email, 'Khách Aurelia', 'GUEST', '', propertyNames.get(guest.propertyId) ?? '',
      'SELF', 'REGISTERED', 'Hồ sơ và đặt chỗ thuộc phiên khách', location(guest.email),
    ])] },
    { name: '04_Role_Permission', rows: [['Role code', 'Tên vai trò', 'Phạm vi mặc định', 'Quyền', 'Diễn giải'],
      ...roles.map((role) => [role.code, role.name, role.defaultScope,
        Array.isArray(role.permissions) ? role.permissions.join(', ') : '', role.description])] },
    { name: '05_Login_Guide', rows: [['Mục', 'Hướng dẫn'], ['Khởi động', 'Chạy npm run demo:audit trong maisonan'],
      ['Quản trị', ui + '/login'], ['Khách Aurelia', ui + '/aurelia-saigon'], ['Thông tin đăng nhập', info],
      ['Phạm vi', 'Dữ liệu thử nghiệm cục bộ. Tài khoản chỉ thấy nghiệp vụ trong phạm vi được cấp.'],
      ['Hiện trạng', 'ACTIVE là tài khoản hoạt động. Cột vị trí lấy thông tin đăng nhập xác định tài khoản cấp cho demo.']] },
  ];
  if (sheets.some(({ rows: lines }) => lines.some((line) => line.some((cell) =>
    typeof cell === 'string' && rows.some(({ password }) => cell.includes(password)))))) {
    throw new Error('Phát hiện thông tin bí mật trong dữ liệu bảng tính.');
  }
  writeFileSync(workbookPending, writeDemoWorkbook(sheets), { mode: 0o600 });
  try {
    renameSync(workbookPending, workbook);
    return workbook;
  } catch (error) {
    // Excel can hold the existing workbook open on Windows.
    if (process.platform !== 'win32' || !['EPERM', 'EBUSY', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? '') || !existsSync(workbook)) throw error;
    const alternate = resolve(demo, `MAISONAN_DEMO_ACCOUNTS-${randomUUID().slice(0, 8)}.xlsx`);
    assertFile(alternate);
    renameSync(workbookPending, alternate);
    return alternate;
  }
}

async function main() {
  ensureSandbox();
  if (process.env.MAISONAN_SQLITE_URL !== databaseUrl(database) || !isLocalAuditDemo()) {
    throw new Error('Lệnh này chỉ được chạy qua provision:demo trên SQLite demo đã seed.');
  }
  [credentials, pending, workbook, workbookPending].forEach(assertFile);
  const lock = resolve(demo, 'seed.lock');
  mkdirSync(lock, { mode: 0o700 });
  const db = new PrismaClient({ datasourceUrl: databaseUrl(database) });
  try {
    const seed = await db.workspaceState.findUnique({ where: { namespace: marker } });
    if (!seed?.payload || typeof seed.payload !== 'object' || Array.isArray(seed.payload)) {
      throw new Error('SQLite này chưa có dấu mốc seed demo. Dừng đồng bộ.');
    }
    const resume = existsSync(pending);
    const rows = readDemoCredentials(readFileSync(resume ? pending : credentials, 'utf8'));
    const access = await db.workspaceState.findUniqueOrThrow({ where: { namespace: 'aurelia/access' } });
    const guestAccess = guestPayload(access.payload);
    const seedGuests = guestAccess.accounts.$maisonanMap.filter(([, account]) => account.demo === 'SIGNUP' &&
      /^audit-guest-00[1-5]$/.test(account.id) && account.email === account.id + '@example.com');
    if (seedGuests.length !== 5) throw new Error('Thiếu một hoặc nhiều tài khoản khách mẫu.');
    const guestChanges = new Map<string, string>();
    let credentialChanges = false;
    for (const [, guest] of seedGuests) {
      const issued = rows.find((row) => row.email === guest.email && row.type === 'Khách');
      if (!issued) throw new Error('Thiếu dòng đăng nhập của khách mẫu: ' + guest.id);
      if (issued.password !== samplePassword) { issued.password = samplePassword; credentialChanges = true; }
      if (!await bcrypt.compare(samplePassword, guest.passwordHash)) guestChanges.set(guest.id, await bcrypt.hash(samplePassword, 12));
    }
    const changes = [];
    const issuedStaffIds = new Set([...demoLoginRoles.keys(), ...demoStaffById.keys()]);
    for (const id of issuedStaffIds) {
      const user = await db.user.findUnique({ where: { id }, include: includeProperty });
      if (!user) throw new Error('Thiếu hồ sơ seed tương ứng: ' + id);
      const seeded = demoLoginRoles.get(id);
      const named = demoStaffById.get(id);
      const roleCode = named?.roleCode ?? seeded?.role;
      if (!roleCode) throw new Error('Thiếu cấu hình tài khoản mẫu: ' + id);
      const account: StaffSample = named ?? { id, email: legacyDemoEmail(id), fullName: user.fullName, title: user.title,
        roleCode, scopeLevel: ROLE_DEFINITIONS[roleCode].defaultScope, propertyId: seeded?.property, department: seeded?.department };
      assertAssignment(account, user);
      const conflict = await db.user.findUnique({ where: { email: account.email }, select: { id: true } });
      if (conflict && conflict.id !== user.id) throw new Error('Một hồ sơ khác đang sử dụng email mục tiêu: ' + account.id);

      const valid = await bcrypt.compare(samplePassword, user.passwordHash);
      const replacement = { type: 'Nhân sự', email: account.email, label: account.title + ' · ' + account.scopeLevel, password: samplePassword };
      const index = rows.findIndex(({ email }) => email === user.email || email === account.email);
      if (index === -1) { rows.push(replacement); credentialChanges = true; }
      else if (rows[index].email !== replacement.email || rows[index].label !== replacement.label || rows[index].password !== samplePassword) {
        rows[index] = replacement;
        credentialChanges = true;
      }
      if (user.email !== account.email || !valid || user.fullName !== account.fullName || user.title !== account.title) {
        changes.push({ account, user, passwordHash: valid ? user.passwordHash : await bcrypt.hash(samplePassword, 12) });
      }
    }

    // Prepare the protected credentials before committing. If file publication is interrupted, rerun from the pending file.
    if (changes.length || guestChanges.size || credentialChanges || resume) {
      const next = renderDemoCredentials(rows);
      if (!resume) writeFileSync(pending, next, { flag: 'wx', mode: 0o600 });
      else if (readFileSync(pending, 'utf8') !== next) throw new Error('Tệp chờ đồng bộ không còn khớp. Giữ các tệp để đối chiếu.');
      await db.$transaction(async (tx) => {
        await tx.workspaceState.upsert({ where: { namespace: samplePasswordMarker },
          create: { namespace: samplePasswordMarker, payload: { enabled: true } }, update: {} });
        for (const { account, user, passwordHash } of changes) {
          const current = await tx.user.findUniqueOrThrow({ where: { id: account.id }, include: includeProperty });
          const assignment = assertAssignment(account, current);
          await tx.user.update({
            where: { id: account.id, email: user.email, tokenVersion: user.tokenVersion },
            data: { email: account.email, fullName: account.fullName, title: account.title,
              passwordHash, tokenVersion: { increment: 1 } },
          });
          await tx.authSession.updateMany({ where: { userId: account.id, revokedAt: null }, data: { revokedAt: new Date() } });
          await tx.auditLog.create({ data: {
            hotelGroupId: assignment.hotelGroupId, userId: account.id, actorName: 'Local demo provisioning', actorRole: 'SYSTEM_DEMO',
            action: 'DEMO_ACCOUNT_SYNC', resourceType: 'User', resourceId: account.id, scopeContext: account.scopeLevel,
          } });
        }
        if (guestChanges.size) {
          const current = await tx.workspaceState.findUniqueOrThrow({ where: { namespace: 'aurelia/access' } });
          const payload = guestPayload(current.payload);
          for (const [, guest] of payload.accounts.$maisonanMap) {
            const replacement = guestChanges.get(guest.id);
            if (replacement && seedGuests.some(([key, previous]) => key.endsWith('/' + guest.email) && previous.id === guest.id && guest.demo === 'SIGNUP')) {
              guest.passwordHash = replacement;
              delete guest.passwordChangedAt;
            }
          }
          payload.sessions.$maisonanMap = payload.sessions.$maisonanMap.filter(([, session]) => !guestChanges.has(session.guestId));
          await tx.workspaceState.update({ where: { namespace: 'aurelia/access' }, data: { payload: payload as unknown as Prisma.InputJsonValue } });
        }
        await tx.workspaceState.update({ where: { namespace: marker }, data: {
          payload: { ...seed.payload as Prisma.JsonObject, staffLogins: rows.filter(({ type }) => type === 'Nhân sự').length },
        } });
      });
      renameSync(pending, credentials);
    }
    const publishedWorkbook = await exportWorkbook(db, rows);
    console.log(JSON.stringify({
      database, updated: changes.map(({ account }) => account.id), updatedGuests: [...guestChanges.keys()], staffCredentials: rows.filter(({ type }) => type === 'Nhân sự').length,
      guestCredentials: rows.filter(({ type }) => type === 'Khách').length, workbook: publishedWorkbook, credentials,
    }));
  } finally {
    await db.$disconnect();
    rmdirSync(lock);
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error && error.name === 'Error' ? error.message : 'Không thể đồng bộ tài khoản demo.');
  process.exitCode = 1;
});

