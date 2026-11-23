const { z } = require('zod');

const createMedicineSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Medicine name is required'),
    brandId: z.string().uuid('Valid Brand UUID required'),
    category: z.string().min(2, 'Category is required'),
    form: z.string().min(2, 'Form (Tablet, Syrup, etc.) is required'),
    variant: z.string().optional(),
    description: z.string().optional(),
    minStockThreshold: z.union([
      z.number().int().positive(),
      z.string().regex(/^\d+$/).transform(Number)
    ]).optional()
  })
});

const updateMedicineSchema = z.object({
  params: z.object({
    id: z.string().uuid('Valid Medicine UUID required in URL'),
  }),
  body: z.object({
    name: z.string().min(2).optional(),
    brandId: z.string().uuid().optional(),
    category: z.string().min(2).optional(),
    form: z.string().min(2).optional(),
    variant: z.string().optional(),
    description: z.string().optional(),
    minStockThreshold: z.union([
      z.number().int().positive(),
      z.string().regex(/^\d+$/).transform(Number)
    ]).optional()
  })
});

const restockBatchSchema = z.object({
  body: z.object({
    medicineId: z.string().uuid('Valid Medicine UUID required'),
    batchNumber: z.string().min(1, 'Batch number is required (e.g. BATCH_01)'),
    purchasePrice: z.number().positive('Purchase price must be greater than 0'),
    sellingPrice: z.number().positive('Selling price must be greater than 0'),
    quantity: z.number().int().positive('Quantity must be greater than 0'),
    expiryDate: z.string().min(4, 'Expiry date required (e.g. 12/28)'),
    supplierName: z.string().optional()
  })
});

module.exports = {
  createMedicineSchema,
  updateMedicineSchema,
  restockBatchSchema
};