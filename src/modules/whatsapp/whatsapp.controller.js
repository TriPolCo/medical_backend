const whatsappService = require('./whatsapp.service');

// 1. Check WhatsApp connection status
const getStatus = async (req, res) => {
  try {
    res.json({
      success: true,
      connected: whatsappService.isReady(),
      hasQr: !!whatsappService.getQrCode()
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Open QR code in browser to scan
const getQrPage = async (req, res) => {
  if (whatsappService.isReady()) {
    return res.send(`
      <div style="font-family:system-ui,sans-serif; text-align:center; padding:60px; background:#0b1120; color:#38bdf8; min-height:100vh;">
        <h2 style="font-size:26px;">✅ WhatsApp is Connected & Active!</h2>
        <p style="color:#94a3b8; font-size:16px;">Medical store bills will automatically be sent to customer WhatsApp numbers.</p>
      </div>
    `);
  }

  const qr = whatsappService.getQrCode();
  if (!qr) {
    return res.send(`
      <div style="font-family:system-ui,sans-serif; text-align:center; padding:60px; background:#0b1120; color:#f8fafc; min-height:100vh;">
        <h2>Generating QR Code...</h2>
        <p style="color:#94a3b8;">Please refresh in 5 seconds.</p>
        <script>setTimeout(() => location.reload(), 3000);</script>
      </div>
    `);
  }

  res.send(`
    <div style="font-family:system-ui,sans-serif; text-align:center; padding:40px; background:#0b1120; color:#f8fafc; min-height:100vh;">
      <h2 style="color:#38bdf8; margin-bottom:4px;">MAA SARBA MANGALA MEDICAL STORE</h2>
      <h3 style="color:#e2e8f0; font-weight:500;">Link WhatsApp for Automatic Bill Sending</h3>
      <p style="color:#94a3b8; max-width:450px; margin:15px auto;">
        Open WhatsApp on your shop phone → <b>Linked Devices</b> → <b>Link a Device</b> → Scan this QR code
      </p>
      <div style="background:#ffffff; display:inline-block; padding:16px; border-radius:12px; margin-top:15px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
        <img src="${qr}" alt="WhatsApp QR Code" style="width:280px; height:280px; display:block;" />
      </div>
      <p style="color:#64748b; margin-top:20px; font-size:13px;">Auto-refreshing until connected...</p>
      <script>setTimeout(() => location.reload(), 10000);</script>
    </div>
  `);
};

// 3. Send bill image directly
const sendBill = async (req, res) => {
  try {
    const { phone, imageBase64, invoiceId, customerName, date, grandTotal, paymentMethod } = req.body;

    if (!phone || !imageBase64) {
      return res.status(400).json({
        success: false,
        message: 'Patient phone number and bill image are required.'
      });
    }

    await whatsappService.sendInvoiceImage(phone, imageBase64, {
      invoiceId,
      customerName,
      date,
      grandTotal,
      paymentMethod
    });

    res.json({
      success: true,
      message: 'Bill image sent directly to patient WhatsApp!'
    });
  } catch (error) {
    console.error('WhatsApp Controller Error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to send WhatsApp message.'
    });
  }
};

module.exports = {
  getStatus,
  getQrPage,
  sendBill
};