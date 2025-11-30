const { createProxyMiddleware } = require('http-proxy-middleware');
const CircuitBreaker = require('./circuit-breaker');
const discoveryClient = require('./discovery-client');
const loadBalancer = require('./load-balancer');

class RouteService {
  constructor() {
    this.serviceProxies = new Map();
    this.circuitBreakers = new Map();
    this.initializeCircuitBreakers();
  }

  initializeCircuitBreakers() {
    const services = ['user-service', 'catalog-service', 'order-service', 'payment-service', 'notification-service']; // SỬA: Đúng tên services
    
    services.forEach(service => {
      this.circuitBreakers.set(service, new CircuitBreaker(service, {
        timeout: 5000,
        errorThresholdPercentage: 50,
        resetTimeout: 30000
      }));
    });
  }

  createServiceProxy(serviceName, targetUrl) {
    console.log(`🔧 Creating proxy for ${serviceName} -> ${targetUrl}`);
    
    return createProxyMiddleware({
      target: targetUrl,
      changeOrigin: true,
      pathRewrite: {
        // SỬA: Path rewrite cho đúng với gateway routes
        '^/api/auth': '/api/auth',
        '^/api/users': '/api/users', 
        '^/api/catalog': '/api/catalog',
        '^/api/orders': '/api/orders',
        '^/api/payments': '/api/payments',
        '^/api/notifications': '/api/notifications'
      },
      on: {
        proxyReq: (proxyReq, req, res) => {
          console.log(`➡️ Proxying ${req.method} ${req.originalUrl} to ${serviceName}`);
          
          // Add headers
          if (req.correlationId) {
            proxyReq.setHeader('X-Correlation-ID', req.correlationId);
          }
          
          if (req.user) {
            proxyReq.setHeader('X-User-Id', req.user.userId);
            proxyReq.setHeader('X-User-Role', req.user.role);
          }
        },
        proxyRes: (proxyRes, req, res) => {
          console.log(`✅ ${serviceName} responded with ${proxyRes.statusCode}`);
        },
        error: (err, req, res) => {
          console.error(`❌ Proxy error for ${serviceName}:`, err.message);
          
          const circuitBreaker = this.circuitBreakers.get(serviceName);
          if (circuitBreaker) {
            circuitBreaker.recordFailure();
          }
          
          if (!res.headersSent) {
            res.status(503).json({
              success: false,
              error: {
                code: 'SERVICE_UNAVAILABLE',
                message: `${serviceName} is temporarily unavailable`
              }
            });
          }
        }
      }
    });
  }

  async getServiceProxy(serviceName, path = '') {
    const circuitBreaker = this.circuitBreakers.get(serviceName);
    
    if (circuitBreaker && !circuitBreaker.canRequest()) {
      throw new Error(`Circuit breaker is OPEN for ${serviceName}`);
    }

    try {
      // Get available service instances
      const instances = await discoveryClient.getServiceInstances(serviceName);
      
      if (!instances || instances.length === 0) {
        // SỬA: Fallback to direct connection nếu không có instances
        console.log(`⚠️ No discovered instances for ${serviceName}, using direct connection`);
        return this.createDirectProxy(serviceName);
      }

      // Use load balancer to select instance
      const selectedInstance = loadBalancer.selectInstance(instances, serviceName);
      const targetUrl = `http://${selectedInstance.host}:${selectedInstance.port}${path}`;
      
      // Record success for circuit breaker
      if (circuitBreaker) {
        circuitBreaker.recordSuccess();
      }

      return this.createServiceProxy(serviceName, targetUrl);
    } catch (error) {
      // Record failure for circuit breaker
      if (circuitBreaker) {
        circuitBreaker.recordFailure();
      }
      
      // SỬA: Fallback to direct connection
      console.log(`🔄 Fallback to direct proxy for ${serviceName} due to:`, error.message);
      return this.createDirectProxy(serviceName);
    }
  }

  // SỬA: Thêm direct proxy fallback
  createDirectProxy(serviceName) {
    const servicePorts = {
      'user-service': 3002,
      'catalog-service': 3003,
      'order-service': 3004,
      'payment-service': 3005,
      'notification-service': 3006
    };

    const port = servicePorts[serviceName];
    if (!port) {
      throw new Error(`Unknown service: ${serviceName}`);
    }

    const targetUrl = `http://localhost:${port}`;
    console.log(`🔀 Using direct proxy for ${serviceName} -> ${targetUrl}`);
    
    return this.createServiceProxy(serviceName, targetUrl);
  }

  // Dynamic routing based on request
  async routeRequest(req) {
    const serviceName = this.extractServiceName(req.path);
    
    if (!serviceName) {
      throw new Error('Cannot determine target service from path');
    }

    return this.getServiceProxy(serviceName);
  }

  extractServiceName(path) {
    // SỬA: Extract service name từ path
    if (path.startsWith('/api/auth') || path.startsWith('/api/users')) {
      return 'user-service';
    } else if (path.startsWith('/api/catalog')) {
      return 'catalog-service';
    } else if (path.startsWith('/api/orders')) {
      return 'order-service';
    } else if (path.startsWith('/api/payments')) {
      return 'payment-service';
    } else if (path.startsWith('/api/notifications')) {
      return 'notification-service';
    }
    
    return null;
  }

  // Health check for all services
  async checkAllServicesHealth() {
    const services = ['user-service', 'catalog-service', 'order-service', 'payment-service', 'notification-service'];
    const healthStatus = {};
    
    for (const service of services) {
      try {
        const instances = await discoveryClient.getServiceInstances(service);
        const circuitBreaker = this.circuitBreakers.get(service);
        
        healthStatus[service] = {
          status: instances.length > 0 ? 'healthy' : 'unavailable',
          availableInstances: instances.length,
          circuitBreaker: circuitBreaker ? circuitBreaker.getStatus() : 'unknown',
          instances: instances.map(inst => ({
            host: inst.host,
            port: inst.port,
            status: inst.status
          }))
        };
      } catch (error) {
        healthStatus[service] = {
          status: 'error',
          error: error.message
        };
      }
    }
    
    return healthStatus;
  }
}

module.exports = new RouteService();