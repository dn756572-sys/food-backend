const HealthChecker = require('../../../../shared/health/health-checker');
const config = require('../config/database-config');

class HealthController {
  constructor() {
    this.healthChecker = new HealthChecker('user-service', config);
    
    this.healthChecker.addCheck('user_count', async () => {
      try {
        // Giả sử có model User
        const userCount = 0; // await User.count(); 
        return {
          status: 'healthy',
          message: 'User data accessible',
          details: { userCount }
        };
      } catch (error) {
        return {
          status: 'unhealthy',
          message: 'Cannot access user data',
          error: error.message
        };
      }
    });
  }

  async getHealth(req, res) {
    try {
      const health = await this.healthChecker.performHealthCheck();
      const publicHealth = this.sanitizeHealthData(health);
      
      res.json(publicHealth);
    } catch (error) {
      res.status(503).json({
        service: 'user-service',
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: 'Health check failed'
      });
    }
  }

  sanitizeHealthData(health) {
    const sanitized = { ...health };
    // Xử lý sanitize dữ liệu
    return sanitized;
  }
}

module.exports = new HealthController();