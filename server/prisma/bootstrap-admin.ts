import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { bootstrapAdminSchema, bootstrapInitialAdmin } from '../src/modules/users/bootstrapAdmin';

async function main() {
  const parsed = bootstrapAdminSchema.safeParse({
    name: process.env.BOOTSTRAP_ADMIN_NAME,
    email: process.env.BOOTSTRAP_ADMIN_EMAIL,
    password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Set valid BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD values. ${details.join('; ')}`);
  }

  const admin = await bootstrapInitialAdmin(parsed.data);
  console.log(`Initial administrator created for ${admin.email}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Admin bootstrap failed.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
