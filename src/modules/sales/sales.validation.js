const { z } = require('zod');

const createSingleSaleSchema = z.object({
  body: z.object({
    buyerId: z.string().uuid('Valid buyer ID required').optional().nullable(),
    cropId: z.string().uuid('Valid crop ID required'),
    date: z.string().optional(),
    bags: z.number().int().min(1, 'Number of packets/bags must be at least 1'),
    bagWeightKg: z.number().positive().optional(),
    looseKg: z.number().min(0).optional().default(0),
    extraWeightKg: z.number().min(0).optional().default(0),
    ratePerKg: z.number().positive().optional().nullable(),
    isOwner: z.boolean().optional().default(false),
  }),
});

const updateSaleSchema = z.object({
  body: z.object({
    buyerId: z.string().uuid().optional().nullable(),
    cropId: z.string().uuid().optional(),
    date: z.string().optional(),
    bags: z.number().int().min(1).optional(),
    bagWeightKg: z.number().positive().optional(),
    looseKg: z.number().min(0).optional(),
    extraWeightKg: z.number().min(0).optional(),
    ratePerKg: z.number().positive().optional().nullable(),
    isOwner: z.boolean().optional(),
  }),
});

const updatePriceSchema = z.object({
  body: z.object({
    ratePerKg: z.number().positive('Rate per kg must be greater than 0'),
  }),
});

module.exports = {
  createSingleSaleSchema,
  updateSaleSchema,
  updatePriceSchema,
};