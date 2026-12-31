import { Request, Response, Router } from 'express';
import { Prisma } from '@prisma/client';
import { AccountError, normalizeEmail, textField } from '../application/services/accountOnboarding';
import { prisma } from '../dataAccess/prisma/client';
import { serializeDatabase } from '../dataAccess/prisma/workspaceStore';
import { hasPermission } from '../domain/services/rbacPolicy';

export const accountRouter = Router();

const select = {
  id: true, email: true, fullName: true, title: true, department: true,
  status: true, isActive: true, requestedRoleCode: true, createdAt: true,
  assignment: { select: { roleCode: true, scopeLevel: true, brandId: true, propertyId: true } },
} satisfies Prisma.UserSelect;
type Account = Prisma.UserGetPayload<{ select: typeof select }>;
type Action = 'update' | 'approve' | 'reject' | 'suspend' | 'delete' | 'reactivate';
const actions: Action[] = ['update', 'approve', 'reject', 'suspend', 'delete', 'reactivate'];

function publicAccount({ isActive, ...account }: Account) {
  return { ...account, status: account.status === 'ACTIVE' && !isActive ? 'SUSPENDED' : account.status };
}
function errorResponse(error: unknown, res: Response, next: (error: unknown) => void) {
  if (error instanceof AccountError) res.status(error.status).json({ error: error.message });
  else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    res.status(409).json({ error: 'Email này đã có tài khoản.' });
  } else next(error);
}
const forbidden = () => new AccountError(403, 'Chỉ Super Admin cấp tập đoàn có quyền quản trị tài khoản.');

accountRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const actor = req.maisonanActor;
  if (!actor || actor.roleCode !== 'GROUP_OWNER' || actor.scopeLevel !== 'GROUP' || !hasPermission(actor, 'admin:rbac')) {
    res.status(403).json({ error: forbidden().message });
    return;
  }
  next();
});

accountRouter.get('/', (req, res, next) => {
  const hotelGroupId = req.maisonanActor!.hotelGroupId;
  void Promise.all([
    prisma.user.findMany({ where: { assignment: { hotelGroupId } }, select, orderBy: [{ createdAt: 'desc' }, { fullName: 'asc' }] }),
    prisma.role.findMany({ select: { code: true, name: true, defaultScope: true }, orderBy: { name: 'asc' } }),
    prisma.brand.findMany({ where: { hotelGroupId }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.property.findMany({ where: { hotelGroupId }, select: { id: true, code: true, name: true, brandId: true }, orderBy: { name: 'asc' } }),
  ]).then(([accounts, roles, brands, properties]) => res.json({ accounts: accounts.map(publicAccount), roles, brands, properties })).catch(next);
});

async function assignmentFor(tx: Prisma.TransactionClient, hotelGroupId: string, input: Record<string, unknown>) {
  const { roleCode, scopeLevel, brandId, propertyId } = input;
  if (typeof roleCode !== 'string' || !await tx.role.findUnique({ where: { code: roleCode } }) ||
    (scopeLevel !== 'GROUP' && scopeLevel !== 'BRAND' && scopeLevel !== 'PROPERTY')) {
    throw new AccountError(400, 'Chọn vai trò và phạm vi dữ liệu hợp lệ.');
  }
  if (roleCode === 'GROUP_OWNER' && scopeLevel !== 'GROUP') throw new AccountError(400, 'Super Admin cần phạm vi GROUP.');
  if (scopeLevel === 'PROPERTY') {
    const property = typeof propertyId === 'string'
      ? await tx.property.findFirst({ where: { id: propertyId, hotelGroupId } })
      : null;
    if (!property) throw new AccountError(400, 'Chọn cơ sở thuộc tập đoàn hiện tại.');
    return { roleCode, scopeLevel, brandId: property.brandId, propertyId: property.id };
  }
  if (scopeLevel === 'BRAND') {
    const brand = typeof brandId === 'string' ? await tx.brand.findFirst({ where: { id: brandId, hotelGroupId } }) : null;
    if (!brand) throw new AccountError(400, 'Chọn thương hiệu thuộc tập đoàn hiện tại.');
    return { roleCode, scopeLevel, brandId: brand.id, propertyId: null };
  }
  return { roleCode, scopeLevel, brandId: null, propertyId: null };
}

async function changeAccount(req: Request, action: Action) {
  const actor = req.maisonanActor!;
  const id = String(req.params.id);
  const input = (req.body ?? {}) as Record<string, unknown>;
  return serializeDatabase(() => prisma.$transaction(async (tx) => {
    const currentActor = await tx.user.findUnique({
      where: { id: actor.id },
      select: { status: true, isActive: true, tokenVersion: true, assignment: { include: { role: true } } },
    });
    if (!currentActor || !currentActor.isActive || currentActor.status !== 'ACTIVE' || currentActor.tokenVersion !== req.maisonanTokenVersion ||
      currentActor.assignment?.hotelGroupId !== actor.hotelGroupId || currentActor.assignment?.scopeLevel !== 'GROUP' ||
      currentActor.assignment?.roleCode !== 'GROUP_OWNER' ||
      !Array.isArray(currentActor.assignment.role.permissions) || !currentActor.assignment.role.permissions.includes('admin:rbac')) throw forbidden();
    const account = await tx.user.findFirst({ where: { id, assignment: { hotelGroupId: actor.hotelGroupId } }, select });
    if (!account?.assignment) throw new AccountError(404, 'Không tìm thấy tài khoản trong tập đoàn.');
    const before = publicAccount(account);
    const prevAssignment = account.assignment;
    const editing = action === 'update' || action === 'approve';
    if ((action === 'approve' || action === 'reject') && before.status !== 'PENDING') throw new AccountError(409, 'Yêu cầu đăng ký đã được xử lý.');
    if (action === 'reactivate' && before.status !== 'SUSPENDED') throw new AccountError(409, 'Chỉ mở khóa tài khoản đang bị khóa.');
    if (action === 'suspend' && before.status !== 'ACTIVE') throw new AccountError(409, 'Chỉ khóa tài khoản đang hoạt động.');
    const status = action === 'approve' || action === 'reactivate' ? 'ACTIVE'
      : action === 'suspend' || action === 'delete' || action === 'reject' ? 'SUSPENDED' : before.status;
    const access = editing ? await assignmentFor(tx, actor.hotelGroupId, input) : prevAssignment;
    const fullName = editing ? textField(input.fullName) : account.fullName;
    const title = editing ? textField(input.title) : account.title;
    const department = editing ? textField(input.department) : account.department;
    const email = editing ? normalizeEmail(input.email) : account.email;
    if (!fullName || !title || !department || !email) throw new AccountError(400, 'Nhập họ tên, email, chức danh và bộ phận hợp lệ.');
    const wasAdmin = before.status === 'ACTIVE' && prevAssignment.roleCode === 'GROUP_OWNER' && prevAssignment.scopeLevel === 'GROUP';
    const remainsAdmin = status === 'ACTIVE' && access.roleCode === 'GROUP_OWNER' && access.scopeLevel === 'GROUP';
    if (wasAdmin && !remainsAdmin) {
      const others = await tx.user.count({
        where: { id: { not: id }, status: 'ACTIVE', isActive: true,
          assignment: { hotelGroupId: actor.hotelGroupId, roleCode: 'GROUP_OWNER', scopeLevel: 'GROUP' } },
      });
      if (!others) throw new AccountError(409, 'Tập đoàn phải còn ít nhất một Super Admin đang hoạt động.');
    }
    const changedAccess = ['roleCode', 'scopeLevel', 'brandId', 'propertyId'].some((key) =>
      prevAssignment[key as keyof typeof prevAssignment] !== access[key as keyof typeof access]);
    const revoke = status !== before.status || changedAccess || email !== account.email || action === 'delete';
    const updated = await tx.user.update({ where: { id }, data: {
      fullName, title, department, email, status, isActive: status === 'ACTIVE',
      ...(revoke ? { tokenVersion: { increment: 1 } } : {}),
      ...(editing ? { assignment: { update: access } } : {}),
    }, select });
    if (revoke) await tx.authSession.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    const auditActions: Record<Action, string> = {
      update: 'ACCOUNT_UPDATED', approve: 'ACCOUNT_APPROVED', reject: 'ACCOUNT_REJECTED', suspend: 'ACCOUNT_SUSPENDED',
      delete: 'ACCOUNT_REMOVED', reactivate: 'ACCOUNT_REACTIVATED',
    };
    await tx.auditLog.create({ data: {
      userId: actor.id, hotelGroupId: actor.hotelGroupId, actorName: actor.fullName, actorRole: actor.roleCode,
      action: auditActions[action], resourceType: 'User', resourceId: id, scopeContext: actor.hotelGroupId,
      details: `${before.status}/${prevAssignment.roleCode}/${prevAssignment.scopeLevel} → ${status}/${access.roleCode}/${access.scopeLevel}`,
    } });
    return publicAccount(updated);
  }));
}

accountRouter.patch('/:id', (req, res, next) => {
  const action = actions.find((value) => value === req.body?.action && value !== 'delete');
  if (!action) { res.status(400).json({ error: 'Hành động quản trị không hợp lệ.' }); return; }
  void changeAccount(req, action).then((account) => res.json(account)).catch((error: unknown) => errorResponse(error, res, next));
});
accountRouter.delete('/:id', (req, res, next) => {
  void changeAccount(req, 'delete').then((account) => res.json(account)).catch((error: unknown) => errorResponse(error, res, next));
});

