import type { PrismaClient } from '@prisma/client';
import { demoIdentity, isDemoIdentity } from '../demoIdentity';
import { IDS } from '../seed/hospitalitySeed';

// Only immutable demo identifiers and exact system defaults qualify.
// User-authored content, credentials, legal names, assignments and audit history stay intact.
export async function upgradeAureliaSample(db: PrismaClient, { dryRun = true } = {}) {
  return db.$transaction(async tx => {
    const { id, code, name } = demoIdentity;
    const occupied = await tx.hotelGroup.findUnique({ where: { code }, select: { id: true } });
    if (occupied && occupied.id !== id) throw Error('AG-GRP_CONFLICT');
    const group = await tx.hotelGroup.findUnique({ where: { id } });
    if (!group || !isDemoIdentity(group)) return { dryRun, status: 'unrelated', writes: 0 };
    const groupChanged = group.code !== code || group.name !== name;
    const changes: Array<() => Promise<unknown>> = [];
    if (groupChanged) changes.push(() => tx.hotelGroup.update({ where: { id }, data: { code, name } }));
    const brands = await tx.brand.findMany({ where: { hotelGroupId: id } });
    for (const brand of brands) {
      const label = brand.id === IDS.BRAND_GRAND && brand.name === 'Luxora Grand' ? 'Aurelia Grand' :
        brand.id === IDS.BRAND_RESORTS && brand.name === 'Luxora Resorts' ? 'Aurelia Heritage' : undefined;
      if (label) changes.push(() => tx.brand.update({ where: { id: brand.id }, data: { name: label } }));
    }
    const properties = await tx.property.findMany({ where: { hotelGroupId: id } });
    for (const property of properties) {
      const label = property.id === IDS.PROP_SAIGON && property.name === 'Luxora Grand Saigon' ? 'Aurelia Grand Saigon' :
        property.id === IDS.PROP_HANOI && ['Luxora Grand Hanoi','Luxora Heritage Hanoi'].includes(property.name) ? 'Aurelia Heritage Hanoi' :
        property.id === IDS.PROP_PHUQUOC && ['Luxora Resort Phu Quoc','Luxora Resort Phú Quốc'].includes(property.name) ? 'Aurelia Bay Resort Phú Quốc' : undefined;
      if (label) changes.push(() => tx.property.update({ where: { id: property.id }, data: { name: label } }));
    }
    const rooms = await tx.roomType.findMany({ where: { propertyId: { in: properties.map(p => p.id) }, name: 'Luxora Royal Penthouse' } });
    for (const room of rooms) changes.push(() => tx.roomType.update({ where: { id: room.id }, data: { name: 'Aurelia Royal Penthouse' } }));
    if (!dryRun) for (const write of changes) await write();
    return { dryRun, status: !changes.length ? 'unchanged' : dryRun ? 'planned' : 'applied',
      planned: changes.length, writes: dryRun ? 0 : changes.length };
  });
}
