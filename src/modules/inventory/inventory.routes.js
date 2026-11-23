const express = require('express');
const router = express.Router();
const inventoryController = require('./inventory.controller');
const validate = require('../../middlewares/validate.middleware');
const { 
  createMedicineSchema, 
  updateMedicineSchema, 
  restockBatchSchema 
} = require('./inventory.validation');

// Medicines CRUD
router.get('/medicines', inventoryController.getMedicines);
router.post('/medicines', validate(createMedicineSchema), inventoryController.createMedicine);
router.put('/medicines/:id', validate(updateMedicineSchema), inventoryController.updateMedicine);
router.delete('/medicines/:id', inventoryController.deleteMedicine);

// Batches, Low Stock & PDF Export
router.post('/restock', validate(restockBatchSchema), inventoryController.restockBatch);
router.get('/low-stock', inventoryController.getLowStock);
router.get('/export-pdf', inventoryController.exportPdf);

module.exports = router;