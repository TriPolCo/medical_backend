const { z } = require('zod');

const customerPhoneParamSchema = z.object({
  params: z.object({
    phone: z.string().min(8, 'Phone number must be at least 8 digits')
  })
});

module.exports = { customerPhoneParamSchema };