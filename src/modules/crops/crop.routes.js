const express = require('express');
const router = express.Router();
const cropController = require('./crop.controller');
const validate = require('../../middlewares/validate.middleware');
const {
  createCropSchema,
  updateCropSchema,
  createBatchSchema,
  updateBatchSchema,
} = require('./crop.validation');

// 1. Crop CRUD
router.post('/', validate(createCropSchema), cropController.create);
router.get('/', cropController.getAll);
router.get('/:id', cropController.getById);
router.put('/:id', validate(updateCropSchema), cropController.update);
router.delete('/:id', cropController.delete);

// 2. Planting Batches (Cycles) for this Crop
router.post('/:id/batches', validate(createBatchSchema), cropController.addBatch);
router.put('/batches/:batchId', validate(updateBatchSchema), cropController.updateBatch);

module.exports = router;