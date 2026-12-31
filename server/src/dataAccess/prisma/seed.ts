import bcrypt from 'bcryptjs';
import { ROLE_DEFINITIONS } from '../../domain/services/rbacPolicy';
import { createInitialSeedDataset, IDS } from '../seed/hospitalitySeed';
import { prisma } from './client';
import { businessRows } from './workspaceStore';

export async function seedDatabase() {
  const initial = createInitialSeedDataset();
  await prisma.$transaction(async (tx) => {
    if (await tx.workspaceState.findUnique({ where: { namespace: 'seed' } }) || await tx.user.count()) return;
    const password = process.env.MAISONAN_DEV_SEED_PASSWORD;
    if (!password || password.length < 12 || Buffer.byteLength(password) > 72) {
      throw new Error('Set MAISONAN_DEV_SEED_PASSWORD for the local sample accounts (12–72 password bytes)');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    for (const group of initial.hotelGroups) await tx.hotelGroup.create({ data: group });
    await tx.brand.createMany({ data: initial.brands });
    await tx.property.createMany({ data: initial.properties });
    await tx.building.createMany({ data: initial.buildings });
    await tx.floor.createMany({ data: initial.floors });
    await tx.roomType.createMany({ data: initial.roomTypes });
    await tx.room.createMany({ data: initial.rooms });
    await tx.role.createMany({ data: Object.values(ROLE_DEFINITIONS) });
    for (const persona of initial.users) {
      const { roleCode, scopeLevel, hotelGroupId, brandId, propertyId, ...user } = persona;
      await tx.user.create({ data: { ...user, passwordHash } });
      await tx.userAssignment.create({ data: { userId: user.id, roleCode, scopeLevel, hotelGroupId, brandId, propertyId } });
    }
    await tx.auditLog.createMany({ data: initial.auditLogs.map((log) => ({
      ...log, hotelGroupId: IDS.GROUP_MAISONAN, createdAt: new Date(log.createdAt),
    })) });
    await tx.businessRecord.createMany({ data: businessRows(initial) });
    await tx.workspaceState.create({ data: { namespace: 'seed', payload: true } });
  }, { timeout: 30_000 });
}

