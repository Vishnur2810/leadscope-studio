import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/index';
import { prisma } from '../src/lib/prisma';

describe('Phase 4 & 5: Live Dashboard Analytics, CSV/PDF Reports & Admin RBAC', () => {
  let researcherToken = '';
  let adminToken = '';
  let sampleLeadIds: string[] = [];

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'leadscope-test-secret';

    const [resLogin, admLogin] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: 'researcher@basixeratech.demo', password: 'LeadScope2026!' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@basixeratech.demo', password: 'LeadScope2026!' }),
    ]);

    researcherToken = resLogin.body.token;
    adminToken = admLogin.body.token;

    const leadsRes = await request(app)
      .get('/api/leads')
      .query({ archived: 'all', limit: 3 })
      .set('Authorization', `Bearer ${researcherToken}`);
    sampleLeadIds = leadsRes.body.items.map((l: { id: string }) => l.id);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('computes live PostgreSQL KPIs, 7 status stages, categories, and recent activity on /api/dashboard', async () => {
    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${researcherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.kpis.totalActiveLeads).toBeGreaterThanOrEqual(6);
    expect(res.body.kpis.archivedLeads).toBeGreaterThanOrEqual(1);
    expect(res.body.byStatus).toHaveLength(7);
    expect(res.body.byServiceCategory.length).toBeGreaterThanOrEqual(6);
    expect(res.body.recentActivity.length).toBeGreaterThanOrEqual(1);
  });

  it('previews selected leads and exports RFC 4180 CSV and valid PDF reports', async () => {
    const preview = await request(app)
      .post('/api/reports/preview')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({ leadIds: sampleLeadIds });

    expect(preview.status).toBe(200);
    expect(preview.body.summary.totalSelected).toBe(sampleLeadIds.length);

    const csvRes = await request(app)
      .post('/api/reports/export/csv')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({ leadIds: sampleLeadIds });

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Business Name,Industry,Location');
    expect(csvRes.text).toContain('Latest Suitability Reason');

    const pdfRes = await request(app)
      .post('/api/reports/export/pdf')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({ leadIds: sampleLeadIds })
      .buffer(true);

    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.slice(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('enforces ADMIN-only access on user management and category creation', async () => {
    const resUsersForbidden = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${researcherToken}`);
    expect(resUsersForbidden.status).toBe(403);

    const resCatForbidden = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({ name: 'Unauthorized Category' });
    expect(resCatForbidden.status).toBe(403);

    const resUsersOk = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resUsersOk.status).toBe(200);
    expect(resUsersOk.body.users.length).toBeGreaterThanOrEqual(3);
  });
});
