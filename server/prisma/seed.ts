import 'dotenv/config';
import { prisma } from '../src/dataAccess/prisma/client';
import { upgradeAureliaSample } from '../src/dataAccess/prisma/aurelia';
import { seedExperiences } from '../src/dataAccess/prisma/experienceSeed';
import { seedDatabase } from '../src/dataAccess/prisma/seed';

if (process.env.NODE_ENV === 'production' || process.env.MAISONAN_RUNTIME_PROFILE === 'online-demo') {
  throw new Error('Sample data seeding is restricted to local development');
}

seedDatabase().then(() => upgradeAureliaSample(prisma, { dryRun: false })).then(seedExperiences).then(() => {
  console.log('Maison An SQLite đã sẵn sàng.');
}).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());

