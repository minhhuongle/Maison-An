import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { constants, copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { IDS } from '../../src/dataAccess/seed/hospitalitySeed';
import { addDays, businessDate } from '../../src/intelligence/operatingSignals';
import { readDemoCredentials } from './demoCredentials.mjs';
import { aureliaDemoCustomers } from '../../src/dataAccess/prisma/experienceSeed';

const port = 14603;
const host = 'http://127.0.0.1:' + port;
const origin = 'http://localhost:14602';
const site = IDS.PROP_SAIGON;
const otherSite = IDS.PROP_HANOI;
const today = businessDate();
const auditCode = randomUUID();
const timestamp = () => new Date().toISOString();

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

class BrowserSession {
  private cookie = '';

  async call(path: string, options: { body?: unknown; method?: string; status?: number | number[]; review?: string } = {}) {
    const { body, method = body === undefined ? 'GET' : 'POST', status = 200 } = options;
    const response = await fetch(host + path, {
      method, signal: AbortSignal.timeout(30_000),
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), 'X-MaisonAn-Request': '1',
        Origin: origin, ...(this.cookie ? { Cookie: this.cookie } : {}), ...(options.review ? { 'X-MaisonAn-Review-Key': options.review } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const cookie = response.headers.get('set-cookie');
    if (cookie) this.cookie = cookie.split(';')[0];
    const allowed = Array.isArray(status) ? status : [status];
    check(allowed.includes(response.status), `${method} ${path.split('?')[0]} trả HTTP ${response.status}, mong đợi ${allowed.join('/')}`);
    return response.json();
  }

  api(path: string, body?: unknown, status?: number | number[], method?: string) {
    return this.call('/api/v1' + path, { body, status, method });
  }

  guest(path: string, body?: unknown, status?: number | number[]) {
    return this.call('/api/aurelia' + path, { body, status });
  }
}

async function main() {
  const { assertFile, backendArgs, database, databaseUrl, demo, ensureSandbox, isolatedEnv, server, tsx } = await import('./paths.mjs');
  ensureSandbox();
  check(!existsSync(database + '-wal') && !existsSync(database + '-journal'), 'Dừng máy chủ demo trước khi sao chép SQLite để kiểm thử.');
  const credentials = resolve(demo, 'DEMO_ACCOUNTS.local.md');
  assertFile(credentials);
  const logins = new Map(readDemoCredentials(readFileSync(credentials, 'utf8')).map(({ email, password }) => [email, password]));
  const dbFile = resolve(demo, 'qa-' + auditCode + '.db');
  assertFile(dbFile);
  copyFileSync(database, dbFile, constants.COPYFILE_EXCL);
  const db = new PrismaClient({ datasourceUrl: databaseUrl(dbFile) });
  const enroll = randomBytes(24).toString('base64url');
  const reviewer = randomBytes(24).toString('base64url');
  const financeReviewer = randomBytes(24).toString('base64url');
  const reviewHash = (key: string) => createHash('sha256').update(key).digest('hex');
  const child = spawn(process.execPath, backendArgs,
    { cwd: server, env: { ...isolatedEnv(dbFile, port, origin), MAISONAN_SIGNUP_CODE: enroll,
      MAISONAN_APPROVAL_KEYS: JSON.stringify({ 'demo-staff-001': reviewHash(reviewer), 'demo-staff-008': reviewHash(financeReviewer) }),
    }, stdio: 'ignore', windowsHide: true });
  const outcomes: { scenario: string; status: string; milliseconds: number; evidence: string }[] = [];
  async function scenario(name: string, run: () => Promise<string>) {
    const start = performance.now();
    try {
      const evidence = await run();
      outcomes.push({ scenario: name, status: 'PASS', milliseconds: Math.round(performance.now() - start), evidence });
    } catch (error) {
      outcomes.push({ scenario: name, status: 'FAIL', milliseconds: Math.round(performance.now() - start),
        evidence: error instanceof Error ? error.message : 'Lỗi không xác định' });
    }
  }
  async function staff(index: number, copiedEmail = false) {
    const session = new BrowserSession();
    const { email } = await db.user.findUniqueOrThrow({ where: { id: 'demo-staff-' + String(index).padStart(3, '0') }, select: { email: true } });
    const password = logins.get(email);
    check(password, 'Thiếu thông tin đăng nhập nhân sự đã seed.');
    await session.call('/api/auth/login', { body: { email: copiedEmail ? ' ' + email.toUpperCase() + '\u00a0' : email, password } });
    return session;
  }
  async function guest(index: number) {
    const session = new BrowserSession();
    const email = 'audit-guest-' + String(index).padStart(3, '0') + '@example.com';
    const password = logins.get(email);
    check(password, 'Thiếu thông tin đăng nhập khách đã seed.');
    check((await session.guest('/login', { email, password })).verified, 'Khách demo không đăng nhập được.');
    return session;
  }

  try {
    let ready = false;
    for (let i = 0; i < 100 && child.exitCode === null; i++) {
      try {
        const health = await fetch(host + '/api/v1/health', { signal: AbortSignal.timeout(1500) });
        if (health.ok && (await health.json()).status === 'OK') { ready = true; break; }
      } catch {
        await pause(250);
      }
    }
    check(ready, 'Backend kiểm thử không khởi động trên cổng riêng.');
    const owner = await staff(1), desk = await staff(9), manager = await staff(3), accountant = await staff(8);
    const customer = await guest(1);
    const anonymous = new BrowserSession();
    const catalog = await anonymous.guest('/catalog');
    const roomTypeId = catalog.rooms[0].id;
    const initialDashboard = await owner.api('/dashboard/executive');
    async function booking(session: BrowserSession, from: string, nights = 1) {
      const input = { roomTypeId, checkIn: from, checkOut: addDays(from, nights), people: 2 };
      const quote = await session.guest('/rooms/quote', input);
      check(quote.available, 'Hạng phòng kiểm thử đã hết chỗ.');
      return { input, payload: { ...input, total: quote.total, requestId: randomUUID(), notes: 'Kiểm thử SQLite cách ly' } };
    }
    async function checkIn(reservationId: string) {
      const { payload } = await db.businessRecord.findUniqueOrThrow({ where: {
        collection_recordId: { collection: 'reservations', recordId: reservationId },
      } });
      const reservation = payload as { rooms: { id: string; roomTypeId: string }[] };
      const { id: reservationRoomId, roomTypeId: typeId } = reservation.rooms[0];
      const room = await db.room.findFirst({ where: { propertyId: site, roomTypeId: typeId, occupancyStatus: 'VACANT', availabilityStatus: 'OPEN',
        housekeepingStatus: { in: ['CLEAN', 'INSPECTED'] } }, orderBy: { id: 'asc' } });
      check(room, 'Không tìm được phòng sạch cho kịch bản check-in.');
      const result = await desk.api('/operations/front-desk/check-in', { reservationId, reservationRoomId, roomId: room.id,
        documentType: 'PASSPORT', documentNumber: 'DEMO-' + randomUUID().slice(0, 8), issuingCountry: 'VN' }, 201);
      check(result.stay?.status === 'CHECKED_IN', 'Stay chưa được check-in.');
      check((await db.room.findUnique({ where: { id: room.id } }))?.occupancyStatus === 'OCCUPIED', 'SQLite chưa đổi trạng thái phòng.');
      return result;
    }
    let reservationId: string | undefined;
    let stay: { id: string; roomId: string; guestId: string } | undefined;
    let folioId: string | undefined;
    let cost: number | undefined;

    await scenario('01 · Đặt phòng khách hàng', async () => {
      const { payload } = await booking(customer, today, 2);
      const first = await customer.guest('/rooms/book', payload);
      reservationId = first.reservationId;
      const retry = await customer.guest('/rooms/book', payload);
      check(retry.reservationId === reservationId, 'Lặp yêu cầu tạo booking trùng.');
      const myOrders = await customer.guest('/bookings');
      check(myOrders.reservations.some((row: { id: string }) => row.id === reservationId), 'Cổng khách chưa hiển thị booking.');
      const frontOffice = await desk.api('/search?q=' + encodeURIComponent(first.code));
      check(frontOffice.reservations.some((row: { id: string }) => row.id === reservationId), 'Lễ tân chưa tìm thấy booking.');
      check(await db.businessRecord.count({ where: { collection: 'reservations', recordId: reservationId } }) === 1, 'SQLite thiếu booking hoặc bị trùng.');
      return 'Tạo Reservation và Folio tạm tính; khách và PMS cùng thấy một mã; gửi lại yêu cầu không tạo bản ghi trùng.';
    });

    await scenario('02 · Nhận phòng', async () => {
      check(reservationId, 'Cần hoàn tất kịch bản 01.');
      const result = await checkIn(reservationId);
      stay = result.stay;
      folioId = result.folio.id;
      check((await customer.guest('/room-experience')).stays.some((row: { id: string }) => row.id === result.stay.id), 'Khách chưa thấy phòng đang ở.');
      check(await db.customerProfile.count({ where: { guestId: result.stay.guestId } }) === 1, 'SQLite thiếu hồ sơ khách.');
      return 'Xác nhận giấy tờ giả lập, gán phòng sạch, Stay CHECKED_IN, phòng OCCUPIED và cổng khách thấy lưu trú.';
    });

    await scenario('03 · Walk-in và thanh toán thử', async () => {
      const walk = new BrowserSession();
      await walk.guest('/walk-in/session', { name: 'Walk-in kiểm thử', email: 'audit-walk-in@example.com', phone: '+1 202 555 0198' });
      const { payload } = await booking(walk, today);
      const order = await walk.guest('/rooms/book', payload);
      check(order.awaitingPayment, 'Walk-in chưa được giữ chỗ ở trạng thái chờ thanh toán.');
      const cart = await walk.guest('/bookings');
      const folio = cart.folios.find((row: { reservationId: string }) => row.reservationId === order.reservationId) ?? cart.folios[0];
      check(folio, 'Walk-in không có Folio tạm tính.');
      check((await walk.guest('/demo-payment', { folioId: folio.id })).confirmed, 'Thanh toán thử không được xác nhận.');
      check((await walk.guest('/demo-payment', { folioId: folio.id })).confirmed, 'Thanh toán thử lặp không trả cùng kết quả.');
      const result = await checkIn(order.reservationId);
      const profile = await db.customerProfile.findFirst({ where: { guestId: result.stay.guestId } });
      check(profile?.loyaltyTier === 'MEMBER', 'Walk-in đã thu tiền chưa tạo hồ sơ MEMBER.');
      return 'Giữ chỗ, thanh toán thử, lập hồ sơ MEMBER, nhận phòng. Không gọi nhà cung cấp thanh toán.';
    });

    await scenario('04 · Buồng phòng', async () => {
      check(stay, 'Cần hoàn tất kịch bản 02.');
      const request = await customer.guest('/room-experience', { stayId: stay.id, action: 'HOUSEKEEPING' });
      check(request.reference, 'Thiếu mã yêu cầu của khách.');
      const recorded = await desk.api('/business/pulse');
      check(JSON.stringify(recorded).toLowerCase().includes(String(request.reference).toLowerCase()), 'Bộ phận chưa nhận yêu cầu dọn phòng.');
      const { task } = await desk.api('/operations/housekeeping-tasks', { roomId: stay.roomId, taskType: 'STAYOVER',
        priority: 'NORMAL', shift: 'AFTERNOON', assignedTo: 'Nhân viên buồng phòng demo', notes: 'Yêu cầu cổng khách #' + request.reference }, 201);
      const path = '/operations/housekeeping-tasks/' + task.id;
      await desk.api(path, { status: 'IN_PROGRESS' }, 200, 'PATCH');
      await desk.api(path, { status: 'COMPLETED' }, 200, 'PATCH');
      await desk.api(path, { status: 'INSPECTED' }, 200, 'PATCH');
      check((await db.room.findUnique({ where: { id: stay.roomId } }))?.housekeepingStatus === 'INSPECTED', 'Phòng chưa được nghiệm thu.');
      return 'Khách gửi yêu cầu, lễ tân tiếp nhận, tạo và giao tác vụ, hoàn thành rồi nghiệm thu. Liên kết yêu cầu–tác vụ do nhân viên ghi nhận.';
    });

    await scenario('05 · Dịch vụ và ghi Folio', async () => {
      check(folioId, 'Cần Folio đã có ở kịch bản 02.');
      const { catalog: services } = await desk.api('/business/services');
      const { folios: before } = await desk.api('/business/billing');
      const original = before.find((row: { id: string }) => row.id === folioId);
      check(original, 'Không tìm thấy Folio đang mở.');
      const service = await desk.api('/business/services/service', { propertyId: site, serviceId: services[0].id, quantity: 1,
        startAt: timestamp(), customer: 'Khách kiểm thử' });
      await desk.api('/business/services/booking-status', { bookingId: service.id, action: 'POST', folioId });
      await desk.api('/business/services/booking-status', { bookingId: service.id, action: 'POST', folioId });
      await desk.api('/business/services/booking-status', { bookingId: service.id, action: 'COMPLETED' });
      const updated = (await desk.api('/business/billing')).folios.find((row: { id: string }) => row.id === folioId);
      check(updated.totalCharges === original.totalCharges + services[0].unitPrice && updated.items.length === original.items.length + 1,
        'Folio chưa ghi đúng một lần phí dịch vụ.');
      cost = updated.balance;
      return 'Tạo dịch vụ, xác nhận, hoàn thành và ghi đúng một dòng phí vào Folio; luồng dịch vụ chung chưa có phân công nhân viên riêng.';
    });

    await scenario('06 · Thanh toán và trả phòng', async () => {
      check(stay && folioId, 'Cần Stay và Folio kịch bản 02.');
      const original = (await desk.api('/business/billing')).folios.find((row: { id: string }) => row.id === folioId);
      check(original?.balance > 0, 'Folio không có số dư để mô phỏng thanh toán.');
      const { folio } = await desk.api('/operations/front-desk/folios/' + folioId + '/payments', {
        amount: original.balance, method: 'CASH', referenceNo: 'QA-' + auditCode,
      }, 201);
      check(folio.balance === 0, 'Folio chưa hết số dư.');
      const outcome = await desk.api('/operations/front-desk/stays/' + stay.id + '/check-out', {});
      const room = await db.room.findUnique({ where: { id: stay.roomId } });
      check(outcome.generatedTask?.taskType === 'TURNOVER', 'Trả phòng chưa tạo nhiệm vụ turnover.');
      check(room?.occupancyStatus === 'VACANT' && room.housekeepingStatus === 'DIRTY', 'Phòng chưa chuyển VACANT và DIRTY.');
      return 'Thu mô phỏng, số dư 0, chuyển VACANT/DIRTY và tạo nhiệm vụ turnover.';
    });

    await scenario('07 · CRM và hạng thành viên', async () => {
      check(stay, 'Cần Stay đã có ở kịch bản 02.');
      const profile = await db.customerProfile.findFirst({ where: { guestId: stay.guestId } });
      const vip = await db.customerProfile.findFirst({ where: { guestId: 'audit-guest-005' } });
      check(profile && profile.totalSpent > 0n && (!cost || profile.totalSpent >= BigInt(cost)), 'CRM chưa cộng chi tiêu từ Folio đã thu.');
      check(vip?.loyaltyTier === 'DIAMOND' && vip.nights >= 16, 'Điều kiện Diamond dữ liệu seed chưa được áp dụng.');
      return 'SQLite cộng chi tiêu thực thu và xác nhận ngưỡng Diamond từ lịch sử seed. Mô hình hiện tại dùng chi tiêu/đêm, chưa có ví điểm.';
    });

    await scenario('Aurelia · Đăng ký OTP cục bộ và CRM', async () => {
      const guestA = new BrowserSession(), guestB = new BrowserSession();
      const email = 'otp+' + auditCode + '@example.org';
      const password = randomBytes(18).toString('base64url');
      const record = { name: 'Khách kiểm thử đăng ký', email, country:'VN',phone:'0912345678', password, confirmPassword: password, room: 'Tầng cao' };
      for (const [details, reason] of [
        [{ email: 'no-domain@' }, 'invalid-email'],
        [{ phone: '+1 202 555 0100 ext 1' }, 'invalid-phone'],
        [{ phone:'' }, 'phone-required'],
        [{ phone: '0001234567' }, 'invalid-phone'],
        [{ phone: '+12025550192', country:'CA' }, 'invalid-phone'],
      ] as const) {
        const rejected = await guestA.guest('/register', { ...record, ...details }, 400);
        check(rejected.reason === reason && !rejected.id && !rejected.demoCode, `Sai phản hồi đăng ký khi nhận ${reason}.`);
      }
      const challenge = await guestA.guest('/register', record);
      check(challenge.demoRegistration && challenge.demoCode === '1807', 'Thiếu mã demo đăng ký.');
      check((await guestA.guest('/register/resend', { id: challenge.id }, 400)).reason === 'wait-for-code', 'Máy chủ cho phép gửi lại trước 60 giây.');
      check(!(await guestA.guest('/verify', { id: challenge.id, otp: '0000' })).verified, 'Mã sai được chấp nhận.');
      check(!await db.customerProfile.findFirst({ where: { email } }), 'Hồ sơ được tạo trước khi nhập mã đúng.');
      const results = await Promise.all([guestA, guestB].map((session) => session.guest('/verify', { id: challenge.id, otp: '1807' })));
      check(results.filter((result) => result.verified && result.account).length === 1, 'Phiên OTP được sử dụng nhiều lần.');
      const signedIn = results[0].verified ? guestA : guestB;
      const me = await signedIn.guest('/me');
      const profiles = await db.customerProfile.findMany({ where: { email } });
      check(me?.email === email && profiles.length === 1 && profiles[0].guestId === me.id && profiles[0].totalSpent === 0n &&
        profiles[0].loyaltyTier === 'MEMBER' && profiles[0].nights === 0, 'Phiên khách và hồ sơ CRM chưa đồng bộ.');
      const crm = await owner.api('/business/guests');
      check(crm.guests.some((profile: { id: string }) => profile.id === me.id), 'Quản lý chưa thấy khách mới trong CRM.');
      const edited = await signedIn.guest('/profile', { name: 'Khách đã cập nhật', room: 'Yên tĩnh', dietary: 'Ăn chay',
        allergies: 'Đậu phộng', nationality: 'Việt Nam', birthDate: '1990-06-15', specialRequests: 'Gối thấp', tier: 'DIAMOND', totalSpent: 1234 });
      check(edited.personal.allergies === 'Đậu phộng' && edited.personal.birthDate === '1990-06-15' && edited.membership.tier === 'MEMBER' &&
        edited.membership.totalSpent === 0 && edited.membership.stays === 0 && edited.membership.history[0]?.tier === 'MEMBER',
      'Hồ sơ chưa lưu thông tin cá nhân hoặc cho phép sửa số liệu thành viên.');
      check((await guestB.guest('/register', record, 400)).reason === 'email-in-use', 'Email trùng chưa được phát hiện.');
      await signedIn.guest('/logout', {});
      check(await signedIn.guest('/me') === null, 'Phiên cũ còn hiệu lực sau đăng xuất.');
      check(!(await signedIn.guest('/login', { email, password: '123456' })).verified, 'Mật khẩu mẫu truy cập được tài khoản khách tự đăng ký.');
      check((await signedIn.guest('/login', { email, password })).verified, 'Khách chưa đăng nhập lại được bằng mật khẩu đã chọn.');
      const otherSession = new BrowserSession();
      check((await otherSession.guest('/login', { email, password })).verified, 'Thiếu phiên thứ hai để kiểm tra thu hồi.');
      const replacement = randomBytes(18).toString('base64url');
      await signedIn.guest('/password/change', { currentPassword: password, password: replacement, confirmPassword: replacement });
      check(await otherSession.guest('/me') === null && await signedIn.guest('/me') === null, 'Đổi mật khẩu chưa thu hồi mọi phiên.');
      check((await signedIn.guest('/login', { email, password: replacement })).verified, 'Mật khẩu đã đổi chưa đăng nhập được.');
      const reset = randomBytes(18).toString('base64url');
      const resetInput = { email, password: reset, confirmPassword: reset };
      check((await signedIn.guest('/password/reset', { ...resetInput, recoveryCode: '1807' }, 400)).reason === 'invalid-recovery',
        'OTP đăng ký bị chấp nhận trong khôi phục mật khẩu.');
      const issue = spawnSync(process.execPath, [tsx, resolve(server, 'scripts/system-audit/recoverGuest.ts'), email],
        { cwd: server, env: isolatedEnv(dbFile, port, origin), encoding: 'utf8', windowsHide: true });
      const recoveryCode = issue.stdout?.trim().split(/\r?\n/).at(-1);
      check(issue.status === 0 && /^[\w-]{32}$/.test(recoveryCode ?? ''), 'Chưa cấp được mã khôi phục riêng.');
      await signedIn.guest('/password/reset', { ...resetInput, recoveryCode });
      await signedIn.guest('/password/reset', { ...resetInput, recoveryCode }, 400);
      check((await signedIn.guest('/login', { email, password: reset })).verified, 'Mật khẩu khôi phục chưa đăng nhập được.');
      const membershipBooking = await booking(signedIn, addDays(today, 62), 12);
      const reservation = await signedIn.guest('/rooms/book', membershipBooking.payload);
      const folios = (await signedIn.guest('/bookings')).folios;
      const roomFolio = folios.find((item: { reservationId: string }) => item.reservationId === reservation.reservationId);
      check(roomFolio?.id, 'Chưa có folio cho khách vừa đăng ký.');
      await signedIn.guest('/demo-payment', { folioId: roomFolio.id });
      const upgraded = (await signedIn.guest('/me')).membership;
      const activeProfile = await db.customerProfile.findFirstOrThrow({ where: { email } });
      const after = await owner.api('/business/guests');
      const managerCard = after.guests.find((profile: { id: string }) => profile.id === me.id);
      check(upgraded.tier !== 'MEMBER' && upgraded.tier === activeProfile.loyaltyTier && upgraded.tier === managerCard?.tier &&
        upgraded.history.at(-1)?.previousTier === 'MEMBER', 'Nâng hạng, lịch sử hạng và CRM chưa đồng bộ sau thanh toán.');
      return 'OTP một lần, hồ sơ và CRM, nâng hạng theo ledger, đổi mật khẩu, mã khôi phục riêng và thu hồi phiên.';
    });

    await scenario('Aurelia · Danh sách tài khoản mẫu', async () => {
      const demoStaff = await anonymous.call('/api/auth/demo-accounts');
      const demoGuests = await anonymous.call('/api/public/demo-customers');
      const expected = new Set([...aureliaDemoCustomers.map(({ email }) => email),
        ...[1, 2, 3, 4, 5].map((id) => `audit-guest-00${id}@example.com`)]);
      check(demoStaff.length === 10 && demoGuests.length === expected.size && demoStaff.every((item: { password?: string }) => !item.password),
        'Danh sách công khai vượt phạm vi bộ tài khoản mẫu.');
      check(demoGuests.every((item: { email: string; stays: number; password?: string }) => expected.delete(item.email) && Number.isInteger(item.stays) && !item.password),
        'Danh sách khách chứa tài khoản ngoài bộ mẫu hoặc thiếu số lượt lưu trú.');
      const access = await db.workspaceState.findUniqueOrThrow({ where: { namespace: 'aurelia/access' } });
      const payload = access.payload as { accounts: { $maisonanMap: [string, { id: string; email: string; status: string; demoVerifiedAt?: string; passwordHash: string }][] } };
      const accounts = new Map((payload.accounts.$maisonanMap ?? (payload.accounts as unknown as {$luxoraMap:typeof payload.accounts.$maisonanMap}).$luxoraMap).map(([, account]) => [account.id, account]));
      const profiles = await db.customerProfile.findMany({ where: { guestId: { in: aureliaDemoCustomers.map(({ id }) => id) } } });
      await Promise.all(aureliaDemoCustomers.map(async ({ id, email }) => {
        const account = accounts.get(id);
        check(profiles.some((row) => row.guestId === id && row.email === email) && account?.email === email && account.status === 'ACTIVE' &&
          account.demoVerifiedAt && await bcrypt.compare('123456', account.passwordHash), 'Thiếu tài khoản đã xác minh hoặc hồ sơ CRM của ' + id);
      }));
      check(profiles.some((row) => row.guestId === 'KH-001' && row.name === 'Nguyễn Hoàng Minh' && row.loyaltyTier === 'DIAMOND'), 'KH-001 thiếu hồ sơ Kim Cương.');
      await anonymous.guest('/demo-login', { email: demoGuests[0].email }, 404);
      return 'Kiểm tra 15 hồ sơ mẫu, KH-001 và năm tài khoản audit. Danh sách chỉ chứa tài khoản demo xác định và không trả mật khẩu.';
    });

    await scenario('Aurelia · Điều phối phản hồi có duyệt và xác nhận', async () => {
      const feedback = { category: 'COMPLAINT', kind: 'NONE', rating: 2.5, comment: 'Kiểm tra thời gian phục vụ', requestKey: randomUUID() };
      const submitted = await customer.guest('/feedback', feedback);
      const id = submitted.reference;
      check(id && (await customer.guest('/feedback', feedback)).reference === id, 'Phản hồi bị trùng khi gửi lại.');
      const thirdParty = await guest(2);
      check(!(await thirdParty.guest('/feedback')).some((row: { id: string }) => row.id === id), 'Khách nhìn thấy phản hồi của người khác.');
      await thirdParty.guest('/service-requests/' + id + '/confirm', {}, 404);
      const transition = '/business/pulse/request-task';
      await manager.api(transition, { id, action: 'ASSIGN', assigneeId: 'demo-staff-009' }, 400);
      await desk.api(transition, { id, action: 'RECEIVE' });
      await manager.api(transition, { id, action: 'ASSIGN', assigneeId: 'demo-staff-009' });
      await desk.api(transition, { id, action: 'START' });
      await desk.api(transition, { id, action: 'COMPLETE', result: 'Đã kiểm tra và hỗ trợ trực tiếp.' });
      await customer.guest('/service-requests/' + id + '/confirm', {}, 400);
      await desk.api(transition, { id, action: 'REVIEW' }, 403);
      await manager.api(transition, { id, action: 'REVIEW' });
      const updates = await customer.guest('/feedback');
      check(updates.some((row: { id: string; status: string; result?: string }) => row.id === id && row.status === 'COMPLETED' && row.result),
        'Khách chưa nhận kết quả đã duyệt.');
      await customer.guest('/service-requests/' + id + '/confirm', {});
      const pulse = await manager.api('/business/pulse');
      const report = pulse.feedbackReport.find((row: { propertyId: string }) => row.propertyId === site);
      check(report?.completed > 0 && report.averageRating === 2.5 && pulse.requests.some((row: { id: string; resolvedAt?: string }) => row.id === id && row.resolvedAt),
        'Báo cáo hoặc trạng thái đóng chưa lấy từ dữ liệu xử lý thực.');
      return 'Lễ tân nhận, quản lý phân công và duyệt, nhân viên xử lý, khách nhận kết quả và xác nhận, báo cáo cập nhật.';
    });

    await scenario('08 · Hồ sơ nhân viên, chấm công và lương', async () => {
      const workforce = await manager.api('/workforce');
      const prior = workforce.drafts.find((row: { propertyId: string; manager?: string; accountant?: string }) =>
        row.propertyId === site && !row.manager && !row.accountant);
      check(prior, 'Thiếu kỳ lương demo để kiểm tra duyệt hai cấp.');
      await accountant.api('/workforce/approve', { id: prior.id }, 403);
      if (!prior.attendanceLockedAt) await manager.api('/workforce/approve', { id: prior.id }, 400);
      const closed = prior.attendanceLockedAt ? prior : await manager.api('/workforce/lock-attendance', { propertyId: site, period: prior.period });
      check(closed.attendanceLockedAt, 'Thiếu mốc khóa chấm công.');
      await manager.api('/workforce/reopen-attendance', { id: prior.id });
      await manager.api('/workforce/lock-attendance', { propertyId: site, period: prior.period });
      await manager.api('/workforce/approve', { id: prior.id });
      check((await accountant.api('/workforce/approve', { id: prior.id })).approved, 'Thiếu phê duyệt lương hai cấp.');
      await manager.api('/workforce/reopen-attendance', { id: prior.id }, 400);
      const email = 'audit-new-staff@example.com', fullName = 'Nhân viên kiểm thử', department = 'Front Office';
      const password = randomBytes(24).toString('base64url');
      const pending = await anonymous.call('/api/auth/register', { body: { email, fullName, department, password,
        propertyId: site, requestedRoleCode: 'STAFF', enrollmentCode: enroll }, status: 201 });
      check(pending.status === 'PENDING', 'Tài khoản mới chưa vào hàng chờ.');
      const user = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
      const employee = new BrowserSession();
      await employee.call('/api/auth/login', { body: { email, password }, status: 403 });
      await owner.api('/accounts/' + user.id, { action: 'approve', fullName, email, department, title: 'Lễ tân kiểm thử',
        roleCode: 'STAFF', scopeLevel: 'PROPERTY', propertyId: site }, 200, 'PATCH');
      await employee.call('/api/auth/login', { body: { email, password } });
      await manager.api('/workforce/policy', { propertyId: site, userId: user.id, monthlyBase: 12000000, standardMinutes: 10560,
        shiftMinutes: 480, overtimePct: 150, nightPct: 30, roomBonus: 10000, upsellPct: 3, insurance: 0, tax: 0 });
      const period = today.slice(0, 7);
      const args = { propertyId: site, period };
      const missing = await manager.api('/workforce/run', args);
      check(missing.attendanceReview.some((row: { userId: string; status: string }) => row.userId === user.id && row.status === 'NEW_EMPLOYEE'), 'Nhân viên mới còn thiếu công chưa được phân biệt.');
      await employee.api('/workforce/punch', { propertyId: site, action: 'IN' });
      const inProgress = await manager.api('/workforce/run', args);
      check(inProgress.attendanceReview.some((row: { userId: string; status: string }) => row.userId === user.id && row.status === 'OPEN_SHIFT'), 'Ca chưa đóng phải hiển thị cần xử lý.');
      await employee.api('/workforce/punch', { propertyId: site, action: 'OUT' });
      const draft = await manager.api('/workforce/run', args);
      check(draft.rows.some((row: { userId: string }) => row.userId === user.id), 'Bảng lương chưa có dòng nhân viên vừa tạo.');
      const absent = draft.attendanceReview.filter((row: { status: string }) => row.status === 'MISSING' || row.status === 'NEW_EMPLOYEE');
      check(absent.length >= 3 && absent.every((entry: { userId: string }) => draft.rows.every((row: { userId: string }) => row.userId !== entry.userId)),
        'Nhân viên thiếu dữ liệu không được nhận khoản khấu trừ trong kỳ tạm tính.');
      const classifications = ['NO_WORK', 'UNPAID_LEAVE', 'EXITED'];
      await employee.api('/workforce/confirm-attendance', { ...args, userId: absent[0].userId, status: classifications[0], reason: 'Fixture' }, 403);
      for (let i = 0; i < classifications.length; i++) {
        await manager.api('/workforce/confirm-attendance', { ...args, userId: absent[i].userId, status: classifications[i], reason: 'Kiểm tra hồ sơ demo' });
      }
      const corrected = await manager.api('/workforce/run', args);
      check(classifications.every((status) => corrected.attendanceReview.some((row: { status: string; blocksApproval: boolean }) =>
        row.status === status && !row.blocksApproval)), 'Xác nhận không công, nghỉ phép không lương hoặc nghỉ việc chưa được lưu.');
      await manager.api('/workforce/lock-attendance', args, 400);
      await manager.api('/workforce/approve', { id: draft.id }, 400);
      await owner.api('/accounts/' + user.id, { action: 'suspend' }, 200, 'PATCH');
      await employee.call('/api/auth/me', { status: 401 });
      return 'Duyệt hai cấp kỳ đủ công và đã khóa. Kỳ đang chạy chỉ tạm tính; thiếu công, ca mở, nhân viên mới và xác nhận không công được phân biệt. Thu hồi phiên hoạt động.';
    });

    await scenario('09 · Hủy đặt phòng', async () => {
      const day = addDays(today, 8);
      const { payload } = await booking(customer, day);
      const created = await customer.guest('/rooms/book', payload);
      const { reservation } = await desk.api('/operations/reservations/' + created.reservationId + '/action',
        { action: 'CANCEL', reason: 'Đổi lịch kiểm thử' });
      check(reservation.status === 'CANCELLED', 'Đặt chỗ chưa chuyển CANCELLED.');
      const after = await customer.guest('/bookings');
      check(after.reservations.some((row: { id: string; status: string }) => row.id === created.reservationId && row.status === 'CANCELLED'),
        'Cổng khách chưa nhận trạng thái hủy.');
      check((await customer.guest('/rooms/quote', payload)).available, 'Phòng chưa trả lại quỹ bán.');
      return 'PMS hủy booking chưa thu tiền; cổng khách thấy kết quả và báo giá có phòng. Bộ seed có 17 giao dịch hoàn mô phỏng để đối soát.';
    });

    await scenario('10 · Báo cáo và độ tươi KPI', async () => {
      const report = await owner.api('/dashboard/executive');
      const roomCount = await db.room.count();
      const occupied = await db.room.count({ where: { occupancyStatus: 'OCCUPIED' } });
      const actual = await db.businessRecord.count({ where: { collection: 'reservations' } });
      check(report.roomStatusSummary.totalSampled === roomCount && report.roomStatusSummary.occupied === occupied,
        'Sơ đồ/tổng số phòng không khớp SQLite.');
      check(actual >= 422 && (await db.customerProfile.count()) >= 200, 'Không đủ bản ghi để đối chiếu báo cáo.');
      const dayRows = await db.businessRecord.findMany({ where: { collection: 'dailyMetrics' }, select: { payload: true } });
      const rows = dayRows.map((row) => row.payload as { businessDate: string; roomsAvailable: number; roomsSold: number; roomRevenue: number;
        fnbRevenue: number; ancillaryRevenue: number }).filter((row) => row.businessDate === report.businessDate);
      check(rows.length === 3, 'Thiếu snapshot ngày báo cáo.');
      const aggregate = Object.fromEntries(['roomsAvailable', 'roomsSold', 'roomRevenue', 'fnbRevenue', 'ancillaryRevenue'].map((key) =>
        [key, rows.reduce((sum, row) => sum + Number(row[key as keyof typeof row]), 0)]));
      const revenue = aggregate.roomRevenue + aggregate.fnbRevenue + aggregate.ancillaryRevenue;
      check(report.kpis.totalRevenue === revenue, 'KPI doanh thu không khớp tổng snapshot ngày.');
      check(report.kpis.occupancyRate === Math.round(1000 * aggregate.roomsSold / aggregate.roomsAvailable) / 10 &&
        report.kpis.adr === Math.round(aggregate.roomRevenue / aggregate.roomsSold) &&
        report.kpis.revpar === Math.round(aggregate.roomRevenue / aggregate.roomsAvailable), 'Occupancy, ADR hoặc RevPAR tính sai từ dailyMetrics.');
      check(report.revenueByProperty.reduce((sum: number, row: { fnbRevenue: number }) => sum + row.fnbRevenue, 0) === aggregate.fnbRevenue,
        'Doanh thu F&B theo cơ sở không khớp snapshot ngày.');
      check(report.operations.occupiedRooms === occupied && report.operations.dirtyRooms === await db.room.count({ where: { housekeepingStatus: 'DIRTY' } }) &&
        report.operations.maintenanceRooms === await db.room.count({ where: { occupancyStatus: 'OUT_OF_ORDER' } }) &&
        report.operations.lastUpdated && report.operations.timezone === 'Asia/Ho_Chi_Minh',
      'Chỉ số vận hành mới chưa cập nhật đúng trạng thái SQLite, ngày và múi giờ.');
      check(initialDashboard.operations.occupiedRooms !== report.operations.occupiedRooms &&
        initialDashboard.kpis.roomsSold === report.kpis.roomsSold && report.history.recognizedRevenue === revenue,
      'Tác nghiệp phải đổi số phòng có khách và giữ nguyên đêm phòng/doanh thu kỳ đã chốt.');
      const repairRoom = await db.room.findFirstOrThrow({ where: { propertyId: site, occupancyStatus: 'VACANT', availabilityStatus: 'OPEN' } });
      const repair = await manager.api('/operations/maintenance-tickets', { propertyId: site, roomId: repairRoom.id,
        maintenanceType: 'CORRECTIVE', category: 'HVAC', title: 'Kiểm thử khóa phòng bảo trì', severity: 'HIGH', requiresRoomBlock: true }, 201);
      check(repair.createdBlock.startDate === today, 'Ngày bắt đầu khóa bảo trì phải theo ngày nghiệp vụ.');
      const maintenance = await owner.api('/dashboard/executive');
      check(maintenance.operations.maintenanceRooms === report.operations.maintenanceRooms + 1 &&
        maintenance.kpis.roomsSold === report.kpis.roomsSold, 'Bảo trì không cập nhật đúng chỉ số vận hành.');
      await manager.api('/operations/room-blocks/' + repair.createdBlock.id + '/release', {});
      check((await owner.api('/dashboard/executive')).operations.maintenanceRooms === report.operations.maintenanceRooms,
        'Mở khóa bảo trì chưa được phản ánh trên dashboard.');
      return 'Số phòng có khách, chờ dọn và ngừng khai thác khớp SQLite, kể cả mở/đóng bảo trì. Doanh thu, đêm phòng, ADR, RevPAR và F&B khớp snapshot.';
    });

    await scenario('RBAC · Sáu role, phiên và phạm vi', async () => {
      const expected = [[1, 'GROUP_OWNER', 'GROUP', 3], [2, 'BRAND_MANAGER', 'BRAND', 2],
        [3, 'PROPERTY_GM', 'PROPERTY', 1, site], [5, 'DEPARTMENT_MANAGER', 'PROPERTY', 1, site],
        [6, 'DEPARTMENT_MANAGER', 'PROPERTY', 1, IDS.PROP_PHUQUOC], [8, 'FINANCE_AUDITOR', 'GROUP', 3],
        [9, 'STAFF', 'PROPERTY', 1, site], [29, 'STAFF', 'PROPERTY', 1, otherSite]] as const;
      for (const [index, roleCode, scopeLevel, maxProperties, propertyId] of expected) {
        const session = await staff(index);
        const { user } = await session.call('/api/auth/me');
        check(user.roleCode === roleCode && user.scopeLevel === scopeLevel, 'Vai trò hoặc phạm vi phiên không khớp.');
        const context = await session.api('/context');
        check(context.hierarchy.properties.length === maxProperties, 'Phạm vi cơ sở không khớp vai trò.');
        if (propertyId) {
          check(user.propertyId === propertyId && context.hierarchy.properties[0].id === propertyId, 'Cơ sở tài khoản không khớp.');
          await session.api('/context?propertyId=' + (propertyId === site ? otherSite : site), undefined, 403);
        }
        if (index !== 1) await session.api('/accounts', undefined, 403);
        else await session.api('/accounts');
        await session.api('/dashboard/executive');
        await session.call('/api/auth/logout', { body: {} });
        await session.call('/api/auth/me', { status: 401 });
      }
      const copied = await staff(3, true);
      check((await copied.call('/api/auth/me')).user.roleCode === 'PROPERTY_GM', 'Email sao chép không được chuẩn hóa khi đăng nhập lại.');
      await copied.call('/api/auth/logout', { body: {} });
      await accountant.api('/operations/front-desk', undefined, 403);
      await desk.api('/business/channels', undefined, 403);
      await anonymous.api('/organization', undefined, 401);
      return 'Đăng nhập, /me, dashboard và đăng xuất với cả sáu role; kiểm tra hạn chế quản trị, tích hợp, lễ tân và cơ sở.';
    });

    await scenario('Khách & trợ lý · Mimi, Lumi và phòng ban', async () => {
      const mimi = await customer.guest('/chat', { message: 'Tôi muốn tra cứu hóa đơn', language: 'vi' });
      const mimiFr = await customer.guest('/chat', { message: 'Je cherche une facture', language: 'fr' });
      check(typeof mimi.answer === 'string' && /hóa đơn/.test(mimi.answer), 'Mimi chưa trả lời tiếng Việt theo ý định.');
      check(typeof mimiFr.answer === 'string' && /facture/.test(mimiFr.answer), 'Mimi chưa trả lời tiếng Pháp theo ý định.');
      const languages = [
        ['vi', 'trà chiều', 'hồ bơi', 'hóa đơn', 'hỗ trợ'],
        ['en', 'afternoon tea', 'pool cabana', 'invoice', 'help'],
        ['fr', "thé de l’après-midi", 'piscine', 'facture', 'aide'],
        ['ja', 'アフタヌーンティー', 'プール', '請求', '問い合わせ'],
        ['ko', '애프터눈', '수영장', '청구', '도움'],
        ['zh', '下午茶', '泳池', '账单', '帮助'],
      ] as const;
      for (const [language, ...turns] of languages) {
        for (const [index, message] of turns.entries()) {
          const answer = await customer.guest('/chat', { message, language });
          check(answer.action === ['TEA', 'POOL', 'BILL', 'SUPPORT'][index] && typeof answer.answer === 'string',
            'Mimi chưa phân loại đúng dịch vụ hoặc trả lời ngôn ngữ ' + language);
        }
      }
      const fallback = await anonymous.guest('/chat', { message: 'zzqzzx', language: 'en' });
      check(typeof fallback.answer === 'string' && !fallback.rates, 'Mimi thiếu phản hồi dự phòng công khai.');
      const workspaces = ['/business/inventory', '/business/guests', '/business/services', '/business/experiences',
        '/business/touchpoints', '/automation', '/governance/rbac', '/intelligence/workspace'];
      for (const path of workspaces) await owner.api(path);
      const support = await customer.guest('/chat/support', { message: 'Kiểm thử điều phối Concierge' });
      const pulse = await owner.api('/business/pulse');
      const request = pulse.requests.find((row: { id: string }) => row.id.slice(0, 8).toUpperCase() === support.reference);
      const dispatcher = (await desk.call('/api/auth/me')).user;
      check(request && dispatcher?.id, 'Không tìm thấy yêu cầu Concierge hoặc người nhận việc.');
      const task = (action: string) => ({ id: request.id, action, assigneeId: dispatcher.id });
      await desk.api('/business/pulse/request-task', task('ASSIGN'), 403);
      await manager.api('/business/pulse/request-task', task('ASSIGN'));
      await desk.api('/business/pulse/request-task', task('COMPLETE'), 400);
      await desk.api('/business/pulse/request-task', task('START'));
      await desk.api('/business/pulse/request-task', task('COMPLETE'));
      const confirmationPath = '/service-requests/' + request.id + '/confirm';
      await (await guest(2)).guest(confirmationPath, {}, 404);
      await customer.guest(confirmationPath, {});
      check((await customer.guest('/bookings')).requests.some((row: { id: string; status: string }) =>
        row.id === request.id && row.status === 'CONFIRMED'), 'Thiếu xác nhận của đúng khách trong lịch sử yêu cầu.');
      check(await db.auditLog.count({ where: { action: 'GUEST_SERVICE_TASK_CONFIRMED', scopeContext: site, details: request.id } }) === 1, 'Thiếu AuditLog xác nhận dịch vụ.');
      check((await owner.api('/intelligence/workspace')).agents.length === 8, 'Intelligence Center thiếu nhóm tác nhân.');
      const forecasts = await owner.api('/intelligence/tools/forecasts');
      check(forecasts.length === 3 && forecasts.every((row: { validation: { leadDays: number; samples: number }[]; days: unknown[] }) =>
        row.days.length === 14 && row.validation.map((score) => score.leadDays).join('/') === '1/7/14' &&
        row.validation.every((score) => score.samples > 0)), 'Thiếu chỉ số backtest theo độ dài kỳ dự báo.');
      await owner.api('/intelligence/tools/risks');
      const lumi = await owner.api('/intelligence/copilot', { currentPage: 'dashboard', question: 'So sánh RevPAR giữa các cơ sở tháng này', language: 'vi' });
      check(lumi && typeof lumi === 'object', 'Lumi không trả kết quả.');
      const logs = await db.auditLog.count();
      check(logs > 18, 'AuditLogs không ghi sự kiện nghiệp vụ mới.');
      return 'Mimi nhận diện trà, hồ bơi, hóa đơn và bàn giao bằng sáu ngôn ngữ. Concierge phân công, nhân viên hoàn tất, khách xác nhận; có AuditLog và backtest 1/7/14 ngày.';
    });

    await scenario('Phê duyệt · Kho, hoàn tiền và hóa đơn', async () => {
      check(folioId, 'Cần Folio đã thanh toán để kiểm thử.');
      const invoice = await desk.api('/business/billing/invoice', { folioId });
      check(invoice.status === 'READY_FOR_REVIEW' && invoice.blockers.length > 0,
        'Môi trường demo phải yêu cầu cấu hình và dữ liệu bổ sung để phát hành hóa đơn.');
      await desk.api('/tax-invoices/issue', { folioId, revision: invoice.revision }, 400);
      const drafted = await owner.api('/intelligence/drafts/purchase-request', {});
      check(Array.isArray(drafted) && drafted.length >= 2, 'Tồn thấp chưa tạo đủ đề xuất mua.');
      const first = drafted[0], second = drafted[1];
      const reviewPath = (id: string) => '/api/v1/intelligence/proposals/' + id + '/decision';
      await desk.call(reviewPath(first.id), { body: { decision: 'APPROVE' }, status: 403 });
      await owner.call(reviewPath(first.id), { body: { decision: 'APPROVE' }, status: 403 });
      const approved = await owner.call(reviewPath(first.id), { body: { decision: 'APPROVE' }, review: reviewer });
      const rejected = await owner.call(reviewPath(second.id), { body: { decision: 'REJECT', reason: 'Đối chiếu dự trữ demo' }, review: reviewer });
      check(approved.status === 'APPROVED' && rejected.status === 'REJECTED', 'Trạng thái duyệt hoặc từ chối chưa đúng.');
      const folio = (await desk.api('/business/billing')).folios.find((row: { id: string }) => row.id === folioId);
      const payment = folio?.payments[0];
      check(payment?.amount > 0, 'Folio thiếu khoản thu thử để yêu cầu hoàn.');
      const refund = await desk.api('/operations/front-desk/folios/' + folioId + '/refunds',
        { paymentId: payment.id, amount: Math.ceil(payment.amount / 2), method: payment.method, reason: 'Đối soát hoàn thử' }, 202);
      check(refund.pendingApproval, 'Hoàn tiền lớn cần chờ một người khác duyệt.');
      const approval = (await accountant.api('/automation')).approvals.find((row: { folioId: string }) => row.folioId === folioId);
      check(approval?.status === 'PENDING', 'Tài chính chưa nhận yêu cầu đang chờ.');
      await desk.call('/api/v1/automation/refunds/decision', { body: { id: approval.id, decision: 'APPROVE' }, status: 403 });
      await accountant.call('/api/v1/automation/refunds/decision', { body: { id: approval.id, decision: 'APPROVE' }, review: financeReviewer });
      const issued = (await accountant.api('/business/billing')).folios.find((row: { id: string }) => row.id === folioId);
      check(issued.totalRefunds - folio.totalRefunds === Math.ceil(payment.amount / 2), 'Không ghi nhận chính xác khoản hoàn mô phỏng.');
      return 'Thiếu quyền/mã duyệt bị từ chối; quản lý duyệt/từ chối đề xuất kho; kế toán duyệt hoàn mô phỏng; hóa đơn thật bị chặn khi thiếu điều kiện phát hành.';
    });

    await scenario('Trải nghiệm · Trà chiều, Cabana, QR và kho', async () => {
      const tomorrow = addDays(today, 1);
      const allergy = 'Dị ứng hạt kiểm thử';
      const reservationCount = await db.businessRecord.count({ where: { collection: 'reservations' } });
      const tea = await customer.guest('/experiences/book', { product: 'CLASSIC', people: 2, day: tomorrow,
        time: '14:00', area: 'LOUNGE', allergies: allergy, settlement: 'DIRECT', requestId: randomUUID() });
      const cabana = await customer.guest('/experiences/book', { product: 'CABANA', people: 2, day: tomorrow,
        time: '11:00', settlement: 'DIRECT', requestId: randomUUID() });
      check(tea.id && tea.folioId && cabana.id && cabana.folioId, 'Cổng khách chưa tạo đủ lượt và Folio dịch vụ.');
      check(await db.businessRecord.count({ where: { collection: 'reservations' } }) === reservationCount,
        'Đặt Trà chiều và Cabana ghi nhầm thành đặt phòng lưu trú.');
      const { prep } = await desk.api('/business/experiences/daily-ops', { propertyId: site, day: tomorrow });
      check(prep.day === tomorrow && prep.notes.some((row: { id: string; details: string[] }) =>
        row.id === tea.id && row.details.includes(allergy)), 'Dự báo bếp chưa nhận ghi chú dị ứng từ website.');
      const touchpoints = await desk.api('/business/touchpoints');
      const location = touchpoints.locations.find((row: { zone: string }) => row.zone === 'TEA');
      check(location, 'Thiếu định danh điểm chạm QR.');
      await anonymous.call('/api/guest/touchpoint?token=' + encodeURIComponent(location.token));
      const qr = await anonymous.call('/api/guest/touchpoint/request', { body: { token: location.token, action: 'TEA_REFILL' } });
      const qrAgain = await anonymous.call('/api/guest/touchpoint/request', { body: { token: location.token, action: 'TEA_REFILL' } });
      check(qr.reference === qrAgain.reference && qr.dueAt, 'Yêu cầu QR trùng hoặc chưa có SLA.');
      const request = (await desk.api('/business/touchpoints')).requests.find((row: { id: string }) =>
        row.id.toUpperCase().startsWith(qr.reference));
      check(request?.status === 'OPEN' && Date.parse(request.dueAt) - Date.parse(request.createdAt) === 600_000, 'SLA QR chưa đúng 10 phút.');
      await desk.api('/business/touchpoints/update', { id: request.id, action: 'ACK' });
      check((await desk.api('/business/touchpoints/update', { id: request.id, action: 'DONE' })).status === 'DONE',
        'Điều phối chưa hoàn thành yêu cầu QR.');
      const initialStock = (await owner.api('/business/inventory')).items;
      const movement = { sku: 'FB-001', propertyId: site, kind: 'TRANSFER', destinationId: otherSite, quantity: 5 };
      await desk.api('/business/inventory/movement', movement, 403);
      await owner.api('/business/inventory/movement', movement);
      const stock = (await owner.api('/business/inventory')).items;
      const quantity = (rows: { sku: string; propertyId: string; quantity: number }[], propertyId: string) =>
        rows.find((row) => row.propertyId === propertyId && row.sku === movement.sku)?.quantity;
      check(quantity(stock, site) === Number(quantity(initialStock, site)) - 5 &&
        quantity(stock, otherSite) === Number(quantity(initialStock, otherSite)) + 5, 'Chuyển kho không bảo toàn số lượng.');
      await owner.api('/business/channels');
      return 'Web đặt Trà chiều và Cabana, PMS nhận dị ứng cho dự báo bếp. QR nhận và hoàn thành với SLA 10 phút. Chuyển kho giữ đúng scope và tồn hai cơ sở.';
    });

    const reportPath = resolve(demo, 'functional-report.json');
    assertFile(reportPath);
    writeFileSync(reportPath, JSON.stringify(outcomes, null, 2) + '\n');
    console.log(JSON.stringify(outcomes, null, 2));
    if (outcomes.some((row) => row.status === 'FAIL')) process.exitCode = 1;
  } finally {
    if (child.exitCode === null) {
      child.kill();
      await Promise.race([new Promise((done) => child.once('exit', done)), pause(3000)]);
    }
    await db.$disconnect();
    // Test DB is disposable, and isolated from the baseline demo DB.
    for (const path of [dbFile, dbFile + '-journal', dbFile + '-wal', dbFile + '-shm']) {
      assertFile(path);
      if (existsSync(path)) rmSync(path);
    }
  }
}

main().catch((error: unknown) => {
  if (error instanceof Error && error.name === 'Error') console.error(error.message);
  else console.error('Không thể hoàn tất kiểm thử SQLite demo.');
  process.exitCode = 1;
});
