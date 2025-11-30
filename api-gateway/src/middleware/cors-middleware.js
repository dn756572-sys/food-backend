const cors = require('cors');

const corsOptions = {
  origin: (origin, callback) => {
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://food-ordering-app.com',
      'https://www.food-ordering-app.com'
    ];
    
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'X-API-Key',
    'X-Correlation-ID',
    'X-User-Id',
    'X-Health-Check' // THÊM HEADER NÀY
  ],
  exposedHeaders: [
    'X-New-Access-Token',
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-Correlation-ID'
  ],
  maxAge: 86400 // 24 hours
};

// Preflight handler
const handlePreflight = (req, res) => {
  res.status(204).end();
};

// CORS middleware
const corsMiddleware = cors(corsOptions);

module.exports = corsMiddleware;