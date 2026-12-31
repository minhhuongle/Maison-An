import { isLanguage } from '../domain/entities/language';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { CookieOptions, Request, RequestHandler, Response, Router } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../dataAccess/prisma/client';
import { serializeDatabase } from '../dataAccess/prisma/workspaceStore';
import { RoleDefinition, UserPersona } from '../domain/entities/hospitality';
import { AccountError, createFirstOrganization, departments, normalizeEmail, registrableProperty, requestableRoles, setupDetails, textField } from '../application/services/accountOnboarding';
import { localDemoDatabase, sampleStaffIds } from '../application/services/localDemoAccounts';

const production = process.env.NODE_ENV === 'production';
const cookie = production ? '__Host-maisonan_session' : 'maisonan_session';
const cookieOptions: CookieOptions = { httpOnly: true, secure: production, sameSite: 'strict', path: '/' };
const issuer = 'maisonan', audience = 'maisonan-workspace';
const shortSession = 8 * 60 * 60;
const longSession = 30 * 24 * 60 * 60;
const dummy = bcrypt.hash(randomBytes(32).toString('hex'), 12);
export const authRouter = Router();

let secret: string | undefined;
export async function initializeAuth() {
  const configured = process.env.MAISONAN_JWT_SECRET || undefined;
  if (configured && Buffer.byteLength(configured) < 32) throw new Error('MAISONAN_JWT_SECRET must be at least 32 bytes');
  if (production && !configured) throw new Error('Set MAISONAN_JWT_SECRET for production');
  secret = configured ?? (await prisma.authKey.upsert({
    where: { id: 'jwt' }, update: {}, create: { id: 'jwt', secret: randomBytes(48).toString('base64url') },
  })).secret;
}

const assignment = { include: { role: true } } as const;
type Identity = Prisma.UserGetPayload<{ include: { assignment: typeof assignment } }>;
function toActor(user: Identity): UserPersona | undefined {
  const entry = user.assignment;
  if (!user.isActive || user.status !== 'ACTIVE' || !entry || !['GROUP', 'BRAND', 'PROPERTY'].includes(entry.scopeLevel) ||
    (entry.scopeLevel === 'BRAND' && !entry.brandId) || (entry.scopeLevel === 'PROPERTY' && (!entry.propertyId || !entry.brandId))) return;
  const permissions = Array.isArray(entry.role.permissions) ? entry.role.permissions.filter((value): value is string => typeof value === 'string') : [];
  if (process.env.MAISONAN_AUDIT_RUN === 'v6' && ['STAFF','DEPARTMENT_MANAGER'].includes(entry.roleCode)) {
    const desks:Record<string,string[]>={'Housekeeping':['housekeeping'],'Front Office':['front-desk','reservations','guests','billing','rooms'],'F&B':['experiences','services','touchpoints']};
    if (desks[user.department]) permissions.push(...['dashboard','organization','workforce',...desks[user.department]].map(id=>'desk:'+id));
  }
  return {
    id: user.id, email: user.email, fullName: user.fullName, title: user.title, department: user.department,
    roleCode: entry.roleCode as UserPersona['roleCode'], scopeLevel: entry.scopeLevel as UserPersona['scopeLevel'],
    hotelGroupId: entry.hotelGroupId, brandId: entry.brandId ?? undefined, propertyId: entry.propertyId ?? undefined,
    permissions, hasCompletedTour: user.hasCompletedTour, loginCount: user.loginCount,
    preferredLanguage: isLanguage(user.preferredLanguage) ? user.preferredLanguage : undefined,
    roleName: entry.role.name, roleDescription: entry.role.description,
    roleDefaultScope: entry.role.defaultScope as RoleDefinition['defaultScope'],
  };
}

declare global {
  namespace Express {
    interface Request {
      maisonanActor?: UserPersona;
      maisonanSessionId?: string;
      maisonanTokenVersion?: number;
    }
  }
}

function tokenFrom(request: Request) {
  return request.header('cookie')?.split(';').map((value) => value.trim())
    .find((value) => value.startsWith(cookie + '='))?.slice(cookie.length + 1);
}

function unauthorized(res: Response) {
  res.clearCookie(cookie, cookieOptions).status(401).json({ code: 'SESSION_REVOKED', error: 'Phiên đăng nhập đã kết thúc.' });
}

export const authenticate: RequestHandler = (request, response, next) => {
  const token = tokenFrom(request);
  if (!token || !secret) { response.status(401).json({ error: 'Vui lòng đăng nhập.' }); return; }
  let claims: JwtPayload;
  try {
    const verified = jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience });
    if (typeof verified === 'string' || typeof verified.jti !== 'string' || typeof verified.sub !== 'string' ||
      !Number.isSafeInteger(verified.tokenVersion)) throw new Error('Invalid token');
    claims = verified;
  } catch {
    unauthorized(response);
    return;
  }
  void prisma.authSession.findUnique({ where: { id: claims.jti }, include: { user: { include: { assignment } } } }).then((session) => {
    const actor = session && session.userId === claims.sub && !session.revokedAt &&
      session.expiresAt > new Date() && session.user.tokenVersion === claims.tokenVersion ? toActor(session.user) : undefined;
    if (!actor || !session) { unauthorized(response); return; }
    request.maisonanActor = actor;
    request.maisonanSessionId = session.id;
    request.maisonanTokenVersion = session.user.tokenVersion;
    next();
  }).catch(next);
};

export const protectMutation: RequestHandler = (req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    (req.header('x-maisonan-request') !== '1' || (!req.header('origin') && req.header('sec-fetch-site') === 'cross-site'))) {
    res.status(403).json({ error: 'Yêu cầu cần được gửi từ ứng dụng Aurelia Grand Saigon.' });
    return;
  }
  next();
};

async function createSession(tx: Prisma.TransactionClient, user: Identity, remember: boolean) {
  const actor = toActor(user);
  if (!actor) throw new AccountError(401, 'Email hoặc mật khẩu không hợp lệ.');
  const { loginCount } = await tx.user.update({ where: { id: user.id }, data: { loginCount: { increment: 1 } }, select: { loginCount: true } });
  actor.loginCount = loginCount;
  const duration = remember ? longSession : shortSession;
  const session = await tx.authSession.create({ data: { userId: actor.id, expiresAt: new Date(Date.now() + duration * 1000) } });
  await tx.auditLog.create({ data: {
    userId: actor.id, hotelGroupId: actor.hotelGroupId, actorName: actor.fullName, actorRole: actor.roleCode, action: 'AUTH_LOGIN',
    resourceType: 'User', resourceId: actor.id, scopeContext: actor.scopeLevel,
  } });
  return { actor, sessionId: session.id, tokenVersion: user.tokenVersion, duration, remember };
}

function sendSession(res: Response, session: Awaited<ReturnType<typeof createSession>>, status = 200) {
  const { actor, sessionId, tokenVersion, duration, remember } = session;
  const token = jwt.sign({
    userId: actor.id, role: actor.roleCode, dataScope: actor.scopeLevel, brandId: actor.brandId ?? null,
    propertyId: actor.propertyId ?? null, tokenVersion,
  }, secret!, { algorithm: 'HS256', issuer, audience, subject: actor.id, jwtid: sessionId, expiresIn: duration });
  res.status(status).cookie(cookie, token, remember ? { ...cookieOptions, maxAge: duration * 1000 } : cookieOptions).json({ user: actor });
}

const failures = new Map<string, { count: number; expires: number }>();
function rateLimited(keys: string[]) {
  const now = Date.now();
  for (const [key, value] of failures) if (value.expires <= now) failures.delete(key);
  return failures.size >= 5000 || keys.some((key) => (failures.get(key)?.count ?? 0) >= (key.startsWith('ip/') ? 25 : 8));
}
function recordFailure(keys: string[]) {
  for (const key of keys) {
    const existing = failures.get(key);
    failures.set(key, { count: (existing?.count ?? 0) + 1, expires: existing?.expires ?? Date.now() + 15 * 60_000 });
  }
}
function matchingCode(input: unknown, expected: string | undefined) {
  if (!expected) return !production;
  if (expected.length < 24 || typeof input !== 'string' || input.length > 512) return false;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(expected), digest(input));
}

function authError(err: unknown, res: Response, next: (err: unknown) => void) {
  if (err instanceof AccountError) {
    res.status(err.status).json({ code: err.code, error: err.message });
  } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    res.status(409).json({ error: 'Email này đã có tài khoản.' });
  } else next(err);
}

authRouter.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
if (!production) authRouter.get('/demo-accounts', (_req, res, next) => {
  void (async () => {
    if (!await localDemoDatabase(prisma)) { res.status(404).end(); return; }
    const users = await prisma.user.findMany({ where: { id: { in: sampleStaffIds }, isActive: true, status: 'ACTIVE' },
      select: { fullName: true, email: true, department: true, title: true, assignment: { select: { scopeLevel: true,
        property: { select: { name: true } }, brand: { select: { name: true } } } } }, orderBy: { id: 'asc' } });
    res.json(users.flatMap(({ assignment: scope, ...user }) => scope ? [{ ...user,
      scope: scope.scopeLevel, property: scope.property?.name, brand: scope.brand?.name }] : []));
  })().catch(next);
});
authRouter.post('/status', (_req, res, next) => {
  void prisma.user.count().then((count) => res.json({
    requiresSetup: count === 0,
    requiresSetupCode: production || Boolean(process.env.MAISONAN_SETUP_CODE),
  })).catch(next);
});
authRouter.get('/properties', (_req, res, next) => {
  void prisma.property.findMany({
    where: registrableProperty, select: { id: true, code: true, name: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }],
  }).then((properties) => res.json({
    properties, departments, roles: requestableRoles, requiresCode: production || Boolean(process.env.MAISONAN_SIGNUP_CODE),
  })).catch(next);
});

authRouter.post('/register', (request, response, next) => {
  const { fullName: inputName, email: inputEmail, password, propertyId, department, requestedRoleCode, enrollmentCode, setup, setupCode } = request.body ?? {};
  const email = normalizeEmail(inputEmail);
  const fullName = textField(inputName);
  if (!email || !fullName || typeof password !== 'string' || password.length < 10 || Buffer.byteLength(password) > 72) {
    response.status(400).json({ error: 'Kiểm tra họ tên, email và mật khẩu từ 10 ký tự, tối đa 72 byte.' }); return;
  }
  const keys = [`ip/register/${request.ip ?? 'unknown'}`];
  if (rateLimited(keys)) { response.status(429).json({ error: 'Vui lòng thử lại sau 15 phút.' }); return; }
  recordFailure(keys);
  void (async () => {
    const details = setup === undefined ? undefined : setupDetails(setup);
    const chosenRole = requestableRoles.find((role) => role.id === requestedRoleCode);
    if (details && !matchingCode(setupCode, process.env.MAISONAN_SETUP_CODE || undefined)) {
      throw new AccountError(403, 'Mã khởi tạo hệ thống không hợp lệ.');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await serializeDatabase(() => prisma.$transaction(async (tx) => {
      const empty = (await tx.user.count()) === 0;
      if (empty && !details) throw new AccountError(409, 'Hệ thống cần được khởi tạo lần đầu.', 'SETUP_REQUIRED');
      if (!empty && details) throw new AccountError(409, 'Hệ thống đã được khởi tạo. Hãy gửi yêu cầu đăng ký.', 'SETUP_ALREADY_COMPLETED');
      if (details) {
        const hotelGroupId = await createFirstOrganization(tx, details);
        const user = await tx.user.create({ data: {
          email, fullName, passwordHash, title: 'Super Admin', department: 'Executive Office',
          assignment: { create: { roleCode: 'GROUP_OWNER', scopeLevel: 'GROUP', hotelGroupId } },
        }, include: { assignment } });
        await tx.auditLog.create({ data: {
          userId: user.id, hotelGroupId, actorName: fullName, actorRole: 'GROUP_OWNER',
          action: 'AUTH_SETUP', resourceType: 'HotelGroup', resourceId: hotelGroupId, scopeContext: 'GROUP',
        } });
        return { session: await createSession(tx, user, false) };
      }
      if (typeof propertyId !== 'string' || propertyId.length > 80 ||
        !departments.some((team) => team === department) || !chosenRole) throw new AccountError(400, 'Chọn vai trò, cơ sở và bộ phận hợp lệ.');
      if (!matchingCode(enrollmentCode, process.env.MAISONAN_SIGNUP_CODE || undefined)) throw new AccountError(403, 'Mã đăng ký nội bộ không hợp lệ.');
      const property = await tx.property.findFirst({ where: { id: propertyId, ...registrableProperty } });
      if (!property) throw new AccountError(400, 'Cơ sở không còn nhận đăng ký.');
      const user = await tx.user.create({ data: {
        email, fullName, passwordHash, title: chosenRole.name, department, isActive: false, status: 'PENDING',
        requestedRoleCode: chosenRole.id,
        assignment: { create: {
          roleCode: 'STAFF', scopeLevel: 'PROPERTY', hotelGroupId: property.hotelGroupId, brandId: property.brandId, propertyId,
        } },
      } });
      await tx.auditLog.create({ data: {
        userId: user.id, hotelGroupId: property.hotelGroupId, actorName: fullName, actorRole: 'PENDING',
        action: 'ACCOUNT_REQUESTED', resourceType: 'User', resourceId: user.id, scopeContext: propertyId, details: chosenRole.id,
      } });
      return { session: null };
    }, { timeout: 30_000 }));
    if (result.session) sendSession(response, result.session, 201);
    else response.status(201).json({ status: 'PENDING', message: 'Tài khoản của bạn đang chờ Quản trị viên phê duyệt phân quyền' });
  })().catch((err: unknown) => authError(err, response, next));
});

type LoginFailure = 'ACCOUNT_NOT_FOUND' | 'ACCOUNT_DISABLED' | 'ACCOUNT_PENDING' | 'INVALID_CREDENTIALS' |
  'MISSING_ROLE_ASSIGNMENT' | 'DATABASE_ERROR' | 'SESSION_ERROR';
const logLoginFailure = (reason: LoginFailure) => console.info('Maison An login', { reason });

authRouter.post('/login', (request, response, next) => {
  const { email: inputEmail, password, remember } = request.body ?? {};
  const email = normalizeEmail(inputEmail);
  if (!email || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
    response.status(401).json({ error: 'Email hoặc mật khẩu không hợp lệ.' }); return;
  }
  const keys = [`ip/login/${request.ip ?? 'unknown'}`, `account/${email}`];
  if (rateLimited(keys)) { response.status(429).json({ error: 'Vui lòng thử lại sau 15 phút.' }); return; }
  let stage: LoginFailure = 'DATABASE_ERROR';
  void (async () => {
    const user = await prisma.user.findUnique({ where: { email }, include: { assignment } });
    const valid = await bcrypt.compare(password, user?.passwordHash ?? await dummy);
    if (!user || !valid) {
      recordFailure(keys);
      logLoginFailure(user ? 'INVALID_CREDENTIALS' : 'ACCOUNT_NOT_FOUND');
      throw new AccountError(401, 'Email hoặc mật khẩu không hợp lệ.');
    }
    stage = 'SESSION_ERROR';
    if (!secret) throw new Error('Authentication signing key is unavailable');
    failures.delete(keys[1]);
    const session = await serializeDatabase(() => prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({ where: { id: user.id }, include: { assignment } });
      if (!current || current.passwordHash !== user.passwordHash) {
        logLoginFailure(current ? 'INVALID_CREDENTIALS' : 'ACCOUNT_NOT_FOUND');
        throw new AccountError(401, 'Email hoặc mật khẩu không hợp lệ.');
      }
      if (current.status === 'PENDING') {
        logLoginFailure('ACCOUNT_PENDING');
        throw new AccountError(403, 'Tài khoản của bạn đang chờ Quản trị viên phê duyệt phân quyền', 'ACCOUNT_PENDING');
      }
      if (current.status !== 'ACTIVE' || !current.isActive) {
        logLoginFailure('ACCOUNT_DISABLED');
        throw new AccountError(403, 'Tài khoản đang bị khóa. Vui lòng liên hệ Quản trị viên.', 'ACCOUNT_SUSPENDED');
      }
      if (!toActor(current)) {
        logLoginFailure('MISSING_ROLE_ASSIGNMENT');
        throw new AccountError(401, 'Email hoặc mật khẩu không hợp lệ.');
      }
      return createSession(tx, current, remember === true);
    }));
    sendSession(response, session);
  })().catch((err: unknown) => {
    if (!(err instanceof AccountError)) logLoginFailure(stage);
    authError(err, response, next);
  });
});

authRouter.get('/me', authenticate, (req, res) => { res.json({ user: req.maisonanActor! }); });
authRouter.post('/language', authenticate, (req, res, next) => {
  const language: unknown = req.body?.language;
  if (!isLanguage(language)) { res.status(400).json({ error: 'Ngôn ngữ không được hỗ trợ.', code: 'UNSUPPORTED_LANGUAGE' }); return; }
  void prisma.user.updateMany({
    where: { id: req.maisonanActor!.id, status: 'ACTIVE', isActive: true, tokenVersion: req.maisonanTokenVersion },
    data: { preferredLanguage: language },
  }).then(({ count }) => {
    if (!count) res.status(401).json({ error: 'Phiên đăng nhập đã kết thúc.', code: 'SESSION_REVOKED' });
    else res.json({ language });
  }).catch(next);
});
authRouter.post('/tour', authenticate, (req, res, next) => {
  void serializeDatabase(() => prisma.user.updateMany({
    where: { id: req.maisonanActor!.id, status: 'ACTIVE', isActive: true, tokenVersion: req.maisonanTokenVersion },
    data: { hasCompletedTour: true },
  })).then(({ count }) => {
    if (!count) unauthorized(res);
    else res.json({ hasCompletedTour: true });
  }).catch(next);
});

authRouter.post('/logout', authenticate, (req, res, next) => {
  const actor = req.maisonanActor!;
  void serializeDatabase(() => prisma.$transaction(async (tx) => {
    await tx.authSession.update({ where: { id: req.maisonanSessionId }, data: { revokedAt: new Date() } });
    await tx.auditLog.create({ data: {
      userId: actor.id, hotelGroupId: actor.hotelGroupId, actorName: actor.fullName, actorRole: actor.roleCode, action: 'AUTH_LOGOUT',
      resourceType: 'User', resourceId: actor.id, scopeContext: actor.scopeLevel,
    } });
  })).then(() => { res.clearCookie(cookie, cookieOptions).json({ success: true }); }).catch(next);
});

