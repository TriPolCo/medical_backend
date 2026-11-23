const { z } = require('zod');

const createBrandSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Brand name is required'),
    description: z.string().optional()
  })
});

const updateBrandSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid brand UUID')
  }),
  body: z.object({
    name: z.string().min(2).optional(),
    description: z.string().optional()
  })
});

module.exports = { createBrandSchema, updateBrandSchema };