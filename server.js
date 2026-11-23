require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Global Middlewares
app.use(cors());
// Increased limit to 50mb so bill images (base64) are accepted smoothly
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Modular Routes Registration
app.use('/api/auth', require('./src/modules/auth/auth.routes'));
app.use('/api/configuration', require('./src/modules/configuration/configuration.routes'));
app.use('/api/inventory', require('./src/modules/inventory/inventory.routes'));
app.use('/api/sales', require('./src/modules/sales/sales.routes'));
app.use('/api/users', require('./src/modules/user/user.routes'));
app.use('/api/whatsapp', require('./src/modules/whatsapp/whatsapp.routes'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'online', service: 'MediCyan Clean Architecture API' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err.message);
  res.status(500).json({ success: false, message: 'Internal server error', error: err.message });
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🏥 MediCyan Modular Backend is LIVE on http://localhost:${PORT}`);
  console.log(`📲 WhatsApp Link / QR Portal: http://localhost:${PORT}/api/whatsapp/qr`);
  console.log(`=======================================================`);
});