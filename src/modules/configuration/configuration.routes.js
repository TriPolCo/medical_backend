const express = require('express');
const router = express.Router();
const configController = require('./configuration.controller');
const validate = require('../../middlewares/validate.middleware');
const { createBrandSchema, updateBrandSchema } = require('./configuration.validation');

router.get('/brands', configController.getBrands);
router.post('/brands', validate(createBrandSchema), configController.createBrand);
router.put('/brands/:id', validate(updateBrandSchema), configController.updateBrand);
router.delete('/brands/:id', configController.deleteBrand);

module.exports = router;