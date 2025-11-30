const axios = require('axios');

class DiscoveryClient {
  constructor() {
    this.discoveryServiceUrl = process.env.DISCOVERY_SERVICE_URL || 'http://localhost:8701'; // SỬA: Port 8701
    this.serviceCache = new Map();
    this.healthCheckInterval = null;
    this.cacheTTL = 30000;
    this.isDiscoveryServiceAvailable = false;
  }

  async initialize() {
    try {
      console.log('🔄 Initializing Service Discovery Client...');
      
      // Check if discovery service is available
      await this.checkDiscoveryService();
      
      if (this.isDiscoveryServiceAvailable) {
        // Register API Gateway with discovery service
        await this.registerGateway();
        
        // Initial service discovery
        await this.refreshServiceCache();
        
        // Start periodic health checks
        this.startHealthChecks();
        
        console.log('✅ Service Discovery Client initialized with remote service');
      } else {
        // Use mock services for development
        this.initializeMockServices();
        console.log('✅ Service Discovery Client initialized with mock services');
      }
    } catch (error) {
      console.error('❌ Service Discovery initialization failed:', error.message);
      // Fallback to mock services
      this.initializeMockServices();
      console.log('✅ Service Discovery Client initialized with mock services (fallback)');
    }
  }

  async checkDiscoveryService() {
    try {
      const response = await axios.get(`${this.discoveryServiceUrl}/health`, { 
        timeout: 5000 
      });
      this.isDiscoveryServiceAvailable = true;
      console.log('✅ Discovery service is available at:', this.discoveryServiceUrl);
    } catch (error) {
      this.isDiscoveryServiceAvailable = false;
      console.log('🔶 Discovery service not available, using mock services');
    }
  }

  initializeMockServices() {
    // SỬA: Mock services với đúng ports từ log
    const mockServices = {
      'user-service': [
        { 
          serviceName: 'user-service',
          host: 'localhost', 
          port: 3002,  // SỬA: Port 3002
          status: 'UP', 
          lastHealthCheck: new Date(),
          metadata: { version: '1.0.0' }
        }
      ],
      'catalog-service': [
        { 
          serviceName: 'catalog-service',
          host: 'localhost', 
          port: 3003,  // SỬA: Port 3003
          status: 'UP', 
          lastHealthCheck: new Date(),
          metadata: { version: '1.0.0' }
        }
      ],
      'order-service': [
        { 
          serviceName: 'order-service',
          host: 'localhost', 
          port: 3004,  // SỬA: Port 3004
          status: 'UP', 
          lastHealthCheck: new Date(),
          metadata: { version: '1.0.0' }
        }
      ],
      'payment-service': [
        { 
          serviceName: 'payment-service',
          host: 'localhost', 
          port: 3005,  // SỬA: Port 3005
          status: 'UP', 
          lastHealthCheck: new Date(),
          metadata: { version: '1.0.0' }
        }
      ],
      'notification-service': [
        { 
          serviceName: 'notification-service',
          host: 'localhost', 
          port: 3006,  // SỬA: Port 3006
          status: 'UP', 
          lastHealthCheck: new Date(),
          metadata: { version: '1.0.0' }
        }
      ]
    };

    Object.keys(mockServices).forEach(serviceName => {
      this.serviceCache.set(serviceName, {
        instances: mockServices[serviceName],
        lastUpdated: Date.now()
      });
    });

    console.log('📋 Mock services initialized with ports:', 
      Object.keys(mockServices).map(name => `${name}:${mockServices[name][0].port}`).join(', ')
    );
  }

  async registerGateway() {
    if (!this.isDiscoveryServiceAvailable) return;

    const gatewayInfo = {
      serviceName: 'api-gateway',
      serviceType: 'GATEWAY',
      host: process.env.HOST || 'localhost',
      port: parseInt(process.env.PORT) || 4000,
      healthCheckUrl: `http://${process.env.HOST || 'localhost'}:${process.env.PORT || 4000}/health`,
      metadata: {
        version: '1.0.0',
        environment: process.env.NODE_ENV || 'development'
      }
    };

    try {
      await axios.post(`${this.discoveryServiceUrl}/api/registry/register`, gatewayInfo, { 
        timeout: 5000 
      });
      console.log('✅ API Gateway registered with discovery service');
    } catch (error) {
      console.error('❌ Failed to register gateway:', error.message);
    }
  }

  async refreshServiceCache() {
    if (!this.isDiscoveryServiceAvailable) {
      // For mock services, just update the timestamp
      const now = Date.now();
      this.serviceCache.forEach((value, key) => {
        this.serviceCache.set(key, {
          ...value,
          lastUpdated: now
        });
      });
      return;
    }

    try {
      const response = await axios.get(`${this.discoveryServiceUrl}/api/discovery/services`, { 
        timeout: 5000 
      });
      const services = response.data;
      
      this.serviceCache.clear();
      services.forEach(service => {
        this.serviceCache.set(service.serviceName, {
          instances: service.instances,
          lastUpdated: Date.now()
        });
      });
      
      console.log(`🔄 Service cache refreshed with ${services.length} services`);
    } catch (error) {
      console.error('❌ Failed to refresh service cache:', error.message);
    }
  }

  async getServiceInstances(serviceName) {
    const cached = this.serviceCache.get(serviceName);
    
    if (!cached) {
      console.log(`🔍 No cached instances for ${serviceName}, refreshing...`);
      if (this.isDiscoveryServiceAvailable) {
        await this.refreshServiceCache();
      }
      const refreshed = this.serviceCache.get(serviceName);
      return refreshed ? refreshed.instances.filter(instance => instance.status === 'UP') : [];
    }
    
    // Return cached instances if still valid
    if ((Date.now() - cached.lastUpdated) < this.cacheTTL) {
      return cached.instances.filter(instance => instance.status === 'UP');
    }
    
    // Refresh cache and try again
    await this.refreshServiceCache();
    const refreshed = this.serviceCache.get(serviceName);
    
    return refreshed ? refreshed.instances.filter(instance => instance.status === 'UP') : [];
  }

  async getHealthyInstance(serviceName) {
    const instances = await this.getServiceInstances(serviceName);
    
    if (instances.length === 0) {
      throw new Error(`No healthy instances available for ${serviceName}`);
    }
    
    // Simple round-robin selection
    const instance = instances[Math.floor(Math.random() * instances.length)];
    console.log(`🎯 Selected instance for ${serviceName}: ${instance.host}:${instance.port}`);
    return instance;
  }

  startHealthChecks() {
    // Refresh cache every 30 seconds
    this.healthCheckInterval = setInterval(() => {
      this.refreshServiceCache().catch(error => {
        console.error('Health check interval error:', error.message);
      });
    }, 30000);
  }

  stopHealthChecks() {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  // Get all available services
  getAllServices() {
    const services = {};
    
    this.serviceCache.forEach((value, key) => {
      services[key] = {
        instances: value.instances,
        healthyInstances: value.instances.filter(inst => inst.status === 'UP').length,
        totalInstances: value.instances.length,
        lastUpdated: new Date(value.lastUpdated).toISOString()
      };
    });
    
    return services;
  }

  // Manual service discovery
  async discoverService(serviceName) {
    if (!this.isDiscoveryServiceAvailable) {
      const cached = this.serviceCache.get(serviceName);
      return cached ? { instances: cached.instances } : null;
    }

    try {
      const response = await axios.get(
        `${this.discoveryServiceUrl}/api/discovery/services/${serviceName}`,
        { timeout: 5000 }
      );
      return response.data;
    } catch (error) {
      console.error(`❌ Service discovery failed for ${serviceName}:`, error.message);
      return null;
    }
  }

  // Get discovery status
  getStatus() {
    return {
      discoveryServiceAvailable: this.isDiscoveryServiceAvailable,
      discoveryServiceUrl: this.discoveryServiceUrl,
      cachedServices: Array.from(this.serviceCache.keys()),
      cacheSize: this.serviceCache.size,
      services: this.getAllServices()
    };
  }
}

module.exports = new DiscoveryClient();