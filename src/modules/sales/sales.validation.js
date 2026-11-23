const { z } = require('zod');

const generateInvoiceSchema = z.object({
  body: z.object({
    customerPhone: z.string().min(8, 'Phone number must be at least 8 digits'),
    customerName: z.string().optional(),
    doctorName: z.string().optional(),
    paymentMethod: z.enum(['Cash', 'UPI', 'Card']).default('Cash'),
    discountPercent: z.number().min(0).max(100).default(0),
    items: z.array(
      z.object({
        batchId: z.string().uuid('Valid Batch UUID required'),
        quantity: z.number().int().positive('Quantity must be at least 1')
      })
    ).min(1, 'Invoice must contain at least 1 medicine item')
  })
});

module.exports = { generateInvoiceSchema };