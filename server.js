require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
// Default to port 5001 to prevent conflicts with macOS AirPlay
const PORT = process.env.PORT || 5001;

// Global Middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// =======================================================
// 🔍 DETAILED REQUEST & RESPONSE LOGGER MIDDLEWARE
// =======================================================
app.use((req, res, next) => {
  const start = Date.now();
  const method = req.method;
  const url = req.originalUrl || req.url;

  // Mask sensitive fields like password for security
  const sanitizedBody = req.body ? { ...req.body } : {};
  if (sanitizedBody.password) sanitizedBody.password = '********';

  console.log(`\n=======================================================`);
  console.log(`📨 [REQUEST] ${method} ${url}`);
  if (Object.keys(sanitizedBody).length > 0) {
    console.log(`   📦 Body:`, JSON.stringify(sanitizedBody, null, 2));
  }
  if (Object.keys(req.query).length > 0) {
    console.log(`   🔍 Query:`, JSON.stringify(req.query));
  }

  // Intercept the response to log status code & response body
  const originalSend = res.send;
  res.send = function (data) {
    const duration = Date.now() - start;
    const status = res.statusCode;
    const icon = status < 400 ? '✅' : status < 500 ? '⚠️' : '❌';

    console.log(`${icon} [RESPONSE] ${status} ${method} ${url} (took ${duration}ms)`);
    try {
      const parsed = JSON.parse(data);
      console.log(`   📤 Data:`, JSON.stringify(parsed, null, 2));
    } catch (e) {
      console.log(`   📤 Data:`, String(data).slice(0, 300));
    }
    console.log(`=======================================================\n`);

    return originalSend.apply(res, arguments);
  };

  next();
});

// Modular Routes Registration
app.use('/api/auth', require('./src/modules/auth/auth.routes'));
app.use('/api/buyers', require('./src/modules/buyers/buyer.routes'));
app.use('/api/crops', require('./src/modules/crops/crop.routes'));
app.use('/api/sales', require('./src/modules/sales/sales.routes'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'online', service: 'TrioHarvest Backend API', timestamp: new Date() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('💥 Unhandled Error:', err.message);
  res.status(err.status || 500).json({ success: false, message: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🌱 TrioHarvest Backend is LIVE on http://localhost:${PORT}`);
  console.log(`🌾 Mandi Buyers API: http://localhost:${PORT}/api/buyers`);
  console.log(`=======================================================`);
});