import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/index';
import { prisma } from '../src/lib/prisma';

describe('Phase 2: Auth, RBAC, Duplicate Detection, CSV Import & Lead CRUD', () => {
  let researcherToken = '';
  let reviewerToken = '';
  let adminToken = '';
  let createdLeadId = '';
  let importedLeadId = '';
  let categoryId = '';

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'leadscope-test-secret';

    const [resLogin, revLogin, admLogin] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: 'researcher@basixeratech.demo', password: 'LeadScope2026!' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'reviewer@basixeratech.demo', password: 'LeadScope2026!' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@basixeratech.demo', password: 'LeadScope2026!' }),
    ]);

    researcherToken = resLogin.body.token;
    reviewerToken = revLogin.body.token;
    adminToken = admLogin.body.token;

    const catRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${researcherToken}`);
    categoryId = catRes.body.categories[0].id;
  });

  afterAll(async () => {
    if (createdLeadId) {
      await prisma.lead.deleteMany({ where: { id: createdLeadId } });
    }
    if (importedLeadId) {
      await prisma.lead.deleteMany({ where: { id: importedLeadId } });
    }
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests and returns user profile for valid JWT', async () => {
    const unauth = await request(app).get('/api/leads');
    expect(unauth.status).toBe(401);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${researcherToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.role).toBe('RESEARCHER');
  });

  it('detects duplicates via normalized domain, fuzzy name, and archived leads', async () => {
    const domainDup = await request(app)
      .post('/api/leads/check-duplicates')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({
        businessName: 'Completely Different Name',
        websiteUrl: 'http://veridianlogistics.example.com/contact?ref=test',
      });
    expect(domainDup.status).toBe(200);
    expect(domainDup.body.hasDuplicates).toBe(true);
    expect(domainDup.body.matches[0].confidence).toBe('HIGH');

    const archivedDup = await request(app)
      .post('/api/leads/check-duplicates')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({
        businessName: 'Deccan Heritage Textile',
      });
    expect(archivedDup.status).toBe(200);
    expect(archivedDup.body.hasDuplicates).toBe(true);
    expect(archivedDup.body.matches.some((m: { isArchived: boolean }) => m.isArchived)).toBe(true);
  });

  it('enforces duplicate warning on POST /api/leads and allows explicit confirmation', async () => {
    const uniqueName = `Meridian BioLabs Pvt Ltd`;
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({
        businessName: uniqueName,
        websiteUrl: 'https://meridianbiolabs-test.example.org',
        industry: 'Biotechnology',
        location: 'Pune, India',
        description: 'Clinical lab automation firm.',
        publicContactEmail: 'info@meridianbiolabs-test.example.org',
        sourceType: 'MANUAL_RESEARCH',
        sourceName: 'Pune Biotech Directory',
        sourceUrl: 'https://directory.example.org/pune-biotech/meridian',
        researchDate: '2026-12-08',
        serviceCategoryIds: [categoryId],
        suitabilityReason: 'Needs custom web portal for lab partners.',
        verificationNeeded: 'Confirm active partner onboarding volume.',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.lead.verificationStatus).toBe('UNVERIFIED');
    createdLeadId = createRes.body.lead.id;

    // Duplicate attempt without confirmDuplicate returns 409
    const dupRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({
        businessName: 'Meridian BioLabs Inc',
        websiteUrl: 'https://www.meridianbiolabs-test.example.org/about',
        industry: 'Biotechnology',
        location: 'Pune, India',
        sourceName: 'Test Directory',
        sourceUrl: 'https://directory.example.org/test',
        researchDate: '2026-12-08',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_DETECTED');
  });

  it('blocks RESEARCHER from verifying leads (403) and allows REVIEWER to verify (200)', async () => {
    const forbiddenVerify = await request(app)
      .patch(`/api/leads/${createdLeadId}/verify`)
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({ verificationStatus: 'VERIFIED' });
    expect(forbiddenVerify.status).toBe(403);

    const forbiddenStatus = await request(app)
      .patch(`/api/leads/${createdLeadId}`)
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({ status: 'CONVERTED' });
    expect(forbiddenStatus.status).toBe(403);

    const reviewerVerify = await request(app)
      .patch(`/api/leads/${createdLeadId}/verify`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .send({ verificationStatus: 'VERIFIED', comment: 'Confirmed official site.' });
    expect(reviewerVerify.status).toBe(200);
    expect(reviewerVerify.body.lead.verificationStatus).toBe('VERIFIED');
    expect(reviewerVerify.body.lead.verifiedBy.role).toBe('REVIEWER');
  });

  it('imports CSV rows strictly as UNVERIFIED + CSV_IMPORT and skips duplicates', async () => {
    const csvText = [
      'businessName,websiteUrl,industry,location,sourceName,sourceUrl,researchDate,publicContactEmail,serviceCategories',
      'Vanguard Marine Robotics,https://vanguardmarine-test.example.org,Marine Tech,Chennai India,Marine Expo 2026,https://marineexpo.example.org/vanguard,2026-12-07,contact@vanguardmarine-test.example.org,Website Development;AI Solutions',
      'Veridian Logistics Group,https://veridianlogistics.example.com,Logistics,Chennai India,Duplicate Source,https://example.org/dup,2026-12-07,info@veridianlogistics.example.com,Software Development',
      'Broken Row,,Retail,Delhi,Missing Source URL,not-a-url,2026-12-07,,Website Development',
    ].join('\n');

    const importRes = await request(app)
      .post('/api/leads/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ csvText, skipDuplicates: true });

    expect(importRes.status).toBe(201);
    expect(importRes.body.summary.createdCount).toBe(1);
    expect(importRes.body.summary.skippedDuplicatesCount).toBe(1);
    expect(importRes.body.summary.errorCount).toBe(1);

    importedLeadId = importRes.body.created[0].id;
    const detail = await request(app)
      .get(`/api/leads/${importedLeadId}`)
      .set('Authorization', `Bearer ${researcherToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.lead.sourceType).toBe('CSV_IMPORT');
    expect(detail.body.lead.verificationStatus).toBe('UNVERIFIED');
  });

  it('supports multi-facet filtering and structured research notes', async () => {
    const noteRes = await request(app)
      .post(`/api/leads/${createdLeadId}/notes`)
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({
        suitabilityReason: 'Legacy client portal lacks mobile responsiveness.',
        verificationNeeded: 'Check if they use HL7/FHIR integrations.',
      });
    expect(noteRes.status).toBe(201);

    const filterRes = await request(app)
      .get('/api/leads')
      .query({ q: 'Meridian', verificationStatus: 'VERIFIED', archived: 'active' })
      .set('Authorization', `Bearer ${researcherToken}`);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.total).toBeGreaterThanOrEqual(1);
    expect(filterRes.body.items[0].id).toBe(createdLeadId);
  });

  it('lets a reviewer archive and restore a lead without losing its source', async () => {
    const original = await prisma.lead.findUniqueOrThrow({ where: { id: createdLeadId } });
    for (const isArchived of [true, false]) {
      await request(app)
        .patch(`/api/leads/${createdLeadId}/archive`)
        .set('Authorization', `Bearer ${reviewerToken}`)
        .send({ isArchived })
        .expect(200);
      const saved = await prisma.lead.findUniqueOrThrow({ where: { id: createdLeadId } });
      expect(saved.isArchived).toBe(isArchived);
      expect(Boolean(saved.archivedAt)).toBe(isArchived);
      expect(saved.sourceUrl).toBe(original.sourceUrl);
    }
  });
});
