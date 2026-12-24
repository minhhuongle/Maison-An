import { aureliaAccess, aureliaSite } from '../../src/application/services/aureliaAccess';
import { prisma } from '../../src/dataAccess/prisma/client';
import { runWorkspace } from '../../src/dataAccess/prisma/workspaceStore';

async function main() {
  const email = process.argv[2]?.trim();
  if (!email || email.length > 150) throw new Error('Cách dùng: npm run demo:recover -- email@example.com');
  const code = await runWorkspace(undefined, () => aureliaAccess.issueRecovery(aureliaSite(), email));
  console.log(`Mã khôi phục dùng một lần trong 15 phút cho ${email}\n${code}`);
}

void main().catch((error: Error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
