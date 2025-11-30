const { createProxyMiddleware } = require('http-proxy-middleware');

class UserServiceProxy {
  constructor() {
    this.serviceName = 'user-service';
    this.target = 'http://localhost:3002'; // Direct target
  }

  setupAuthRoutes() {
    const { Router } = require('express');
    const router = Router();
    
    // SỬA: Sử dụng direct proxy middleware
    router.post('/login', this.createAuthProxy('/api/auth/login'));
    router.post('/register', this.createAuthProxy('/api/auth/register'));
    router.post('/refresh-token', this.createAuthProxy('/api/auth/refresh-token'));
    router.post('/forgot-password', this.createAuthProxy('/api/auth/forgot-password'));
    router.post('/reset-password', this.createAuthProxy('/api/auth/reset-password'));
    router.post('/logout', this.createAuthProxy('/api/auth/logout'));
    
    return router;
  }

  setupUserRoutes() {
    const { Router } = require('express');
    const router = Router();
    
    // SỬA: Tạm thời bỏ auth middleware để test
    // router.use(authMiddleware.authenticate);
    
    // User profile routes
    router.get('/profile', this.createUserProxy('/api/users/profile'));
    router.put('/profile', this.createUserProxy('/api/users/profile'));
    
    // User management routes (admin only)
    router.get('/', this.createUserProxy('/api/users'));
    router.get('/:userId', this.createUserProxy('/api/users/:userId'));
    router.put('/:userId', this.createUserProxy('/api/users/:userId'));
    router.delete('/:userId', this.createUserProxy('/api/users/:userId'));
    
    // Address routes
    router.get('/addresses', this.createUserProxy('/api/users/addresses'));
    router.post('/addresses', this.createUserProxy('/api/users/addresses'));
    router.put('/addresses/:addressId', this.createUserProxy('/api/users/addresses/:addressId'));
    router.delete('/addresses/:addressId', this.createUserProxy('/api/users/addresses/:addressId'));
    
    return router;
  }

  createAuthProxy(path) {
    return createProxyMiddleware({
      target: this.target,
      changeOrigin: true,
      pathRewrite: {
        '^/auth': path // SỬA: Rewrite từ /auth sang /api/auth/...
      },
      on: {
        proxyReq: (proxyReq, req, res) => {
          console.log(`🔀 Proxying ${req.method} ${req.originalUrl} -> ${this.target}${path}`);
          
          // Copy headers
          if (req.headers['content-type']) {
            proxyReq.setHeader('Content-Type', req.headers['content-type']);
          }
          if (req.headers.authorization) {
            proxyReq.setHeader('Authorization', req.headers.authorization);
          }
          
          // Log request body
          if (req.body && Object.keys(req.body).length > 0) {
            console.log('📦 Request body:', req.body);
          }
        },
        proxyRes: (proxyRes, req, res) => {
          console.log(`✅ ${this.serviceName} responded: ${proxyRes.statusCode}`);
        },
        error: (err, req, res) => {
          console.error(`❌ ${this.serviceName} proxy error:`, err.message);
          
          if (!res.headersSent) {
            res.status(503).json({
              success: false,
              error: {
                code: 'SERVICE_UNAVAILABLE',
                message: 'User service is temporarily unavailable'
              }
            });
          }
        }
      }
    });
  }

  createUserProxy(path) {
    return createProxyMiddleware({
      target: this.target,
      changeOrigin: true,
      pathRewrite: {
        '^/users': path // SỬA: Rewrite từ /users sang /api/users/...
      },
      on: {
        proxyReq: (proxyReq, req, res) => {
          console.log(`🔀 Proxying ${req.method} ${req.originalUrl} -> ${this.target}${path}`);
          
          // Copy headers
          if (req.headers['content-type']) {
            proxyReq.setHeader('Content-Type', req.headers['content-type']);
          }
          if (req.headers.authorization) {
            proxyReq.setHeader('Authorization', req.headers.authorization);
          }
          
          // Add user headers if available
          if (req.user) {
            proxyReq.setHeader('X-User-Id', req.user.userId);
            proxyReq.setHeader('X-User-Role', req.user.role);
          }
        },
        proxyRes: (proxyRes, req, res) => {
          console.log(`✅ ${this.serviceName} responded: ${proxyRes.statusCode}`);
        },
        error: (err, req, res) => {
          console.error(`❌ ${this.serviceName} proxy error:`, err.message);
          
          if (!res.headersSent) {
            res.status(503).json({
              success: false,
              error: {
                code: 'SERVICE_UNAVAILABLE',
                message: 'User service is temporarily unavailable'
              }
            });
          }
        }
      }
    });
  }

  // Health check endpoint
  healthCheck() {
    return createProxyMiddleware({
      target: this.target,
      changeOrigin: true,
      pathRewrite: {
        '^/health/user': '/health'
      }
    });
  }
}

module.exports = new UserServiceProxy();