import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters'),
  description: z.string().trim().optional().default(''),
});

router.get('/categories', authenticate, async (_req, res, next) => {
  try {
    const categories = await prisma.serviceCategory.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { leadServiceNeeds: true },
        },
      },
    });

    res.json({
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        leadCount: c._count.leadServiceNeeds,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/categories', authenticate, requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const data = categorySchema.parse(req.body);
    const category = await prisma.serviceCategory.create({ data });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

router.patch('/categories/:id', authenticate, requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const data = categorySchema.partial().parse(req.body);
    const category = await prisma.serviceCategory.update({
      where: { id: String(req.params.id) },
      data,
    });
    res.json({ category });
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', authenticate, requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    await prisma.serviceCategory.delete({ where: { id: String(req.params.id) } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
