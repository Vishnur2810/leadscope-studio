import { Router } from 'express';
import {
  ActivityAction,
  LeadStatus,
  Prisma,
  Role,
  SourceType,
  VerificationStatus,
} from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { findDuplicateLeads } from '../services/duplicateService';
import { csvRowSchema, mapCsvRowsToObjects } from '../services/csvImportService';
import { normalizeBusinessName, normalizeDomain } from '../utils/normalize';

const router = Router();

const RESEARCHER_ALLOWED_STATUSES: LeadStatus[] = [LeadStatus.NEW, LeadStatus.RESEARCHING];

const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      try {
        const u = new URL(val);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with http:// or https://' }
  );

const optionalHttpUrlSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => (typeof v === 'string' && v.trim().length > 0 ? v.trim() : null))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Optional URL must start with http:// or https://' }
  );

const optionalEmailSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => (typeof v === 'string' && v.trim().length > 0 ? v.trim() : null))
  .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
    message: 'Invalid business contact email format',
  });

const optionalStringSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => (typeof v === 'string' && v.trim().length > 0 ? v.trim() : null));

const createLeadSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters'),
  websiteUrl: optionalHttpUrlSchema,
  industry: z.string().trim().min(2, 'Industry is required'),
  location: z.string().trim().min(2, 'Location is required'),
  description: z.string().trim().optional().default(''),
  publicContactEmail: optionalEmailSchema,
  publicPhone: optionalStringSchema,
  contactPageUrl: optionalHttpUrlSchema,
  publicSocialUrl: optionalHttpUrlSchema,
  sourceType: z.nativeEnum(SourceType).optional().default(SourceType.MANUAL_RESEARCH),
  sourceName: z.string().trim().min(2, 'Source name is required'),
  sourceUrl: httpUrlSchema,
  researchDate: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), { message: 'Valid research date is required' }),
  status: z.nativeEnum(LeadStatus).optional().default(LeadStatus.NEW),
  verificationStatus: z
    .enum([VerificationStatus.UNVERIFIED, VerificationStatus.PENDING_REVIEW])
    .optional()
    .default(VerificationStatus.UNVERIFIED),
  serviceCategoryIds: z.array(z.string().uuid()).optional().default([]),
  suitabilityReason: z.string().trim().optional(),
  verificationNeeded: z.string().trim().optional(),
  confirmDuplicate: z.boolean().optional().default(false),
});

const updateLeadSchema = z.object({
  businessName: z.string().trim().min(2).optional(),
  websiteUrl: optionalHttpUrlSchema.optional(),
  industry: z.string().trim().min(2).optional(),
  location: z.string().trim().min(2).optional(),
  description: z.string().trim().optional(),
  publicContactEmail: optionalEmailSchema.optional(),
  publicPhone: optionalStringSchema.optional(),
  contactPageUrl: optionalHttpUrlSchema.optional(),
  publicSocialUrl: optionalHttpUrlSchema.optional(),
  sourceType: z.nativeEnum(SourceType).optional(),
  sourceName: z.string().trim().min(2).optional(),
  sourceUrl: httpUrlSchema.optional(),
  researchDate: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), { message: 'Invalid research date' })
    .optional(),
  status: z.nativeEnum(LeadStatus).optional(),
  serviceCategoryIds: z.array(z.string().uuid()).optional(),
  confirmDuplicate: z.boolean().optional().default(false),
});

const verifyLeadSchema = z.object({
  verificationStatus: z.enum([
    VerificationStatus.VERIFIED,
    VerificationStatus.NEEDS_CORRECTION,
    VerificationStatus.PENDING_REVIEW,
  ]),
  comment: z.string().trim().optional(),
});

const noteSchema = z.object({
  suitabilityReason: z.string().trim().min(5, 'Suitability reason is required'),
  verificationNeeded: z.string().trim().min(3, 'Verification needed details are required'),
});

const checkDuplicatesSchema = z.object({
  businessName: z.string().trim().min(1),
  websiteUrl: z.string().trim().optional().nullable(),
  excludeId: z.string().uuid().optional(),
});

const csvImportSchema = z.object({
  csvText: z.string().min(1, 'CSV content is required'),
  skipDuplicates: z.boolean().optional().default(true),
});

const leadInclude = {
  createdBy: { select: { id: true, name: true, email: true, role: true } },
  verifiedBy: { select: { id: true, name: true, email: true, role: true } },
  serviceNeeds: {
    include: {
      serviceCategory: { select: { id: true, name: true } },
    },
  },
  _count: {
    select: { researchNotes: true },
  },
} satisfies Prisma.LeadInclude;

router.use(authenticate);

router.post('/leads/check-duplicates', async (req, res, next) => {
  try {
    const parsed = checkDuplicatesSchema.parse(req.body);
    const matches = await findDuplicateLeads(parsed);
    res.json({
      hasDuplicates: matches.length > 0,
      matches,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/leads/import', async (req, res, next) => {
  try {
    const { csvText, skipDuplicates } = csvImportSchema.parse(req.body);
    const rawRows = mapCsvRowsToObjects(csvText);

    if (rawRows.length === 0) {
      throw new AppError(400, 'CSV file has no data rows.', 'EMPTY_CSV');
    }

    const categories = await prisma.serviceCategory.findMany();
    const categoryByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));

    const created: Array<{ rowNumber: number; id: string; businessName: string }> = [];
    const duplicates: Array<{
      rowNumber: number;
      businessName: string;
      matches: Array<{ id: string; businessName: string; isArchived: boolean; matchReason: string }>;
    }> = [];
    const errors: Array<{ rowNumber: number; businessName?: string; message: string }> = [];

    for (let i = 0; i < rawRows.length; i++) {
      const rowNumber = i + 2; // 1-based including header row
      const raw = rawRows[i];
      const parsed = csvRowSchema.safeParse(raw);

      if (!parsed.success) {
        errors.push({
          rowNumber,
          businessName: raw.businessName || undefined,
          message: parsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`).join('; '),
        });
        continue;
      }

      const row = parsed.data;
      const dupMatches = await findDuplicateLeads({
        businessName: row.businessName,
        websiteUrl: row.websiteUrl,
      });

      if (dupMatches.length > 0 && skipDuplicates) {
        duplicates.push({
          rowNumber,
          businessName: row.businessName,
          matches: dupMatches.map((m) => ({
            id: m.id,
            businessName: m.businessName,
            isArchived: m.isArchived,
            matchReason: m.matchReason,
          })),
        });
        continue;
      }

      const requestedCategoryIds = row.serviceCategories
        .split(/[;|,]/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
        .map((name) => categoryByName.get(name))
        .filter((id): id is string => Boolean(id));

      const uniqueCategoryIds = Array.from(new Set(requestedCategoryIds));

      const lead = await prisma.lead.create({
        data: {
          businessName: row.businessName,
          normalizedName: normalizeBusinessName(row.businessName),
          websiteUrl: row.websiteUrl,
          normalizedDomain: normalizeDomain(row.websiteUrl),
          industry: row.industry,
          location: row.location,
          description: row.description,
          publicContactEmail: row.publicContactEmail,
          publicPhone: row.publicPhone,
          contactPageUrl: row.contactPageUrl,
          publicSocialUrl: row.publicSocialUrl,
          sourceType: SourceType.CSV_IMPORT,
          sourceName: row.sourceName,
          sourceUrl: row.sourceUrl,
          researchDate: new Date(row.researchDate),
          // Integrity rule: CSV imports always start UNVERIFIED
          verificationStatus: VerificationStatus.UNVERIFIED,
          status: LeadStatus.NEW,
          isSampleData: false,
          createdById: req.user!.id,
          ...(uniqueCategoryIds.length > 0
            ? {
                serviceNeeds: {
                  create: uniqueCategoryIds.map((catId) => ({ serviceCategoryId: catId })),
                },
              }
            : {}),
        },
      });

      await prisma.leadActivityLog.create({
        data: {
          leadId: lead.id,
          actorId: req.user!.id,
          action: ActivityAction.IMPORTED,
          details: {
            summary: `Imported via CSV from ${row.sourceName}`,
            duplicateOverride: dupMatches.length > 0,
          },
        },
      });

      created.push({ rowNumber, id: lead.id, businessName: lead.businessName });
    }

    res.status(201).json({
      summary: {
        totalRows: rawRows.length,
        createdCount: created.length,
        skippedDuplicatesCount: duplicates.length,
        errorCount: errors.length,
      },
      created,
      duplicates,
      errors,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/leads', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const industry = typeof req.query.industry === 'string' ? req.query.industry.trim() : '';
    const location = typeof req.query.location === 'string' ? req.query.location.trim() : '';
    const serviceCategoryId =
      typeof req.query.serviceCategoryId === 'string' ? req.query.serviceCategoryId.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const verificationStatus =
      typeof req.query.verificationStatus === 'string' ? req.query.verificationStatus.trim() : '';
    const archived = typeof req.query.archived === 'string' ? req.query.archived.trim() : 'active';
    const pendingReview = req.query.pendingReview === 'true';
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate.trim() : '';
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate.trim() : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const where: Prisma.LeadWhereInput = {};

    if (archived === 'active') where.isArchived = false;
    else if (archived === 'archived') where.isArchived = true;

    if (q) {
      where.OR = [
        { businessName: { contains: q, mode: 'insensitive' } },
        { websiteUrl: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { sourceName: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (industry) where.industry = { equals: industry, mode: 'insensitive' };
    if (location) where.location = { contains: location, mode: 'insensitive' };

    if (status && Object.values(LeadStatus).includes(status as LeadStatus)) {
      where.status = status as LeadStatus;
    }

    if (pendingReview) {
      where.verificationStatus = {
        in: [VerificationStatus.UNVERIFIED, VerificationStatus.PENDING_REVIEW, VerificationStatus.NEEDS_CORRECTION],
      };
    } else if (
      verificationStatus &&
      Object.values(VerificationStatus).includes(verificationStatus as VerificationStatus)
    ) {
      where.verificationStatus = verificationStatus as VerificationStatus;
    }

    if (serviceCategoryId) {
      where.serviceNeeds = { some: { serviceCategoryId } };
    }

    if (fromDate || toDate) {
      where.researchDate = {};
      if (fromDate && !Number.isNaN(Date.parse(fromDate))) {
        where.researchDate.gte = new Date(fromDate);
      }
      if (toDate && !Number.isNaN(Date.parse(toDate))) {
        const end = new Date(toDate);
        end.setUTCHours(23, 59, 59, 999);
        where.researchDate.lte = end;
      }
    }

    const [total, items, distinctIndustries, distinctLocations] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({
        where,
        include: leadInclude,
        orderBy: [{ updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.lead.findMany({
        distinct: ['industry'],
        select: { industry: true },
        orderBy: { industry: 'asc' },
      }),
      prisma.lead.findMany({
        distinct: ['location'],
        select: { location: true },
        orderBy: { location: 'asc' },
      }),
    ]);

    res.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      facets: {
        industries: distinctIndustries.map((i) => i.industry),
        locations: distinctLocations.map((l) => l.location),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/leads/:id', async (req, res, next) => {
  try {
    const lead = await prisma.lead.findUnique({
      where: { id: String(req.params.id) },
      include: {
        ...leadInclude,
        researchNotes: {
          orderBy: { createdAt: 'desc' },
          include: {
            author: { select: { id: true, name: true, email: true, role: true } },
          },
        },
        activityLogs: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            actor: { select: { id: true, name: true, email: true, role: true } },
          },
        },
      },
    });

    if (!lead) {
      throw new AppError(404, 'Lead not found.', 'NOT_FOUND');
    }
    res.json({ lead });
  } catch (err) {
    next(err);
  }
});

router.post('/leads', async (req, res, next) => {
  try {
    const data = createLeadSchema.parse(req.body);

    if (req.user!.role === Role.RESEARCHER && !RESEARCHER_ALLOWED_STATUSES.includes(data.status)) {
      throw new AppError(
        403,
        'Researchers can only create leads in NEW or RESEARCHING status.',
        'FORBIDDEN_STATUS'
      );
    }

    const matches = await findDuplicateLeads({
      businessName: data.businessName,
      websiteUrl: data.websiteUrl,
    });

    if (matches.length > 0 && !data.confirmDuplicate) {
      res.status(409).json({
        error: 'Potential duplicate lead detected. Review matches or confirm to proceed.',
        code: 'DUPLICATE_DETECTED',
        matches,
      });
      return;
    }

    const lead = await prisma.lead.create({
      data: {
        businessName: data.businessName,
        normalizedName: normalizeBusinessName(data.businessName),
        websiteUrl: data.websiteUrl,
        normalizedDomain: normalizeDomain(data.websiteUrl),
        industry: data.industry,
        location: data.location,
        description: data.description,
        publicContactEmail: data.publicContactEmail,
        publicPhone: data.publicPhone,
        contactPageUrl: data.contactPageUrl,
        publicSocialUrl: data.publicSocialUrl,
        sourceType: data.sourceType,
        sourceName: data.sourceName,
        sourceUrl: data.sourceUrl,
        researchDate: new Date(data.researchDate),
        // Verification integrity: new leads always start UNVERIFIED or PENDING_REVIEW
        verificationStatus: data.verificationStatus,
        status: data.status,
        isSampleData: false,
        createdById: req.user!.id,
        ...(data.serviceCategoryIds.length > 0
          ? {
              serviceNeeds: {
                create: Array.from(new Set(data.serviceCategoryIds)).map((id) => ({
                  serviceCategoryId: id,
                })),
              },
            }
          : {}),
        ...(data.suitabilityReason && data.verificationNeeded
          ? {
              researchNotes: {
                create: {
                  authorId: req.user!.id,
                  suitabilityReason: data.suitabilityReason,
                  verificationNeeded: data.verificationNeeded,
                },
              },
            }
          : {}),
      },
      include: leadInclude,
    });

    await prisma.leadActivityLog.create({
      data: {
        leadId: lead.id,
        actorId: req.user!.id,
        action: ActivityAction.CREATED,
        details: {
          summary: `Created lead from ${data.sourceName}`,
          duplicateConfirmed: matches.length > 0 && data.confirmDuplicate,
        },
      },
    });

    res.status(201).json({ lead });
  } catch (err) {
    next(err);
  }
});

router.patch('/leads/:id', async (req, res, next) => {
  try {
    const existing = await prisma.lead.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      throw new AppError(404, 'Lead not found.', 'NOT_FOUND');
    }

    const data = updateLeadSchema.parse(req.body);

    if (req.user!.role === Role.RESEARCHER) {
      if (existing.createdById !== req.user!.id || existing.verificationStatus === VerificationStatus.VERIFIED) {
        throw new AppError(
          403,
          'Researchers can only edit their own unverified leads.',
          'FORBIDDEN_EDIT'
        );
      }
      if (data.status && !RESEARCHER_ALLOWED_STATUSES.includes(data.status)) {
        throw new AppError(
          403,
          'Researchers can only set status to NEW or RESEARCHING.',
          'FORBIDDEN_STATUS'
        );
      }
    }

    const nextName = data.businessName ?? existing.businessName;
    const nextWebsite = data.websiteUrl !== undefined ? data.websiteUrl : existing.websiteUrl;

    if (data.businessName !== undefined || data.websiteUrl !== undefined) {
      const matches = await findDuplicateLeads({
        businessName: nextName,
        websiteUrl: nextWebsite,
        excludeId: existing.id,
      });
      if (matches.length > 0 && !data.confirmDuplicate) {
        res.status(409).json({
          error: 'Update matches another existing lead. Confirm to proceed.',
          code: 'DUPLICATE_DETECTED',
          matches,
        });
        return;
      }
    }

    const updateData: Prisma.LeadUpdateInput = {
      ...(data.businessName !== undefined
        ? {
            businessName: data.businessName,
            normalizedName: normalizeBusinessName(data.businessName),
          }
        : {}),
      ...(data.websiteUrl !== undefined
        ? {
            websiteUrl: data.websiteUrl,
            normalizedDomain: normalizeDomain(data.websiteUrl),
          }
        : {}),
      ...(data.industry !== undefined ? { industry: data.industry } : {}),
      ...(data.location !== undefined ? { location: data.location } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.publicContactEmail !== undefined
        ? { publicContactEmail: data.publicContactEmail }
        : {}),
      ...(data.publicPhone !== undefined ? { publicPhone: data.publicPhone } : {}),
      ...(data.contactPageUrl !== undefined ? { contactPageUrl: data.contactPageUrl } : {}),
      ...(data.publicSocialUrl !== undefined ? { publicSocialUrl: data.publicSocialUrl } : {}),
      ...(data.sourceType !== undefined ? { sourceType: data.sourceType } : {}),
      ...(data.sourceName !== undefined ? { sourceName: data.sourceName } : {}),
      ...(data.sourceUrl !== undefined ? { sourceUrl: data.sourceUrl } : {}),
      ...(data.researchDate !== undefined ? { researchDate: new Date(data.researchDate) } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    };

    const updated = await prisma.$transaction(async (tx) => {
      if (data.serviceCategoryIds !== undefined) {
        await tx.leadServiceNeed.deleteMany({ where: { leadId: existing.id } });
        if (data.serviceCategoryIds.length > 0) {
          await tx.leadServiceNeed.createMany({
            data: Array.from(new Set(data.serviceCategoryIds)).map((catId) => ({
              leadId: existing.id,
              serviceCategoryId: catId,
            })),
          });
        }
      }

      return tx.lead.update({
        where: { id: existing.id },
        data: updateData,
        include: leadInclude,
      });
    });

    const statusChanged = data.status !== undefined && data.status !== existing.status;
    if (statusChanged) {
      await prisma.leadActivityLog.create({
        data: {
          leadId: existing.id,
          actorId: req.user!.id,
          action: ActivityAction.STATUS_CHANGED,
          details: { from: existing.status, to: data.status },
        },
      });
    } else {
      await prisma.leadActivityLog.create({
        data: {
          leadId: existing.id,
          actorId: req.user!.id,
          action: ActivityAction.UPDATED,
          details: { summary: 'Updated lead profile details' },
        },
      });
    }

    res.json({ lead: updated });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/leads/:id/verify',
  requireRole(Role.REVIEWER, Role.ADMIN),
  async (req, res, next) => {
    try {
      const existing = await prisma.lead.findUnique({ where: { id: String(req.params.id) } });
      if (!existing) {
        throw new AppError(404, 'Lead not found.', 'NOT_FOUND');
      }

      const { verificationStatus, comment } = verifyLeadSchema.parse(req.body);

      const isVerified = verificationStatus === VerificationStatus.VERIFIED;
      const updated = await prisma.lead.update({
        where: { id: existing.id },
        data: {
          verificationStatus,
          verifiedById: isVerified ? req.user!.id : null,
          verifiedAt: isVerified ? new Date() : null,
          ...(isVerified && existing.status === LeadStatus.NEW
            ? { status: LeadStatus.REVIEWED }
            : {}),
        },
        include: leadInclude,
      });

      await prisma.leadActivityLog.create({
        data: {
          leadId: existing.id,
          actorId: req.user!.id,
          action:
            verificationStatus === VerificationStatus.VERIFIED
              ? ActivityAction.VERIFIED
              : ActivityAction.FLAGGED_CORRECTION,
          details: {
            verificationStatus,
            ...(comment ? { comment } : {}),
          },
        },
      });

      res.json({ lead: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/leads/:id/archive', async (req, res, next) => {
  try {
    const existing = await prisma.lead.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      throw new AppError(404, 'Lead not found.', 'NOT_FOUND');
    }

    if (req.user!.role === Role.RESEARCHER && existing.createdById !== req.user!.id) {
      throw new AppError(
        403,
        'Researchers cannot archive or restore leads created by other users.',
        'FORBIDDEN_ARCHIVE'
      );
    }

    const nextArchived =
      typeof req.body?.isArchived === 'boolean' ? req.body.isArchived : !existing.isArchived;

    const updated = await prisma.lead.update({
      where: { id: existing.id },
      data: {
        isArchived: nextArchived,
        archivedAt: nextArchived ? new Date() : null,
      },
      include: leadInclude,
    });

    await prisma.leadActivityLog.create({
      data: {
        leadId: existing.id,
        actorId: req.user!.id,
        action: nextArchived ? ActivityAction.ARCHIVED : ActivityAction.RESTORED,
        details: {
          summary: nextArchived ? 'Lead archived' : 'Lead restored to active pipeline',
        },
      },
    });

    res.json({ lead: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/leads/:id/notes', async (req, res, next) => {
  try {
    const existing = await prisma.lead.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      throw new AppError(404, 'Lead not found.', 'NOT_FOUND');
    }

    const { suitabilityReason, verificationNeeded } = noteSchema.parse(req.body);

    const note = await prisma.researchNote.create({
      data: {
        leadId: existing.id,
        authorId: req.user!.id,
        suitabilityReason,
        verificationNeeded,
      },
      include: {
        author: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await prisma.leadActivityLog.create({
      data: {
        leadId: existing.id,
        actorId: req.user!.id,
        action: ActivityAction.NOTE_ADDED,
        details: { summary: 'Added structured research note' },
      },
    });

    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

export default router;
