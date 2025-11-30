const routeService = require('../services/route-service');
const authMiddleware = require('../middleware/auth-middleware');
const rateLimiter = require('../middleware/rate-limiter');
const errorHandler = require('../middleware/error-handler');

class PaymentServiceProxy {
  constructor() {
    this.serviceName = 'payments';
  }

  setupRoutes() {
    const { Router } = require('express');
    const router = Router();
    
    // All payment routes require authentication
    router.use(authMiddleware.authenticate);
    
    // Apply rate limiting to payment endpoints
    router.use(rateLimiter.paymentLimiter);
    
    // Payment routes
    router.post('/process', errorHandler.asyncHandler(this.proxyToPaymentService('POST', '/payments/process')));
    router.get('/methods', errorHandler.asyncHandler(this.proxyToPaymentService('GET', '/payments/methods')));
    router.post('/methods', errorHandler.asyncHandler(this.proxyToPaymentService('POST', '/payments/methods')));
    router.delete('/methods/:methodId', errorHandler.asyncHandler(this.proxyToPaymentService('DELETE', '/payments/methods/:methodId')));
    
    // Transaction history
    router.get('/transactions', errorHandler.asyncHandler(this.proxyToPaymentService('GET', '/payments/transactions')));
    router.get('/transactions/:transactionId', errorHandler.asyncHandler(this.proxyToPaymentService('GET', '/payments/transactions/:transactionId')));
    
    // Refunds
    router.post('/refunds', errorHandler.asyncHandler(this.proxyToPaymentService('POST', '/payments/refunds')));
    router.get('/refunds/:refundId', errorHandler.asyncHandler(this.proxyToPaymentService('GET', '/payments/refunds/:refundId')));
    
    // Webhook endpoints (public)
    router.post('/webhooks/:provider', this.handleWebhook.bind(this));
    
    return router;
  }

  proxyToPaymentService(method, path) {
    return async (req, res, next) => {
      try {
        // Add user context for payment service
        if (req.user) {
          req.headers['x-user-id'] = req.user.userId;
          req.headers['x-user-email'] = req.user.email;
        }
        
        const proxy = await routeService.getServiceProxy(this.serviceName, path);
        proxy(req, res, next);
      } catch (error) {
        next(error);
      }
    };
  }

  // Special handling for payment webhooks
  async handleWebhook(req, res, next) {
    try {
      const { provider } = req.params;
      
      // Validate webhook provider
      const validProviders = ['stripe', 'paypal', 'momo', 'vnpay'];
      if (!validProviders.includes(provider)) {
        return res.status(400).json({
          error: 'Invalid payment provider',
          code: 'INVALID_PROVIDER'
        });
      }
      
      // Add provider information to headers
      req.headers['x-payment-provider'] = provider;
      
      const proxy = await routeService.getServiceProxy(this.serviceName, `/webhooks/${provider}`);
      proxy(req, res, next);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PaymentServiceProxy();