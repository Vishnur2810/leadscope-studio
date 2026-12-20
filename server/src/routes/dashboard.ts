import { Router } from 'express';
import { LeadStatus, VerificationStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';

const router = Router();

const ALL_STATUSES: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.RESEARCHING,
  LeadStatus.REVIEWED,
  LeadStatus.CONTACTED,
  LeadStatus.FOLLOW_UP_REQUIRED,
  LeadStatus.CONVERTED,
  LeadStatus.NOT_RELEVANT,
];

router.get('/dashboard', authenticate, async (_req, res, next) => {
  try {
    const [
      totalActiveLeads,
      verifiedLeads,
      pendingReviewLeads,
      needsCorrectionLeads,
      convertedLeads,
      archivedLeads,
      statusGroups,
      categories,
      recentActivity,
    ] = await Promise.all([
      prisma.lead.count({ where: { isArchived: false } }),
      prisma.lead.count({
        where: { isArchived: false, verificationStatus: VerificationStatus.VERIFIED },
      }),
      prisma.lead.count({
        where: {
          isArchived: false,
          verificationStatus: {
            in: [VerificationStatus.UNVERIFIED, VerificationStatus.PENDING_REVIEW],
          },
        },
      }),
      prisma.lead.count({
        where: { isArchived: false, verificationStatus: VerificationStatus.NEEDS_CORRECTION },
      }),
      prisma.lead.count({
        where: { isArchived: false, status: LeadStatus.CONVERTED },
      }),
      prisma.lead.count({ where: { isArchived: true } }),
      prisma.lead.groupBy({
        by: ['status'],
        where: { isArchived: false },
        _count: { _all: true },
      }),
      prisma.serviceCategory.findMany({
        orderBy: { name: 'asc' },
        include: {
          leadServiceNeeds: {
            where: { lead: { isArchived: false } },
            select: { leadId: true },
          },
        },
      }),
      prisma.leadActivityLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          actor: { select: { id: true, name: true, role: true } },
          lead: { select: { id: true, businessName: true, isArchived: true } },
        },
      }),
    ]);

    const statusMap = new Map(statusGroups.map((g) => [g.status, g._count._all]));
    const byStatus = ALL_STATUSES.map((status) => ({
      status,
      count: statusMap.get(status) ?? 0,
    }));

    const byServiceCategory = categories.map((cat) => ({
      categoryId: cat.id,
      name: cat.name,
      count: cat.leadServiceNeeds.length,
    }));

    res.json({
      generatedAt: new Date().toISOString(),
      kpis: {
        totalActiveLeads,
        verifiedLeads,
        pendingReviewLeads,
        needsCorrectionLeads,
        convertedLeads,
        archivedLeads,
      },
      byServiceCategory,
      byStatus,
      recentActivity,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
