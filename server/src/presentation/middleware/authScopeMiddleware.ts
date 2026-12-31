import { Request, RequestHandler } from 'express';
import { hospitalityRepository } from '../../dataAccess/repositories/hospitalityRepository';
import type { UserPersona } from '../../domain/entities/hospitality';
import { ResolvedScope, resolveEffectiveScope } from '../../domain/services/rbacPolicy';

declare global {
  namespace Express {
    interface Request {
      maisonanScope?: ResolvedScope;
    }
  }
}

export function requestedScope(req: Request, user: UserPersona) {
  const readFilter = (key: string) => typeof req.query[key] === 'string' ? String(req.query[key]) : undefined;
  const groupId = readFilter('groupId') ?? user.hotelGroupId;
  const brandId = readFilter('brandId');
  const propertyId = readFilter('propertyId');
  const scope = resolveEffectiveScope(user, { groupId, brandId, propertyId }, hospitalityRepository.getProperties());
  if (groupId === user.hotelGroupId && !scope.isClamped && ((!brandId && !propertyId) || scope.allowedPropertyIds.length)) return scope;
}

export const authScopeMiddleware: RequestHandler = (req, res, next) => {
  const user = req.maisonanActor;
  if (!user) { res.status(401).json({ error: 'Vui lòng đăng nhập.' }); return; }
  const scope = requestedScope(req, user);
  if (!scope) {
    res.status(403).json({ error: 'Phạm vi yêu cầu nằm ngoài quyền truy cập.' });
    return;
  }
  req.maisonanScope = scope;
  next();
};

