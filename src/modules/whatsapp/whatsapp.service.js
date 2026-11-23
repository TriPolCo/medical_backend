// src/modules/whatsapp/whatsapp.service.js
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode');

let sock = null;
let isConnected = false;
let currentQrDataUrl = null;

// Initialize Baileys direct WebSocket connection
async function connectToWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState('./.baileys_auth');

  sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' }), // Suppress internal debug logs
    printQRInTerminal: false,
    browser: ['MediCyan Medical Store', 'Chrome', '1.0.0']
  });

  // Save auth state automatically on change
  sock.ev.on('creds.update', saveCreds);

  // Monitor connection state
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    // QR Code emitted
    if (qr) {
      currentQrDataUrl = await qrcode.toDataURL(qr);
      isConnected = false;
      console.log('📱 WhatsApp QR Code ready! Open in browser: http://localhost:5001/api/whatsapp/qr');
    }

    // Connected successfully
    if (connection === 'open') {
      isConnected = true;
      currentQrDataUrl = null;
      console.log('=======================================================');
      console.log('✅ Baileys WhatsApp Engine is CONNECTED & READY to send bills!');
      console.log('=======================================================');
    }

    // Disconnected / Reconnect handler
    if (connection === 'close') {
      isConnected = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      if (shouldReconnect) {
        console.log('⚠️ WhatsApp connection dropped, auto-reconnecting...');
        setTimeout(connectToWhatsApp, 3000);
      } else {
        console.log('❌ Logged out from WhatsApp. Please delete .baileys_auth and re-scan.');
      }
    }
  });
}

// Start connection
connectToWhatsApp();

/**
 * Send bill image to patient WhatsApp (Works for ANY unsaved number)
 */
async function sendInvoiceImage(phone, imageBase64, details = {}) {
  if (!isConnected || !sock) {
    throw new Error('WhatsApp service is not linked yet. Please scan the QR code at /api/whatsapp/qr');
  }

  // 1. Sanitize phone number (Add Indian 91 if 10-digit)
  let cleanPhone = String(phone).replace(/\D/g, '');
  if (cleanPhone.length === 10) {
    cleanPhone = `91${cleanPhone}`;
  }

  // Baileys standard JID: [countryCode][phone]@s.whatsapp.net
  const jid = `${cleanPhone}@s.whatsapp.net`;

  // 2. Convert base64 to Buffer
  const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
  const imageBuffer = Buffer.from(base64Data, 'base64');

  // 3. Official Store Bill Caption
  const caption = 
`🏥 *MAA SARBA MANGALA MEDICAL STORE*
_Chemists & Druggists_
📍 AT/PO-BHIMAPUR, JARADA, GANJAM, ODISHA, PIN-761004

🧾 *Invoice No:* ${details.invoiceId || 'N/A'}
👤 *Patient:* ${details.customerName || 'Customer'}
📅 *Date:* ${details.date || new Date().toLocaleDateString('en-IN')}
💳 *Payment Mode:* ${details.paymentMethod || 'UPI / Cash'}
💰 *Net Payable:* ₹${parseFloat(details.grandTotal || 0).toFixed(2)}

_Thank you for visiting! Wish you a speedy recovery._
📞 Contact: +91 78940 48878`;

  // 4. Send directly via WhatsApp protocol
  const result = await sock.sendMessage(jid, {
    image: imageBuffer,
    caption: caption,
    mimetype: 'image/png'
  });

  return result;
}

module.exports = {
  isReady: () => isConnected,
  getQrCode: () => currentQrDataUrl,
  sendInvoiceImage
};