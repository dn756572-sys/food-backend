module.exports = {
  // Server configuration
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || 'localhost',
    environment: process.env.NODE_ENV || 'development'
  },

  // Security configuration
  security: {
    jwtSecret: process.env.JWT_SECRET || 'food-ordering-secret-key-change-in-production',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS) || 12
  },

  // Rate limiting configuration
  rateLimiting: {
    enabled: process.env.RATE_LIMITING_ENABLED !== 'false',
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: parseInt(process.env.MAX_REQUESTS_PER_WINDOW) || 1000,
    authWindowMs: 15 * 60 * 1000, // 15 minutes
    authMaxAttempts: parseInt(process.env.AUTH_MAX_ATTEMPTS) || 5,
    paymentWindowMs: 60 * 1000, // 1 minute
    paymentMaxAttempts: parseInt(process.env.PAYMENT_MAX_ATTEMPTS) || 10
  },

  // CORS configuration
  cors: {
    allowedOrigins: [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:5173',
      'http://localhost:5174',
      'https://food-ordering-app.com',
      'https://www.food-ordering-app.com'
    ],
    allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-API-Key',
      'X-Correlation-ID',
      'X-User-Id',
      'X-Health-Check' // THÊM HEADER NÀY
    ]
  },

  // Service discovery configuration
  discovery: {
    enabled: process.env.SERVICE_DISCOVERY_ENABLED !== 'false',
    serviceUrl: process.env.DISCOVERY_SERVICE_URL || 'http://localhost:8761',
    refreshInterval: parseInt(process.env.DISCOVERY_REFRESH_INTERVAL) || 30000, // 30 seconds
    timeout: parseInt(process.env.DISCOVERY_TIMEOUT) || 5000
  },

  // Circuit breaker configuration
  circuitBreaker: {
    enabled: process.env.CIRCUIT_BREAKER_ENABLED !== 'false',
    timeout: parseInt(process.env.CIRCUIT_BREAKER_TIMEOUT) || 10000,
    errorThreshold: parseInt(process.env.CIRCUIT_BREAKER_ERROR_THRESHOLD) || 5,
    resetTimeout: parseInt(process.env.CIRCUIT_BREAKER_RESET_TIMEOUT) || 30000
  },

  // Load balancing configuration
  loadBalancing: {
    strategy: process.env.LOAD_BALANCING_STRATEGY || 'round_robin', // round_robin, least_connections, random, weighted
    healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000
  },

  // Logging configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: {
      enabled: process.env.FILE_LOGGING_ENABLED !== 'false',
      maxSize: process.env.LOG_MAX_SIZE || '5m',
      maxFiles: process.env.LOG_MAX_FILES || '5'
    },
    console: {
      enabled: process.env.CONSOLE_LOGGING_ENABLED !== 'false'
    }
  },

  // Cache configuration
  cache: {
    redis: {
      enabled: process.env.REDIS_ENABLED !== 'false',
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      ttl: parseInt(process.env.REDIS_TTL) || 3600 // 1 hour
    }
  },

  // Proxy configuration
  proxy: {
    timeout: parseInt(process.env.PROXY_TIMEOUT) || 30000,
    changeOrigin: true,
    secure: process.env.NODE_ENV === 'production'
  },

  // API versioning
  api: {
    version: 'v1',
    prefix: '/api/v1'
  },

  // Services configuration
  services: {
    user: {
      name: 'user-service',
      basePath: '/api/v1/users',
      port: 3001
    },
    catalog: {
      name: 'catalog-service',
      basePath: '/api/v1/catalog',
      port: 3002
    },
    order: {
      name: 'order-service',
      basePath: '/api/v1/orders',
      port: 3003
    },
    payment: {
      name: 'payment-service',
      basePath: '/api/v1/payments',
      port: 3004
    },
    notification: {
      name: 'notification-service',
      basePath: '/api/v1/notifications',
      port: 3005
    }
  }
};