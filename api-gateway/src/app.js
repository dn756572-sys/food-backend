// api-gateway/src/app.js
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const { createProxyMiddleware } = require('http-proxy-middleware');

class ApiGateway {
  constructor() {
    this.app = express();
    this.port = process.env.PORT || 4000;
    
    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  initializeMiddlewares() {
    // Security middleware
    this.app.use(helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" }
    }));
    
    // CORS configuration
    this.app.use(cors({
      origin: [
        'http://localhost:3000',
        'http://localhost:4000', 
        'http://localhost:5173',
        'http://localhost:5174'
      ],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
    }));
    
    // Body parsing middleware
    this.app.use(express.json({ 
      limit: '10mb'
    }));
    
    this.app.use(express.urlencoded({ 
      extended: true, 
      limit: '10mb' 
    }));
    
    // Compression
    this.app.use(compression());
    
    // Logging
    this.app.use(morgan('combined'));
    
    // Request logging
    this.app.use((req, res, next) => {
      const start = Date.now();
      console.log(`➡️ ${req.method} ${req.originalUrl}`);
      
      res.on('finish', () => {
        const duration = Date.now() - start;
        const statusIcon = res.statusCode >= 400 ? '❌' : res.statusCode >= 300 ? '⚠️' : '✅';
        console.log(`${statusIcon} ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
      });
      
      next();
    });

    // Preflight handling
    this.app.options('*', cors());
  }

  initializeRoutes() {
    console.log('🛣️ Initializing API Gateway routes...');
    
    // Health check endpoint - LUÔN HOẠT ĐỘNG
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        service: 'api-gateway',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        port: this.port
      });
    });

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        message: 'Food Ordering API Gateway',
        service: 'api-gateway', 
        version: '1.0.0',
        status: 'running',
        timestamp: new Date().toISOString(),
        endpoints: {
          health: '/health',
          auth: '/api/auth/*',
          users: '/api/users/*',
          catalog: '/api/catalog/*',
          orders: '/api/orders/*',
          payments: '/api/payments/*',
          notifications: '/api/notifications/*'
        }
      });
    });

    // Test connectivity to services
    this.app.get('/test-services', async (req, res) => {
      const services = {
        'api-gateway': `http://localhost:${this.port}/health`,
        'user-service': 'http://localhost:3002/health',
        'service-discovery': 'http://localhost:8701/health'
      };

      const results = {};

      for (const [serviceName, url] of Object.entries(services)) {
        try {
          const fetch = require('node-fetch');
          const response = await fetch(url, { timeout: 3000 });
          if (response.ok) {
            const data = await response.json();
            results[serviceName] = {
              status: 'healthy',
              data: data
            };
          } else {
            results[serviceName] = {
              status: 'unhealthy',
              error: `HTTP ${response.status}`
            };
          }
        } catch (error) {
          results[serviceName] = {
            status: 'unhealthy',
            error: error.message
          };
        }
      }

      res.json({
        success: true,
        gateway: `Running on port ${this.port}`,
        services: results,
        timestamp: new Date().toISOString()
      });
    });

    // 🔥 QUAN TRỌNG: Setup proxy routes với fallback trực tiếp
    this.setupProxyRoutes();

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: {
          code: 'ROUTE_NOT_FOUND',
          message: `Route ${req.method} ${req.originalUrl} not found`,
          gateway: `API Gateway (port ${this.port})`,
          availableEndpoints: [
            'GET /health',
            'GET /',
            'GET /test-services',
            'POST /api/auth/login',
            'POST /api/auth/register',
            'GET /api/users/profile'
          ]
        }
      });
    });
  }

  setupProxyRoutes() {
    console.log('🔀 Setting up service proxy routes...');
    
    try {
      // 🔥 PROXY CHO USER SERVICE - Sửa lỗi connection
      this.app.use('/api/auth', createProxyMiddleware({
        target: 'http://localhost:3002',
        changeOrigin: true,
        pathRewrite: {
          '^/api/auth': '/api/auth'
        },
        logLevel: 'debug',
        onProxyReq: (proxyReq, req, res) => {
          console.log(`🔀 Proxying ${req.method} ${req.originalUrl} -> User Service`);
        },
        onError: (err, req, res) => {
          console.error('❌ User Service proxy error:', err.message);
          // Fallback response khi proxy fails
          this.handleAuthFallback(req, res);
        }
      }));

      // User routes proxy
      this.app.use('/api/users', createProxyMiddleware({
        target: 'http://localhost:3002',
        changeOrigin: true,
        pathRewrite: {
          '^/api/users': '/api/users'
        },
        onError: (err, req, res) => {
          console.error('❌ User Service proxy error:', err.message);
          res.status(503).json({
            success: false,
            error: {
              code: 'SERVICE_UNAVAILABLE',
              message: 'User service is currently unavailable'
            }
          });
        }
      }));

      console.log('✅ Proxy routes setup completed');
    } catch (error) {
      console.error('❌ Failed to setup proxy routes:', error.message);
      this.setupDirectRoutes();
    }
  }

  // 🔥 FALLBACK: Routes trực tiếp khi proxy không hoạt động
  setupDirectRoutes() {
    console.log('🔄 Setting up direct routes (fallback mode)...');
    
    // Direct auth routes - không qua proxy
    this.app.post('/api/auth/login', async (req, res) => {
      console.log('🔐 Direct: Login attempt for:', req.body?.email);
      
      try {
        // Gọi trực tiếp đến user service
        const fetch = require('node-fetch');
        const response = await fetch('http://localhost:3002/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(req.body),
          timeout: 10000
        });

        if (response.ok) {
          const data = await response.json();
          res.json(data);
        } else {
          throw new Error(`User service returned ${response.status}`);
        }
      } catch (error) {
        console.error('❌ Direct route failed:', error.message);
        this.handleAuthFallback(req, res);
      }
    });

    this.app.post('/api/auth/register', async (req, res) => {
      console.log('👤 Direct: Register attempt for:', req.body?.email);
      
      try {
        const fetch = require('node-fetch');
        const response = await fetch('http://localhost:3002/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(req.body),
          timeout: 10000
        });

        if (response.ok) {
          const data = await response.json();
          res.json(data);
        } else {
          throw new Error(`User service returned ${response.status}`);
        }
      } catch (error) {
        console.error('❌ Direct register failed:', error.message);
        res.status(503).json({
          success: false,
          error: {
            code: 'SERVICE_UNAVAILABLE', 
            message: 'User service is currently unavailable'
          }
        });
      }
    });

    console.log('✅ Direct routes setup completed');
  }

  // 🔥 FALLBACK HANDLER: Trả về mock response khi mọi thứ fails
  handleAuthFallback(req, res) {
    const { email, password } = req.body || {};
    
    console.log('🔄 Using fallback auth handler for:', email);
    
    // Mock authentication cho development
    const mockUsers = {
      'admin@foodapp.com': { 
        password: 'admin123', 
        user: {
          userId: '11111111-1111-1111-1111-111111111111',
          email: 'admin@foodapp.com',
          firstName: 'Admin',
          lastName: 'System',
          phoneNumber: '0901234567',
          roles: ['Admin'],
          isEmailVerified: true
        }
      },
      'customer1@gmail.com': { 
        password: 'customer123', 
        user: {
          userId: '22222222-2222-2222-2222-222222222222',
          email: 'customer1@gmail.com',
          firstName: 'John',
          lastName: 'Doe',
          phoneNumber: '0912345678',
          roles: ['Customer'],
          isEmailVerified: true
        }
      }
    };

    const user = mockUsers[email];
    
    if (!user || password !== user.password) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_ERROR',
          message: 'Invalid email or password'
        }
      });
    }

    // Mock JWT token
    const mockToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
                     'eyJ1c2VySWQiOiIxMTExMTExMS0xMTExLTExMTEtMTExMS0xMTExMTExMTExMTEiLCJlbWFpbCI6ImFkbWluQGZvb2RhcHAuY29tIiwiZmlyc3ROYW1lIjoiQWRtaW4iLCJsYXN0TmFtZSI6IlN5c3RlbSIsInJvbGVzIjpbIkFkbWluIl0sImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxNzMwMDAwMDAwLCJpc3MiOiJ1c2VyLXNlcnZpY2UiLCJhdWQiOiJmb29kLW9yZGVyaW5nLWFwcCJ9.' +
                     'mock-signature-for-development';

    console.log('✅ Fallback login successful for:', email);
    
    res.json({
      success: true,
      data: {
        user: user.user,
        token: mockToken
      },
      message: 'Login successful (fallback mode)'
    });
  }

  initializeErrorHandling() {
    this.app.use((error, req, res, next) => {
      console.error('🚨 Global error handler:', {
        message: error.message,
        url: req.url,
        method: req.method
      });
      
      const statusCode = error.status || 500;
      
      res.status(statusCode).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error',
          ...(process.env.NODE_ENV === 'development' && { details: error.message })
        }
      });
    });
  }

  start() {
    this.server = this.app.listen(this.port, '0.0.0.0', () => {
      console.log('\n🚀 API Gateway Started Successfully!');
      console.log('=========================================');
      console.log(`📍 Port: ${this.port}`);
      console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🏥 Health: http://localhost:${this.port}/health`);
      console.log(`🔧 Test: http://localhost:${this.port}/test-services`);
      console.log('');
      console.log('🎯 Available Routes:');
      console.log('   POST /api/auth/login     -> User Service Login');
      console.log('   POST /api/auth/register  -> User Service Register');
      console.log('   GET  /api/users/profile  -> User Profile');
      console.log('');
      console.log('🧪 Test Credentials:');
      console.log('   Admin: admin@foodapp.com / admin123');
      console.log('   Customer: customer1@gmail.com / customer123');
      console.log('=========================================\n');
    });

    this.server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${this.port} is already in use`);
        console.log('💡 Try: kill -9 $(lsof -ti:4000) or change PORT environment variable');
        process.exit(1);
      } else {
        console.error('❌ Server error:', error);
        process.exit(1);
      }
    });

    process.on('SIGTERM', this.gracefulShutdown.bind(this));
    process.on('SIGINT', this.gracefulShutdown.bind(this));
  }

  async gracefulShutdown() {
    console.log('🛑 Shutting down API Gateway...');
    
    if (this.server) {
      this.server.close(() => {
        console.log('✅ API Gateway closed successfully');
        process.exit(0);
      });

      setTimeout(() => {
        console.error('❌ Forcing shutdown after timeout');
        process.exit(1);
      }, 10000);
    } else {
      process.exit(0);
    }
  }
}

if (require.main === module) {
  const gateway = new ApiGateway();
  gateway.start();
}

module.exports = ApiGateway;