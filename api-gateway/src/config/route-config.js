module.exports = {
  // Service routing configuration
  services: {
    users: {
      path: '/api/v1/users',
      publicRoutes: [
        '/api/v1/auth/login',
        '/api/v1/auth/register',
        '/api/v1/auth/refresh-token',
        '/api/v1/auth/forgot-password',
        '/api/v1/auth/reset-password'
      ],
      requiredRoles: {
        '/api/v1/users': ['Admin'],
        '/api/v1/users/:userId': ['Admin']
      }
    },
    
    catalog: {
      path: '/api/v1/catalog',
      publicRoutes: [
        '/api/v1/catalog/products',
        '/api/v1/catalog/products/:productId',
        '/api/v1/catalog/categories',
        '/api/v1/catalog/categories/:categoryId/products',
        '/api/v1/catalog/search'
      ],
      requiredRoles: {
        '/api/v1/catalog/products': ['Admin', 'Manager'],
        '/api/v1/catalog/products/:productId': ['Admin', 'Manager'],
        '/api/v1/catalog/categories': ['Admin', 'Manager'],
        '/api/v1/catalog/categories/:categoryId': ['Admin', 'Manager']
      }
    },
    
    orders: {
      path: '/api/v1/orders',
      publicRoutes: [],
      requiredRoles: {
        '/api/v1/orders/admin/orders': ['Admin', 'Manager'],
        '/api/v1/orders/admin/orders/:orderId/status': ['Admin', 'Manager']
      }
    },
    
    payments: {
      path: '/api/v1/payments',
      publicRoutes: [
        '/api/v1/payments/webhooks/:provider'
      ],
      requiredRoles: {}
    },
    
    notifications: {
      path: '/api/v1/notifications',
      publicRoutes: [],
      requiredRoles: {
        '/api/v1/notifications/admin/broadcast': ['Admin'],
        '/api/v1/notifications/admin/templates': ['Admin']
      }
    }
  },

  // Route-specific configurations
  routes: {
    // Authentication routes
    '/api/v1/auth/login': {
      rateLimit: 'auth'
    },
    '/api/v1/auth/register': {
      rateLimit: 'auth'
    },
    
    // Payment routes
    '/api/v1/payments/process': {
      rateLimit: 'payment'
    },
    
    // Admin routes
    '/api/v1/users': {
      requiredRole: 'Admin'
    },
    '/api/v1/catalog/products': {
      requiredRole: ['Admin', 'Manager']
    }
  },

  // Global route settings
  global: {
    enableCORS: true,
    enableCompression: true,
    enableHelmet: true,
    enableRateLimiting: true,
    enableRequestLogging: true,
    enableErrorHandling: true
  }
};