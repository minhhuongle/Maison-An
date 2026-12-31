import type { RequestHandler } from 'express';
import { EventEmitter } from 'node:events';
import { prisma } from '../../dataAccess/prisma/client';
import { hasPermission, resolveEffectiveScope } from '../../domain/services/rbacPolicy';

const events = new EventEmitter();
events.setMaxListeners(0);
export const publishServiceEvent = (propertyId: string) => { events.emit('request', propertyId); };

export const serviceEvents: RequestHandler = async (req, res, next) => {
  try {
    const actor = req.maisonanActor;
    if (!actor || !hasPermission(actor, 'operations:read')) { res.status(403).end(); return; }
    const properties = await prisma.property.findMany({ where: { hotelGroupId: actor.hotelGroupId } });
    const query = (key: string) => typeof req.query[key] === 'string' ? req.query[key] : undefined;
    const groupId = query('groupId') ?? actor.hotelGroupId, brandId = query('brandId'), propertyId = query('propertyId');
    const scope = resolveEffectiveScope(actor, { groupId, brandId, propertyId }, properties as Parameters<typeof resolveEffectiveScope>[2]);
    if (groupId !== actor.hotelGroupId || scope.isClamped || ((brandId || propertyId) && !scope.allowedPropertyIds.length)) {
      res.status(403).end(); return;
    }
    const allowed = new Set(scope.allowedPropertyIds);
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write('retry: 1500\n\n');
    const relay = (id: string) => { if (allowed.has(id)) res.write('data: refresh\n\n'); };
    events.on('request', relay);
    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15_000);
    const expiry = setTimeout(() => res.end(), 55_000);
    res.once('close', () => { clearInterval(heartbeat); clearTimeout(expiry); events.off('request', relay); });
  } catch (error) { next(error); }
};


