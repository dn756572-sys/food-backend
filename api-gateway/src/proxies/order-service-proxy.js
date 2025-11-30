const routeService = require('../services/route-service');
const authMiddleware = require('../middleware/auth-middleware');
const errorHandler = require('../middleware/error-handler');

class OrderServiceProxy {
  constructor() {
    this.serviceName = 'orders';
  }

  setupRoutes() {
    const { Router } = require('express');
    const router = Router();
    
    // All order routes require authentication
    router.use(authMiddleware.authenticate);
    
    // Cart routes
    router.get('/cart', errorHandler.asyncHandler(this.proxyToOrderService('GET', '/cart')));
    router.post('/cart/items', errorHandler.asyncHandler(this.proxyToOrderService('POST', '/cart/items')));
    router.put('/cart/items/:itemId', errorHandler.asyncHandler(this.proxyToOrderService('PUT', '/cart/items/:itemId')));
    router.delete('/cart/items/:itemId', errorHandler.asyncHandler(this.proxyToOrderService('DELETE', '/cart/items/:itemId')));
    router.delete('/cart', errorHandler.asyncHandler(this.proxyToOrderService('DELETE', '/cart')));
    
    // Order routes
    router.get('/', errorHandler.asyncHandler(this.proxyToOrderService('GET', '/orders')));
    router.post('/', errorHandler.asyncHandler(this.proxyToOrderService('POST', '/orders')));
    router.get('/:orderId', errorHandler.asyncHandler(this.proxyToOrderService('GET', '/orders/:orderId')));
    router.put('/:orderId/cancel', errorHandler.asyncHandler(this.proxyToOrderService('PUT', '/orders/:orderId/cancel')));
    router.get('/:orderId/tracking', errorHandler.asyncHandler(this.proxyToOrderService('GET', '/orders/:orderId/tracking')));
    
    // Admin order management
    router.get('/admin/orders', authMiddleware.authorize(['Admin', 'Manager']), errorHandler.asyncHandler(this.proxyToOrderService('GET', '/admin/orders')));
    router.put('/admin/orders/:orderId/status', authMiddleware.authorize(['Admin', 'Manager']), errorHandler.asyncHandler(this.proxyToOrderService('PUT', '/admin/orders/:orderId/status')));
    
    return router;
  }

  proxyToOrderService(method, path) {
    return async (req, res, next) => {
      try {
        // Add user context for order service
        if (req.user) {
          req.headers['x-user-id'] = req.user.userId;
        }
        
        const proxy = await routeService.getServiceProxy(this.serviceName, path);
        proxy(req, res, next);
      } catch (error) {
        next(error);
      }
    };
  }
}

module.exports = new OrderServiceProxy();