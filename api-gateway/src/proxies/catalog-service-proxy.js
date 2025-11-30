const routeService = require('../services/route-service');
const authMiddleware = require('../middleware/auth-middleware');
const errorHandler = require('../middleware/error-handler');

class CatalogServiceProxy {
  constructor() {
    this.serviceName = 'catalog';
  }

  setupRoutes() {
    const { Router } = require('express');
    const router = Router();
    
    // Public routes
    router.get('/products', errorHandler.asyncHandler(this.proxyToCatalogService('GET', '/products')));
    router.get('/products/:productId', errorHandler.asyncHandler(this.proxyToCatalogService('GET', '/products/:productId')));
    router.get('/categories', errorHandler.asyncHandler(this.proxyToCatalogService('GET', '/categories')));
    router.get('/categories/:categoryId/products', errorHandler.asyncHandler(this.proxyToCatalogService('GET', '/categories/:categoryId/products')));
    router.get('/search', errorHandler.asyncHandler(this.proxyToCatalogService('GET', '/search')));
    
    // Protected routes (require authentication)
    router.use(authMiddleware.authenticate);
    
    // Product reviews
    router.get('/products/:productId/reviews', errorHandler.asyncHandler(this.proxyToCatalogService('GET', '/products/:productId/reviews')));
    router.post('/products/:productId/reviews', errorHandler.asyncHandler(this.proxyToCatalogService('POST', '/products/:productId/reviews')));
    
    // Admin routes
    router.post('/products', authMiddleware.authorize(['Admin', 'Manager']), errorHandler.asyncHandler(this.proxyToCatalogService('POST', '/products')));
    router.put('/products/:productId', authMiddleware.authorize(['Admin', 'Manager']), errorHandler.asyncHandler(this.proxyToCatalogService('PUT', '/products/:productId')));
    router.delete('/products/:productId', authMiddleware.authorize(['Admin']), errorHandler.asyncHandler(this.proxyToCatalogService('DELETE', '/products/:productId')));
    
    // Category management
    router.post('/categories', authMiddleware.authorize(['Admin', 'Manager']), errorHandler.asyncHandler(this.proxyToCatalogService('POST', '/categories')));
    router.put('/categories/:categoryId', authMiddleware.authorize(['Admin', 'Manager']), errorHandler.asyncHandler(this.proxyToCatalogService('PUT', '/categories/:categoryId')));
    router.delete('/categories/:categoryId', authMiddleware.authorize(['Admin']), errorHandler.asyncHandler(this.proxyToCatalogService('DELETE', '/categories/:categoryId')));
    
    return router;
  }

  proxyToCatalogService(method, path) {
    return async (req, res, next) => {
      try {
        const proxy = await routeService.getServiceProxy(this.serviceName, path);
        proxy(req, res, next);
      } catch (error) {
        next(error);
      }
    };
  }
}

module.exports = new CatalogServiceProxy();