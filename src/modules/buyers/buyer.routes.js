const express = require('express');
const router = express.Router();
const buyerController = require('./buyer.controller');
const validate = require('../../middlewares/validate.middleware');
const {
  createBuyerSchema,
  updateBuyerSchema,
  toggleStatusSchema,
} = require('./buyer.validation');

// 1. Create a buyer
router.post('/', validate(createBuyerSchema), buyerController.create);

// 2. Get all buyers (Supports: ?search=Sahu & ?status=active)
router.get('/', buyerController.getAll);

// 3. Get single buyer with sales history
router.get('/:id', buyerController.getById);

// 4. Update buyer details & commission rate
router.put('/:id', validate(updateBuyerSchema), buyerController.update);

// 5. Activate or Deactivate buyer
router.patch('/:id/status', validate(toggleStatusSchema), buyerController.toggleStatus);

// 6. Delete buyer
router.delete('/:id', buyerController.delete);

module.exports = router;