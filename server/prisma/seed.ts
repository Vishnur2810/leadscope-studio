import 'dotenv/config';
import bcrypt from 'bcryptjs';
import {
  ActivityAction,
  LeadStatus,
  PrismaClient,
  Role,
  SourceType,
  VerificationStatus,
} from '@prisma/client';
import { normalizeBusinessName, normalizeDomain } from '../src/utils/normalize';

const prisma = new PrismaClient();

async function main() {
  if (process.argv.includes('--if-empty') && await prisma.user.count() > 0) return;
  console.log('Seeding LeadScope database with demo users, service categories, and labeled sample leads...');

  const passwordHash = await bcrypt.hash('LeadScope2026!', 10);

  const [admin, reviewer, researcher] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'admin@basixeratech.demo' },
      update: { name: 'Ananya Rao', role: Role.ADMIN, isActive: true },
      create: {
        name: 'Ananya Rao',
        email: 'admin@basixeratech.demo',
        passwordHash,
        role: Role.ADMIN,
        isActive: true,
      },
    }),
    prisma.user.upsert({
      where: { email: 'reviewer@basixeratech.demo' },
      update: { name: 'Karthik Nair', role: Role.REVIEWER, isActive: true },
      create: {
        name: 'Karthik Nair',
        email: 'reviewer@basixeratech.demo',
        passwordHash,
        role: Role.REVIEWER,
        isActive: true,
      },
    }),
    prisma.user.upsert({
      where: { email: 'researcher@basixeratech.demo' },
      update: { name: 'Meera Krishnan', role: Role.RESEARCHER, isActive: true },
      create: {
        name: 'Meera Krishnan',
        email: 'researcher@basixeratech.demo',
        passwordHash,
        role: Role.RESEARCHER,
        isActive: true,
      },
    }),
  ]);

  const categoryDefs = [
    {
      name: 'Website Development',
      description: 'Corporate websites, marketing portals, and performance-focused web platforms.',
    },
    {
      name: 'UI/UX Design',
      description: 'Design systems, user research, prototyping, and responsive product redesigns.',
    },
    {
      name: 'Software Development',
      description: 'Custom web applications, internal workflow systems, and API integrations.',
    },
    {
      name: 'AI Solutions',
      description: 'AI workflow automation, document intelligence, and custom assistant integrations.',
    },
    {
      name: 'Cloud & DevOps',
      description: 'Cloud migration, CI/CD automation, and scalable backend infrastructure.',
    },
    {
      name: 'Mobile App Development',
      description: 'Cross-platform customer and field-operations mobile applications.',
    },
  ];

  const categories = new Map<string, string>();
  for (const cat of categoryDefs) {
    const rec = await prisma.serviceCategory.upsert({
      where: { name: cat.name },
      update: { description: cat.description },
      create: cat,
    });
    categories.set(cat.name, rec.id);
  }

  // Idempotent sample lead seeding: clear prior sample leads before inserting fresh demo records
  await prisma.lead.deleteMany({ where: { isSampleData: true } });

  const sampleLeads = [
    {
      businessName: 'Veridian Logistics Group Ltd.',
      websiteUrl: 'https://www.veridianlogistics.example.com',
      industry: 'Supply Chain & Logistics',
      location: 'Chennai, India',
      description:
        'Regional freight and warehouse operator publishing shipment schedules manually via static PDFs.',
      publicContactEmail: 'info@veridianlogistics.example.com',
      publicPhone: '+91-44-2800-1100',
      contactPageUrl: 'https://www.veridianlogistics.example.com/contact',
      publicSocialUrl: 'https://www.linkedin.com/company/veridian-logistics-example',
      sourceType: SourceType.DIRECTORY,
      sourceName: 'India Logistics Public Directory',
      sourceUrl: 'https://directory.example.org/listings/veridian-logistics',
      researchDate: new Date('2026-11-18T09:30:00Z'),
      verificationStatus: VerificationStatus.VERIFIED,
      verifiedById: reviewer.id,
      verifiedAt: new Date('2026-11-19T11:00:00Z'),
      status: LeadStatus.REVIEWED,
      isArchived: false,
      createdById: researcher.id,
      serviceNeeds: [
        { name: 'Software Development', priorityNote: 'Customer shipment tracking portal' },
        { name: 'Website Development', priorityNote: 'Modernize outdated static site' },
      ],
      note: {
        suitabilityReason:
          'Public website lacks self-service shipment tracking and relies on downloadable PDF rate sheets, making them a strong fit for custom web software.',
        verificationNeeded:
          'Confirm whether they already maintain an internal IT team before scheduling an initial discovery enquiry.',
      },
    },
    {
      businessName: 'Suncrest Diagnostic Clinics Pvt. Ltd.',
      websiteUrl: 'https://suncrestdiagnostics.example.com',
      industry: 'Healthcare & Diagnostics',
      location: 'Bengaluru, India',
      description:
        'Multi-branch diagnostic center network offering lab testing across 6 urban clinics.',
      publicContactEmail: 'care@suncrestdiagnostics.example.com',
      publicPhone: '+91-80-4100-2200',
      contactPageUrl: 'https://suncrestdiagnostics.example.com/enquiries',
      publicSocialUrl: 'https://www.linkedin.com/company/suncrest-diagnostics-example',
      sourceType: SourceType.MANUAL_RESEARCH,
      sourceName: 'Public Clinic Registry',
      sourceUrl: 'https://healthregistry.example.org/clinics/suncrest',
      researchDate: new Date('2026-11-22T14:15:00Z'),
      verificationStatus: VerificationStatus.VERIFIED,
      verifiedById: reviewer.id,
      verifiedAt: new Date('2026-11-23T10:20:00Z'),
      status: LeadStatus.CONTACTED,
      isArchived: false,
      createdById: researcher.id,
      serviceNeeds: [
        { name: 'UI/UX Design', priorityNote: 'Mobile-first appointment booking flow' },
        { name: 'AI Solutions', priorityNote: 'Automated report FAQ triage assistant' },
      ],
      note: {
        suitabilityReason:
          'Booking flow on their public website is non-responsive on mobile devices and has high drop-off friction.',
        verificationNeeded:
          'Verify compliance requirements for patient-facing scheduling portals.',
      },
    },
    {
      businessName: 'Kaveri Precision Components Inc.',
      websiteUrl: 'https://kaveriprecision.example.com',
      industry: 'Industrial Manufacturing',
      location: 'Coimbatore, India',
      description:
        'CNC precision parts manufacturer supplying automotive and aerospace Tier-2 buyers.',
      publicContactEmail: 'sales@kaveriprecision.example.com',
      publicPhone: '+91-422-260-3300',
      contactPageUrl: 'https://kaveriprecision.example.com/contact-us',
      publicSocialUrl: null,
      sourceType: SourceType.MANUAL_RESEARCH,
      sourceName: 'Coimbatore Engineering Chamber',
      sourceUrl: 'https://chamber.example.org/members/kaveri-precision',
      researchDate: new Date('2026-11-26T08:45:00Z'),
      verificationStatus: VerificationStatus.PENDING_REVIEW,
      verifiedById: null,
      verifiedAt: null,
      status: LeadStatus.RESEARCHING,
      isArchived: false,
      createdById: researcher.id,
      serviceNeeds: [
        { name: 'Website Development', priorityNote: 'Export-ready B2B catalog website' },
        { name: 'AI Solutions', priorityNote: 'RFQ spec sheet extraction workflow' },
      ],
      note: {
        suitabilityReason:
          'Exporting to European buyers with a legacy non-HTTPS catalog site; clear upside for a modern B2B product showcase and RFQ intake.',
        verificationNeeded:
          'Confirm official public domain spelling and verify their active export product lines.',
      },
    },
    {
      businessName: 'Harborline FinOps Advisory LLC',
      websiteUrl: 'https://harborlinefinops.example.com',
      industry: 'Financial Services',
      location: 'Mumbai, India',
      description:
        'Mid-market corporate treasury and bookkeeping advisory serving SaaS startups.',
      publicContactEmail: 'hello@harborlinefinops.example.com',
      publicPhone: '+91-22-6100-4400',
      contactPageUrl: 'https://harborlinefinops.example.com/contact',
      publicSocialUrl: 'https://www.linkedin.com/company/harborline-finops-example',
      sourceType: SourceType.REFERRAL,
      sourceName: 'Startup Ecosystem Partner List',
      sourceUrl: 'https://partners.example.org/advisors/harborline',
      researchDate: new Date('2026-11-29T11:00:00Z'),
      verificationStatus: VerificationStatus.VERIFIED,
      verifiedById: admin.id,
      verifiedAt: new Date('2026-11-30T09:15:00Z'),
      status: LeadStatus.FOLLOW_UP_REQUIRED,
      isArchived: false,
      createdById: reviewer.id,
      serviceNeeds: [
        { name: 'Software Development', priorityNote: 'Client document intake dashboard' },
        { name: 'AI Solutions', priorityNote: 'Automated invoice anomaly summaries' },
      ],
      note: {
        suitabilityReason:
          'Actively scaling from 25 to 80 retainer clients and looking to replace manual spreadsheet reconciliation.',
        verificationNeeded:
          'Confirm preferred accounting platform integrations (Zoho Books vs. Tally).',
      },
    },
    {
      businessName: 'Nila Artisan Foods Co.',
      websiteUrl: 'https://nilaartisanfoods.example.com',
      industry: 'Food & D2C Retail',
      location: 'Kochi, India',
      description:
        'Specialty spice and cold-pressed oil brand expanding from wholesale into direct online orders.',
      publicContactEmail: 'support@nilaartisanfoods.example.com',
      publicPhone: '+91-484-290-5500',
      contactPageUrl: 'https://nilaartisanfoods.example.com/pages/contact',
      publicSocialUrl: 'https://instagram.com/nilaartisanfoods_example',
      sourceType: SourceType.CSV_IMPORT,
      sourceName: 'South India D2C Expo Exhibitor List',
      sourceUrl: 'https://d2cexpo.example.org/2026/exhibitors',
      researchDate: new Date('2026-12-01T10:00:00Z'),
      verificationStatus: VerificationStatus.UNVERIFIED,
      verifiedById: null,
      verifiedAt: null,
      status: LeadStatus.NEW,
      isArchived: false,
      createdById: researcher.id,
      serviceNeeds: [
        { name: 'Website Development', priorityNote: 'D2C storefront redesign' },
        { name: 'UI/UX Design', priorityNote: 'Product storytelling and checkout UX' },
      ],
      note: {
        suitabilityReason:
          'Strong retail packaging and brand identity, but current website loads slowly and lacks structured product filters.',
        verificationNeeded:
          'Verify whether storefront is hosted on Shopify or custom WordPress.',
      },
    },
    {
      businessName: 'ApexGrid Solar EPC Corp.',
      websiteUrl: 'https://apexgridsolar.example.com',
      industry: 'Clean Energy',
      location: 'Hyderabad, India',
      description:
        'Commercial rooftop solar EPC contractor managing installation proposals and maintenance logs.',
      publicContactEmail: 'enquiries@apexgridsolar.example.com',
      publicPhone: '+91-40-2300-6600',
      contactPageUrl: 'https://apexgridsolar.example.com/get-a-quote',
      publicSocialUrl: 'https://www.linkedin.com/company/apexgrid-solar-example',
      sourceType: SourceType.MANUAL_RESEARCH,
      sourceName: 'CleanTech India Member Directory',
      sourceUrl: 'https://cleantech.example.org/members/apexgrid',
      researchDate: new Date('2026-12-03T16:20:00Z'),
      verificationStatus: VerificationStatus.VERIFIED,
      verifiedById: reviewer.id,
      verifiedAt: new Date('2026-12-04T09:00:00Z'),
      status: LeadStatus.CONVERTED,
      isArchived: false,
      createdById: researcher.id,
      serviceNeeds: [
        { name: 'Software Development', priorityNote: 'Solar ROI calculator & proposal tool' },
        { name: 'UI/UX Design', priorityNote: 'Field inspection tablet interface' },
        { name: 'Cloud & DevOps', priorityNote: 'Managed cloud hosting setup' },
      ],
      note: {
        suitabilityReason:
          'High-volume commercial quote requests require a fast web calculator and structured site-survey workflow.',
        verificationNeeded:
          'All public business details verified; onboarding discovery kickoff completed.',
      },
    },
    {
      businessName: 'Deccan Heritage Textiles Ltd.',
      websiteUrl: 'https://deccanheritage.example.com',
      industry: 'Textiles & Apparel',
      location: 'Surat, India',
      description:
        'Wholesale textile mill with an inactive brochure website and no stated digital initiatives.',
      publicContactEmail: 'office@deccanheritage.example.com',
      publicPhone: null,
      contactPageUrl: 'https://deccanheritage.example.com/contact',
      publicSocialUrl: null,
      sourceType: SourceType.DIRECTORY,
      sourceName: 'Textile Trade Association Index',
      sourceUrl: 'https://textileindex.example.org/deccan-heritage',
      researchDate: new Date('2026-11-12T12:00:00Z'),
      verificationStatus: VerificationStatus.NEEDS_CORRECTION,
      verifiedById: reviewer.id,
      verifiedAt: new Date('2026-11-15T15:30:00Z'),
      status: LeadStatus.NOT_RELEVANT,
      isArchived: true,
      archivedAt: new Date('2026-11-16T10:00:00Z'),
      createdById: researcher.id,
      serviceNeeds: [{ name: 'Website Development', priorityNote: 'Archived: out of current ICP' }],
      note: {
        suitabilityReason:
          'Initially flagged due to outdated web presence during regional wholesale directory review.',
        verificationNeeded:
          'Archived because public trade listing showed no active web or software budget; keep archived for duplicate prevention.',
      },
    },
  ];

  for (const item of sampleLeads) {
    const lead = await prisma.lead.create({
      data: {
        businessName: item.businessName,
        normalizedName: normalizeBusinessName(item.businessName),
        websiteUrl: item.websiteUrl,
        normalizedDomain: normalizeDomain(item.websiteUrl),
        industry: item.industry,
        location: item.location,
        description: item.description,
        publicContactEmail: item.publicContactEmail,
        publicPhone: item.publicPhone,
        contactPageUrl: item.contactPageUrl,
        publicSocialUrl: item.publicSocialUrl,
        sourceType: item.sourceType,
        sourceName: item.sourceName,
        sourceUrl: item.sourceUrl,
        researchDate: item.researchDate,
        verificationStatus: item.verificationStatus,
        verifiedById: item.verifiedById,
        verifiedAt: item.verifiedAt,
        status: item.status,
        isArchived: item.isArchived,
        archivedAt: item.archivedAt ?? null,
        isSampleData: true,
        createdById: item.createdById,
        serviceNeeds: {
          create: item.serviceNeeds.map((sn) => ({
            serviceCategoryId: categories.get(sn.name)!,
            priorityNote: sn.priorityNote,
          })),
        },
        researchNotes: {
          create: {
            authorId: item.createdById,
            suitabilityReason: item.note.suitabilityReason,
            verificationNeeded: item.note.verificationNeeded,
          },
        },
      },
    });

    await prisma.leadActivityLog.create({
      data: {
        leadId: lead.id,
        actorId: item.createdById,
        action:
          item.sourceType === SourceType.CSV_IMPORT
            ? ActivityAction.IMPORTED
            : ActivityAction.CREATED,
        details: {
          summary: `Seeded sample lead from ${item.sourceName}`,
          status: item.status,
        },
      },
    });

    if (item.verifiedById && item.verificationStatus === VerificationStatus.VERIFIED) {
      await prisma.leadActivityLog.create({
        data: {
          leadId: lead.id,
          actorId: item.verifiedById,
          action: ActivityAction.VERIFIED,
          details: { summary: 'Source URL and public business details verified.' },
        },
      });
    }

    if (item.isArchived) {
      await prisma.leadActivityLog.create({
        data: {
          leadId: lead.id,
          actorId: reviewer.id,
          action: ActivityAction.ARCHIVED,
          details: { summary: 'Archived out-of-scope lead while preserving duplicate history.' },
        },
      });
    }
  }

  console.log(
    `Seed completed: 3 demo users, ${categoryDefs.length} service categories, ${sampleLeads.length} sample leads.`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
