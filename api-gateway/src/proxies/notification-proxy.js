const routeService = require('../services/route-service');
const authMiddleware = require('../middleware/auth-middleware');
const errorHandler = require('../middleware/error-handler');

class NotificationProxy {
  constructor() {
    this.serviceName = 'notifications';
  }

  setupRoutes() {
    const { Router } = require('express');
    const router = Router();
    
    // All notification routes require authentication
    router.use(authMiddleware.authenticate);
    
    // Notification preferences
    router.get('/preferences', errorHandler.asyncHandler(this.proxyToNotificationService('GET', '/preferences')));
    router.put('/preferences', errorHandler.asyncHandler(this.proxyToNotificationService('PUT', '/preferences')));
    
    // Notification history
    router.get('/', errorHandler.asyncHandler(this.proxyToNotificationService('GET', '/notifications')));
    router.get('/:notificationId', errorHandler.asyncHandler(this.proxyToNotificationService('GET', '/notifications/:notificationId')));
    router.put('/:notificationId/read', errorHandler.asyncHandler(this.proxyToNotificationService('PUT', '/notifications/:notificationId/read')));
    router.delete('/:notificationId', errorHandler.asyncHandler(this.proxyToNotificationService('DELETE', '/notifications/:notificationId')));
    
    // Admin routes for notification management
    router.post('/admin/broadcast', authMiddleware.authorize(['Admin']), errorHandler.asyncHandler(this.proxyToNotificationService('POST', '/admin/broadcast')));
    router.get('/admin/templates', authMiddleware.authorize(['Admin']), errorHandler.asyncHandler(this.proxyToNotificationService('GET', '/admin/templates')));
    router.post('/admin/templates', authMiddleware.authorize(['Admin']), errorHandler.asyncHandler(this.proxyToNotificationService('POST', '/admin/templates')));
    
    return router;
  }

  proxyToNotificationService(method, path) {
    return async (req, res, next) => {
      try {
        // Add user context for notification service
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
}

module.exports = new NotificationProxy();