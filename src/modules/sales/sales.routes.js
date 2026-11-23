const express = require('express');
const router = express.Router();
const salesController = require('./sales.controller');
const validate = require('../../middlewares/validate.middleware');
const { generateInvoiceSchema } = require('./sales.validation');

router.post('/invoices', validate(generateInvoiceSchema), salesController.generateInvoice);
router.get('/invoices', salesController.getInvoices);
router.get('/profit-loss', salesController.getProfitLoss);

module.exports = router;