const { z } = require('zod');

const createBuyerSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Buyer name must be at least 2 characters'),
    phone: z.string().optional(),
    place: z.string().optional(),
    commissionRate: z.number().min(0).max(100).optional().default(10.0),
    isActive: z.boolean().optional().default(true),
  }),
});

const updateBuyerSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    phone: z.string().optional(),
    place: z.string().optional(),
    commissionRate: z.number().min(0).max(100).optional(),
    isActive: z.boolean().optional(),
  }),
});

const toggleStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean({ required_error: 'isActive (true/false) is required' }),
  }),
});

module.exports = {
  createBuyerSchema,
  updateBuyerSchema,
  toggleStatusSchema,
};