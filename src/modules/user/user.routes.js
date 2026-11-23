const express = require('express');
const router = express.Router();
const userController = require('./user.controller');
const validate = require('../../middlewares/validate.middleware');
const { customerPhoneParamSchema } = require('./user.validation');

router.get('/customer/:phone', validate(customerPhoneParamSchema), userController.getCustomerByPhone);
router.get('/customers', userController.getAllCustomers);

module.exports = router;