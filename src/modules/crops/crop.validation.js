const { z } = require('zod');

const createCropSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Crop name must be at least 2 characters'),
    emoji: z.string().optional().default('🌱'),
    standardBagKg: z.coerce.number().positive('Bag weight must be greater than 0').optional().default(25.0),
    initialGrowingCost: z.coerce.number().min(0, 'Growing cost must be 0 or more').optional().default(0),
    batchName: z.string().optional(),
  }),
});

const updateCropSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    emoji: z.string().optional(),
    standardBagKg: z.coerce.number().positive().optional(),
  }),
});

const createBatchSchema = z.object({
  body: z.object({
    batchName: z.string().min(2, 'Batch name required'),
    growingCost: z.coerce.number().min(0).optional().default(0),
    plantingDate: z.string().optional(),
    notes: z.string().optional(),
  }),
});

const updateBatchSchema = z.object({
  body: z.object({
    growingCost: z.coerce.number().min(0).optional(),
    isActive: z.boolean().optional(),
    notes: z.string().optional(),
  }),
});

module.exports = {
  createCropSchema,
  updateCropSchema,
  createBatchSchema,
  updateBatchSchema,
};