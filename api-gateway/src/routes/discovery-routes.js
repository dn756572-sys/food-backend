const { Router } = require('express');
const discoveryClient = require('../services/discovery-client');
const routeService = require('../services/route-service');
const authMiddleware = require('../middleware/auth-middleware');

const router = Router();

// Discovery routes require admin privileges
router.use(authMiddleware.authenticate);
router.use(authMiddleware.authorize(['Admin']));

// Get all registered services
router.get('/services', async (req, res) => {
  try {
    const services = discoveryClient.getAllServices();
    res.json({
      success: true,
      data: services,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get service health status
router.get('/health', async (req, res) => {
  try {
    const healthStatus = await routeService.checkAllServicesHealth();
    res.json({
      success: true,
      data: healthStatus,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Refresh service cache manually
router.post('/refresh', async (req, res) => {
  try {
    await discoveryClient.refreshServiceCache();
    res.json({
      success: true,
      message: 'Service cache refreshed successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get circuit breaker status
router.get('/circuit-breakers', (req, res) => {
  try {
    const { circuitBreakerFactory } = require('../services/circuit-breaker');
    const status = circuitBreakerFactory.getAll();
    res.json({
      success: true,
      data: status,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Reset circuit breaker for a service
router.post('/circuit-breakers/:serviceName/reset', (req, res) => {
  try {
    const { serviceName } = req.params;
    const { circuitBreakerFactory } = require('../services/circuit-breaker');
    
    circuitBreakerFactory.reset(serviceName);
    
    res.json({
      success: true,
      message: `Circuit breaker reset for ${serviceName}`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get load balancing statistics
router.get('/load-balancer', (req, res) => {
  try {
    const loadBalancer = require('../services/load-balancer');
    const stats = loadBalancer.getStats();
    
    res.json({
      success: true,
      data: stats,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;