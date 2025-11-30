const express = require('express');
const router = express.Router();
const healthController = require('../controllers/health-controller');

// Middleware đặc biệt cho health check
router.use((req, res, next) => {
  // Log health check requests nhưng không làm nặng logs
  if (req.headers['x-health-check']) {
    console.log(`[Health Check] ${req.method} ${req.path} - ${new Date().toISOString()}`);
  }
  next();
});

router.get('/health', healthController.getHealth);
router.get('/health/:service', healthController.getServiceHealth);

// Health check endpoints cho từng service
router.get('/health/user', healthController.getServiceHealth.bind(null, { params: { service: 'user' } }));
router.get('/health/catalog', healthController.getServiceHealth.bind(null, { params: { service: 'catalog' } }));
router.get('/health/order', healthController.getServiceHealth.bind(null, { params: { service: 'order' } }));
router.get('/health/payment', healthController.getServiceHealth.bind(null, { params: { service: 'payment' } }));
router.get('/health/notification', healthController.getServiceHealth.bind(null, { params: { service: 'notification' } }));

module.exports = router;