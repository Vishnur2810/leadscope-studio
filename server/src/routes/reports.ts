import { Router } from 'express';
import { LeadStatus, Prisma, VerificationStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import {
  computeReportSummary,
  generateLeadsCsv,
  generateLeadsPdfBuffer,
} from '../services/reportExportService';

const router = Router();

const reportQuerySchema = z.object({
  leadIds: z.array(z.string().uuid()).optional(),
  filters: z
    .object({
      q: z.string().optional(),
      industry: z.string().optional(),
      location: z.string().optional(),
      serviceCategoryId: z.string().optional(),
      status: z.string().optional(),
      verificationStatus: z.string().optional(),
      archived: z.enum(['active', 'archived', 'all']).optional(),
      fromDate: z.string().optional(),
      toDate: z.string().optional(),
    })
    .optional(),
});

async function fetchSelectedLeads(body: z.infer<typeof reportQuerySchema>) {
  const where: Prisma.LeadWhereInput = {};

  if (body.leadIds && body.leadIds.length > 0) {
    where.id = { in: body.leadIds };
  } else if (body.filters) {
    const f = body.filters;
    if (f.archived === 'active') where.isArchived = false;
    else if (f.archived === 'archived') where.isArchived = true;

    if (f.q?.trim()) {
      where.OR = [
        { businessName: { contains: f.q.trim(), mode: 'insensitive' } },
        { websiteUrl: { contains: f.q.trim(), mode: 'insensitive' } },
        { description: { contains: f.q.trim(), mode: 'insensitive' } },
      ];
    }
    if (f.industry?.trim()) where.industry = { equals: f.industry.trim(), mode: 'insensitive' };
    if (f.location?.trim()) where.location = { contains: f.location.trim(), mode: 'insensitive' };
    if (f.status && Object.values(LeadStatus).includes(f.status as LeadStatus)) {
      where.status = f.status as LeadStatus;
    }
    if (
      f.verificationStatus &&
      Object.values(VerificationStatus).includes(f.verificationStatus as VerificationStatus)
    ) {
      where.verificationStatus = f.verificationStatus as VerificationStatus;
    }
    if (f.serviceCategoryId?.trim()) {
      where.serviceNeeds = { some: { serviceCategoryId: f.serviceCategoryId.trim() } };
    }
    if (f.fromDate || f.toDate) {
      where.researchDate = {};
      if (f.fromDate && !Number.isNaN(Date.parse(f.fromDate))) {
        where.researchDate.gte = new Date(f.fromDate);
      }
      if (f.toDate && !Number.isNaN(Date.parse(f.toDate))) {
        const end = new Date(f.toDate);
        end.setUTCHours(23, 59, 59, 999);
        where.researchDate.lte = end;
      }
    }
  }

  return prisma.lead.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }],
    include: {
      serviceNeeds: { include: { serviceCategory: { select: { id: true, name: true } } } },
      researchNotes: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: { author: { select: { name: true } } },
      },
      createdBy: { select: { name: true } },
      verifiedBy: { select: { name: true } },
    },
  });
}

router.use(authenticate);

router.post('/reports/preview', async (req, res, next) => {
  try {
    const parsed = reportQuerySchema.parse(req.body ?? {});
    const leads = await fetchSelectedLeads(parsed);
    const summary = computeReportSummary(leads);
    res.json({ summary, leads });
  } catch (err) {
    next(err);
  }
});

router.post('/reports/export/csv', async (req, res, next) => {
  try {
    const parsed = reportQuerySchema.parse(req.body ?? {});
    const leads = await fetchSelectedLeads(parsed);
    if (leads.length === 0) {
      throw new AppError(400, 'No leads matched your export selection.', 'EMPTY_EXPORT');
    }
    const csv = generateLeadsCsv(leads);
    const dateSlug = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="leadscope-report-${dateSlug}.csv"`
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.post('/reports/export/pdf', async (req, res, next) => {
  try {
    const parsed = reportQuerySchema.parse(req.body ?? {});
    const leads = await fetchSelectedLeads(parsed);
    if (leads.length === 0) {
      throw new AppError(400, 'No leads matched your export selection.', 'EMPTY_EXPORT');
    }

    const filterSummary = parsed.leadIds?.length
      ? `${parsed.leadIds.length} manually selected lead(s)`
      : 'Filtered database query';

    const pdfBuffer = await generateLeadsPdfBuffer(leads, filterSummary);
    const dateSlug = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="leadscope-report-${dateSlug}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
