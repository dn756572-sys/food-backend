class LoadBalancer {
  constructor() {
    this.strategies = {
      ROUND_ROBIN: 'round_robin',
      LEAST_CONNECTIONS: 'least_connections',
      RANDOM: 'random',
      WEIGHTED: 'weighted'
    };
    
    this.defaultStrategy = this.strategies.ROUND_ROBIN;
    this.serviceCounters = new Map();
    this.serviceConnections = new Map();
  }

  selectInstance(instances, serviceName, strategy = this.defaultStrategy) {
    if (!instances || instances.length === 0) {
      throw new Error('No instances available');
    }

    // Filter healthy instances
    const healthyInstances = instances.filter(instance => 
      instance.status === 'UP' || instance.status === 'HEALTHY' || !instance.status
    );

    if (healthyInstances.length === 0) {
      // If no instances are marked as healthy, use all instances
      console.log(`⚠️ No instances marked as healthy for ${serviceName}, using all instances`);
      return this.roundRobin(instances, serviceName);
    }

    switch (strategy) {
      case this.strategies.ROUND_ROBIN:
        return this.roundRobin(healthyInstances, serviceName);
      
      case this.strategies.LEAST_CONNECTIONS:
        return this.leastConnections(healthyInstances, serviceName);
      
      case this.strategies.RANDOM:
        return this.random(healthyInstances);
      
      case this.strategies.WEIGHTED:
        return this.weighted(healthyInstances);
      
      default:
        return this.roundRobin(healthyInstances, serviceName);
    }
  }

  roundRobin(instances, serviceName) {
    if (!this.serviceCounters.has(serviceName)) {
      this.serviceCounters.set(serviceName, 0);
    }
    
    const counter = this.serviceCounters.get(serviceName);
    const instance = instances[counter % instances.length];
    
    this.serviceCounters.set(serviceName, counter + 1);
    
    console.log(`🔀 Load balancing [${serviceName}]: Round Robin selected ${this.getInstanceKey(instance)}`);
    return instance;
  }

  leastConnections(instances, serviceName) {
    if (!this.serviceConnections.has(serviceName)) {
      this.serviceConnections.set(serviceName, new Map());
    }
    
    const connections = this.serviceConnections.get(serviceName);
    
    // Initialize connection counts
    instances.forEach(instance => {
      const instanceKey = this.getInstanceKey(instance);
      if (!connections.has(instanceKey)) {
        connections.set(instanceKey, 0);
      }
    });
    
    // Find instance with least connections
    let selectedInstance = instances[0];
    let minConnections = connections.get(this.getInstanceKey(selectedInstance)) || 0;
    
    for (let i = 1; i < instances.length; i++) {
      const instance = instances[i];
      const instanceKey = this.getInstanceKey(instance);
      const instanceConnections = connections.get(instanceKey) || 0;
      
      if (instanceConnections < minConnections) {
        selectedInstance = instance;
        minConnections = instanceConnections;
      }
    }
    
    // Increment connection count
    const selectedInstanceKey = this.getInstanceKey(selectedInstance);
    connections.set(selectedInstanceKey, minConnections + 1);
    
    console.log(`🔀 Load balancing [${serviceName}]: Least Connections selected ${selectedInstanceKey} (connections: ${minConnections + 1})`);
    return selectedInstance;
  }

  random(instances) {
    const randomIndex = Math.floor(Math.random() * instances.length);
    const instance = instances[randomIndex];
    
    console.log(`🔀 Load balancing: Random selected ${this.getInstanceKey(instance)}`);
    return instance;
  }

  weighted(instances) {
    // Simple weighted selection based on instance capacity or weight
    const totalWeight = instances.reduce((sum, instance) => 
      sum + (instance.weight || 1), 0
    );
    
    let random = Math.random() * totalWeight;
    
    for (const instance of instances) {
      random -= (instance.weight || 1);
      if (random <= 0) {
        console.log(`🔀 Load balancing: Weighted selected ${this.getInstanceKey(instance)} (weight: ${instance.weight || 1})`);
        return instance;
      }
    }
    
    const fallbackInstance = instances[0];
    console.log(`🔀 Load balancing: Weighted selected fallback ${this.getInstanceKey(fallbackInstance)}`);
    return fallbackInstance;
  }

  getInstanceKey(instance) {
    return `${instance.host}:${instance.port}`;
  }

  // Release connection (for least connections strategy)
  releaseConnection(serviceName, instance) {
    const connections = this.serviceConnections.get(serviceName);
    if (connections) {
      const instanceKey = this.getInstanceKey(instance);
      const currentConnections = connections.get(instanceKey) || 0;
      if (currentConnections > 0) {
        connections.set(instanceKey, currentConnections - 1);
        console.log(`🔀 Load balancing [${serviceName}]: Released connection from ${instanceKey}`);
      }
    }
  }

  // Get load balancing statistics
  getStats() {
    const stats = {
      strategies: this.strategies,
      defaultStrategy: this.defaultStrategy
    };
    
    this.serviceCounters.forEach((counter, serviceName) => {
      if (!stats[serviceName]) {
        stats[serviceName] = {};
      }
      stats[serviceName].strategy = 'round_robin';
      stats[serviceName].requestCount = counter;
    });
    
    this.serviceConnections.forEach((connections, serviceName) => {
      if (!stats[serviceName]) {
        stats[serviceName] = {};
      }
      stats[serviceName].strategy = 'least_connections';
      stats[serviceName].activeConnections = {};
      
      connections.forEach((count, instanceKey) => {
        stats[serviceName].activeConnections[instanceKey] = count;
      });
    });
    
    return stats;
  }

  // Reset counters (for testing)
  reset() {
    this.serviceCounters.clear();
    this.serviceConnections.clear();
    console.log('🔄 Load balancer counters reset');
  }
}

module.exports = new LoadBalancer();