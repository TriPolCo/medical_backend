const express = require('express');
const router = express.Router();
const whatsappController = require('./whatsapp.controller');

// GET /api/whatsapp/status
router.get('/status', whatsappController.getStatus);

// GET /api/whatsapp/qr
router.get('/qr', whatsappController.getQrPage);

// POST /api/whatsapp/send-bill
router.post('/send-bill', whatsappController.sendBill);

module.exports = router;