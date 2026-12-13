const express = require('express');
const router = express.Router();
const salesController = require('./sales.controller');
const validate = require('../../middlewares/validate.middleware');
const {
  createSingleSaleSchema,
  updateSaleSchema,
  updatePriceSchema,
} = require('./sales.validation');

router.post('/', validate(createSingleSaleSchema), salesController.create);
router.put('/:id', validate(updateSaleSchema), salesController.update);
router.patch('/:id/price', validate(updatePriceSchema), salesController.updatePrice);
router.get('/monthly-pdf', salesController.downloadMonthlyPdf);
router.get('/', salesController.getAll);
router.delete('/:id', salesController.delete);

module.exports = router;