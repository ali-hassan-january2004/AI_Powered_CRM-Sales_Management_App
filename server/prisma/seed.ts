import 'dotenv/config';
import bcrypt from 'bcryptjs';
import {
  PrismaClient,
  Prisma,
  Role,
  LeadStatus,
  LeadSource,
  Priority,
  DealStage,
  TaskStatus,
  ActivityType,
} from '@prisma/client';

const prisma = new PrismaClient();
const SEED_BCRYPT_ROUNDS = 10;
const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

async function resetTables() {
  // Children first, to respect foreign keys
  await prisma.activity.deleteMany();
  await prisma.task.deleteMany();
  await prisma.dealStageHistory.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.company.deleteMany();
  await prisma.user.deleteMany();
}

async function createDeal(input: {
  title: string;
  value: number;
  expectedCloseDate: Date;
  leadId: string;
  companyId: string;
  contactId?: string;
  ownerId: string;
  path: DealStage[];
  closedDaysAgo?: number;
}) {
  const { path, closedDaysAgo, ...data } = input;
  const stage = path[path.length - 1];
  const isClosed = stage === DealStage.WON || stage === DealStage.LOST;
  const closedAt = isClosed ? daysFromNow(-(closedDaysAgo ?? 4)) : null;

  const deal = await prisma.deal.create({ data: { ...data, stage, closedAt } });

  let previous: DealStage | null = null;
  for (let i = 0; i < path.length; i++) {
    const isLast = i === path.length - 1;
    await prisma.dealStageHistory.create({
      data: {
        dealId: deal.id,
        fromStage: previous,
        toStage: path[i],
        changedById: data.ownerId,
        changedAt: isLast && closedAt ? closedAt : daysFromNow(-(path.length - i) * 4 - 1),
      },
    });
    previous = path[i];
  }
  return deal;
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo data in production.');
  }

  console.log('Resetting tables...');
  await resetTables();

  // ---- Users (synthetic demo accounts) ----
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@crm.test').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe@123';
  const repPassword = 'Rep@12345';
  const [adminHash, repHash] = await Promise.all([
    bcrypt.hash(adminPassword, SEED_BCRYPT_ROUNDS),
    bcrypt.hash(repPassword, SEED_BCRYPT_ROUNDS),
  ]);

  const admin = await prisma.user.create({
    data: { name: 'Admin User', email: adminEmail, passwordHash: adminHash, role: Role.ADMIN },
  });
  const sara = await prisma.user.create({
    data: { name: 'Sara Khan', email: 'sara.khan@crm.test', passwordHash: repHash, role: Role.SALES_REP },
  });
  const ali = await prisma.user.create({
    data: { name: 'Ali Raza', email: 'ali.raza@crm.test', passwordHash: repHash, role: Role.SALES_REP },
  });
  await prisma.user.create({
    data: {
      name: 'Maya Ahmed',
      email: 'maya.ahmed@crm.test',
      passwordHash: repHash,
      role: Role.SALES_REP,
      isActive: false,
    },
  });

  // ---- Companies ----
  const [acme, globex, initech, umbrella] = await Promise.all([
    prisma.company.create({ data: { name: 'Acme Traders', website: 'https://acme.example.com', industry: 'Retail', createdById: admin.id } }),
    prisma.company.create({ data: { name: 'Globex Solutions', website: 'https://globex.example.com', industry: 'Software', createdById: admin.id } }),
    prisma.company.create({ data: { name: 'Initech Systems', website: 'https://initech.example.com', industry: 'IT Services', createdById: sara.id } }),
    prisma.company.create({ data: { name: 'Umbrella Logistics', website: 'https://umbrella.example.com', industry: 'Logistics', createdById: ali.id } }),
  ]);

  // ---- Contacts ----
  const [bilal, farah, imran, nida, tariq] = await Promise.all([
    prisma.contact.create({ data: { name: 'Bilal Hussain', email: 'bilal@acme.example.com', phone: '+92 300 0000001', companyId: acme.id, createdById: admin.id } }),
    prisma.contact.create({ data: { name: 'Farah Anwar', email: 'farah@globex.example.com', phone: '+92 300 0000002', companyId: globex.id, createdById: admin.id } }),
    prisma.contact.create({ data: { name: 'Imran Qureshi', email: 'imran@initech.example.com', phone: '+92 300 0000003', companyId: initech.id, createdById: sara.id } }),
    prisma.contact.create({ data: { name: 'Nida Rehman', email: 'nida@umbrella.example.com', phone: '+92 300 0000004', companyId: umbrella.id, createdById: ali.id } }),
    prisma.contact.create({ data: { name: 'Tariq Mehmood', email: 'tariq@umbrella.example.com', companyId: umbrella.id, createdById: ali.id } }),
  ]);

  // ---- Leads ----
  const makeLead = (d: Omit<Prisma.LeadUncheckedCreateInput, 'createdById'>) =>
    prisma.lead.create({ data: { ...d, createdById: admin.id } });

  const leads = await Promise.all([
    makeLead({ name: 'Hamza Tariq', email: 'hamza.tariq@example.com', phone: '+92 300 1000001', source: LeadSource.WEBSITE, status: LeadStatus.NEW, priority: Priority.MEDIUM, ownerId: sara.id, companyId: acme.id, contactId: bilal.id, notes: 'Submitted the website form asking about bulk pricing.' }),
    makeLead({ name: 'Ayesha Malik', email: 'ayesha.malik@example.com', phone: '+92 300 1000002', source: LeadSource.REFERRAL, status: LeadStatus.CONTACTED, priority: Priority.HIGH, ownerId: sara.id, companyId: globex.id, contactId: farah.id, notes: 'Referred by an existing customer. Interested in a CRM add-on.' }),
    makeLead({ name: 'Usman Farooq', email: 'usman.farooq@example.com', phone: '+92 300 1000003', source: LeadSource.WEBSITE, status: LeadStatus.QUALIFIED, priority: Priority.HIGH, ownerId: sara.id, companyId: initech.id, contactId: imran.id, notes: 'Budget confirmed. Wants a demo of the reporting module.' }),
    makeLead({ name: 'Noor Fatima', email: 'noor.fatima@example.com', phone: '+92 300 1000004', source: LeadSource.SOCIAL_MEDIA, status: LeadStatus.QUALIFIED, priority: Priority.MEDIUM, ownerId: ali.id, companyId: globex.id, notes: 'Found us on LinkedIn. Needs a yearly support contract.' }),
    makeLead({ name: 'Daniyal Sheikh', email: 'daniyal.sheikh@example.com', source: LeadSource.OTHER, status: LeadStatus.CONTACTED, priority: Priority.LOW, ownerId: ali.id, companyId: acme.id, notes: 'Met at a trade event. No decision timeline yet.' }),
    makeLead({ name: 'Zainab Iqbal', email: 'zainab.iqbal@example.com', phone: '+92 300 1000006', source: LeadSource.REFERRAL, status: LeadStatus.CONVERTED, priority: Priority.HIGH, ownerId: sara.id, companyId: umbrella.id, contactId: nida.id, notes: 'Signed after a two-week evaluation.' }),
    makeLead({ name: 'Kamran Butt', email: 'kamran.butt@example.com', source: LeadSource.WEBSITE, status: LeadStatus.LOST, priority: Priority.LOW, ownerId: ali.id, companyId: initech.id, notes: 'Chose a competitor due to price.' }),
    makeLead({ name: 'Hira Siddiqui', email: 'hira.siddiqui@example.com', source: LeadSource.SOCIAL_MEDIA, status: LeadStatus.NEW, priority: Priority.MEDIUM, ownerId: null, notes: 'Unassigned lead waiting for admin assignment.' }),
    makeLead({ name: 'Fahad Mirza', email: 'fahad.mirza@example.com', phone: '+92 300 1000009', source: LeadSource.REFERRAL, status: LeadStatus.QUALIFIED, priority: Priority.HIGH, ownerId: ali.id, companyId: umbrella.id, contactId: tariq.id, notes: 'Warehouse automation pilot requested.' }),
    makeLead({ name: 'Sana Javed', email: 'sana.javed@example.com', source: LeadSource.WEBSITE, status: LeadStatus.CONTACTED, priority: Priority.MEDIUM, ownerId: sara.id, notes: 'Asked for a call back next week.' }),
  ]);

  // ---- Deals (with stage history) ----
  const D = DealStage;
  const deals = [];
  deals.push(await createDeal({ title: 'Initech ERP Rollout', value: 18000, expectedCloseDate: daysFromNow(30), leadId: leads[2].id, companyId: initech.id, contactId: imran.id, ownerId: sara.id, path: [D.NEW_OPPORTUNITY, D.IN_DISCUSSION, D.PROPOSAL] }));
  deals.push(await createDeal({ title: 'Umbrella Fleet Tracking', value: 25000, expectedCloseDate: daysFromNow(-6), leadId: leads[5].id, companyId: umbrella.id, contactId: nida.id, ownerId: sara.id, path: [D.NEW_OPPORTUNITY, D.IN_DISCUSSION, D.PROPOSAL, D.NEGOTIATION, D.WON], closedDaysAgo: 6 }));
  deals.push(await createDeal({ title: 'Umbrella Warehouse Pilot', value: 9500, expectedCloseDate: daysFromNow(45), leadId: leads[8].id, companyId: umbrella.id, contactId: tariq.id, ownerId: ali.id, path: [D.NEW_OPPORTUNITY, D.IN_DISCUSSION] }));
  deals.push(await createDeal({ title: 'Globex Support Contract', value: 12000, expectedCloseDate: daysFromNow(14), leadId: leads[3].id, companyId: globex.id, ownerId: ali.id, path: [D.NEW_OPPORTUNITY, D.IN_DISCUSSION, D.PROPOSAL, D.NEGOTIATION] }));
  deals.push(await createDeal({ title: 'Initech Training Package', value: 4000, expectedCloseDate: daysFromNow(-10), leadId: leads[6].id, companyId: initech.id, ownerId: ali.id, path: [D.NEW_OPPORTUNITY, D.IN_DISCUSSION, D.LOST], closedDaysAgo: 10 }));
  deals.push(await createDeal({ title: 'Globex CRM Add-on', value: 7000, expectedCloseDate: daysFromNow(-20), leadId: leads[1].id, companyId: globex.id, contactId: farah.id, ownerId: sara.id, path: [D.NEW_OPPORTUNITY, D.IN_DISCUSSION, D.PROPOSAL, D.WON], closedDaysAgo: 20 }));

  // ---- Tasks (mix of overdue, upcoming, completed, cancelled) ----
  await prisma.task.createMany({
    data: [
      { title: 'Call Ayesha about add-on pricing', description: 'Share the updated price sheet.', dueDate: daysFromNow(-3), status: TaskStatus.PENDING, assigneeId: sara.id, leadId: leads[1].id },
      { title: 'Send reporting module demo invite', dueDate: daysFromNow(2), status: TaskStatus.PENDING, assigneeId: sara.id, leadId: leads[2].id },
      { title: 'Prepare ERP proposal draft', dueDate: daysFromNow(5), status: TaskStatus.PENDING, assigneeId: sara.id, dealId: deals[0].id },
      { title: 'Introduce team to Imran', dueDate: daysFromNow(7), status: TaskStatus.PENDING, assigneeId: sara.id, contactId: imran.id },
      { title: 'Send support contract terms', dueDate: daysFromNow(-2), status: TaskStatus.COMPLETED, completedAt: daysFromNow(-3), assigneeId: ali.id, leadId: leads[3].id },
      { title: 'Schedule pilot kickoff', dueDate: daysFromNow(1), status: TaskStatus.PENDING, assigneeId: ali.id, leadId: leads[8].id },
      { title: 'Follow up on lost deal feedback', dueDate: daysFromNow(-8), status: TaskStatus.CANCELLED, assigneeId: ali.id, leadId: leads[6].id },
      { title: 'Negotiate final contract price', dueDate: daysFromNow(-1), status: TaskStatus.PENDING, assigneeId: ali.id, dealId: deals[3].id },
    ],
  });

  // ---- Activities ----
  await prisma.activity.createMany({
    data: [
      { type: ActivityType.CALL, content: 'Intro call. Customer wants reporting and role-based access.', authorId: sara.id, leadId: leads[2].id },
      { type: ActivityType.EMAIL, content: 'Sent product overview and pricing PDF.', authorId: sara.id, leadId: leads[1].id },
      { type: ActivityType.NOTE, content: 'Budget approved internally; waiting on legal review.', authorId: sara.id, dealId: deals[0].id },
      { type: ActivityType.MEETING, content: 'Demo held with two stakeholders. Positive feedback.', authorId: ali.id, leadId: leads[8].id },
      { type: ActivityType.NOTE, content: 'Competitor offered a lower price; customer chose them.', authorId: ali.id, leadId: leads[6].id },
      { type: ActivityType.NOTE, content: 'Negotiating payment terms (net 45 requested).', authorId: ali.id, dealId: deals[3].id },
    ],
  });

  console.log('Seed complete.');
  console.log(`Admin login: ${adminEmail} / ${adminPassword}`);
  console.log(`Rep login:   sara.khan@crm.test / ${repPassword}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
