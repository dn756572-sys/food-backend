const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const redis = require('redis');

class RateLimiter {
  constructor() {
    this.redisClient = null;
    this.isRedisConnected = false;
    this.fallbackStore = new Map(); // In-memory fallback store
    
    this.initializeRedis();
    this.initializeLimiters();
  }

  async initializeRedis() {
    try {
      this.redisClient = redis.createClient({
        url: process.env.REDIS_URL || 'redis://localhost:6379',
        socket: {
          connectTimeout: 5000,
          reconnectStrategy: (retries) => {
            if (retries > 3) {
              console.log('❌ Redis connection failed, using in-memory store');
              return false;
            }
            return Math.min(retries * 100, 3000);
          }
        }
      });

      this.redisClient.on('error', (err) => {
        console.error('Redis connection error:', err.message);
        this.isRedisConnected = false;
      });

      this.redisClient.on('connect', () => {
        console.log('✅ Redis connected successfully');
        this.isRedisConnected = true;
      });

      this.redisClient.on('ready', () => {
        console.log('✅ Redis ready for commands');
        this.isRedisConnected = true;
      });

      await this.redisClient.connect();
    } catch (error) {
      console.error('❌ Failed to connect to Redis, using in-memory store:', error.message);
      this.isRedisConnected = false;
    }
  }

  getStore() {
    if (this.isRedisConnected && this.redisClient) {
      return new RedisStore({
        sendCommand: (...args) => this.redisClient.sendCommand(args),
      });
    } else {
      // Fallback to in-memory store
      console.log('🔄 Using in-memory rate limiting store');
      return {
        increment: (key, callback) => {
          const now = Date.now();
          const windowMs = 15 * 60 * 1000;
          
          if (!this.fallbackStore.has(key)) {
            this.fallbackStore.set(key, []);
          }
          
          const requests = this.fallbackStore.get(key);
          const windowStart = now - windowMs;
          
          // Filter out old requests
          const recentRequests = requests.filter(time => time > windowStart);
          recentRequests.push(now);
          
          this.fallbackStore.set(key, recentRequests);
          
          callback(null, {
            totalHits: recentRequests.length,
            resetTime: new Date(now + windowMs)
          });
        },
        decrement: (key) => {
          if (this.fallbackStore.has(key)) {
            const requests = this.fallbackStore.get(key);
            if (requests.length > 0) {
              requests.pop();
              this.fallbackStore.set(key, requests);
            }
          }
        },
        resetKey: (key) => {
          this.fallbackStore.delete(key);
        }
      };
    }
  }

  initializeLimiters() {
    // Global rate limiter
    this.globalLimiter = rateLimit({
      store: this.getStore(),
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: (req) => {
        // Higher limits for development when Redis is down
        return this.isRedisConnected ? 1000 : 5000;
      },
      message: {
        error: 'Too many requests from this IP, please try again later',
        code: 'RATE_LIMIT_EXCEEDED'
      },
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => {
        // Skip rate limiting for health checks
        return req.path === '/health';
      }
    });

    // Strict rate limiter for authentication endpoints
    this.authLimiter = rateLimit({
      store: this.getStore(),
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 5, // Limit each IP to 5 login attempts per windowMs
      message: {
        error: 'Too many login attempts, please try again later',
        code: 'AUTH_RATE_LIMIT_EXCEEDED'
      },
      skipSuccessfulRequests: true
    });

    // Payment endpoint rate limiter
    this.paymentLimiter = rateLimit({
      store: this.getStore(),
      windowMs: 60 * 1000, // 1 minute
      max: 10, // Limit each IP to 10 payment requests per minute
      message: {
        error: 'Too many payment requests, please try again later',
        code: 'PAYMENT_RATE_LIMIT_EXCEEDED'
      }
    });

    // Development rate limiter (more lenient when Redis is down)
    this.devLimiter = rateLimit({
      store: this.getStore(),
      windowMs: 15 * 60 * 1000,
      max: 10000, // Very high limit for development
      message: {
        error: 'Too many requests in development mode',
        code: 'DEV_RATE_LIMIT_EXCEEDED'
      },
      skip: () => this.isRedisConnected // Only use when Redis is down
    });
  }

  // API key based rate limiting
  apiKeyLimiter = (maxRequests = 1000) => {
    return rateLimit({
      store: this.getStore(),
      windowMs: 60 * 60 * 1000, // 1 hour
      max: this.isRedisConnected ? maxRequests : maxRequests * 5,
      keyGenerator: (req) => {
        return req.headers['x-api-key'] || req.ip;
      },
      message: {
        error: 'API rate limit exceeded',
        code: 'API_RATE_LIMIT_EXCEEDED'
      }
    });
  };

  // Dynamic rate limiting based on user tier
  getUserTierLimiter(userTier) {
    const limits = {
      free: this.isRedisConnected ? 100 : 500,
      premium: this.isRedisConnected ? 1000 : 5000,
      enterprise: this.isRedisConnected ? 10000 : 50000
    };
    
    return rateLimit({
      store: this.getStore(),
      windowMs: 60 * 60 * 1000, // 1 hour
      max: limits[userTier] || limits.free,
      keyGenerator: (req) => req.user?.userId || req.ip,
      message: {
        error: `Rate limit exceeded for your tier (${userTier})`,
        code: 'TIER_RATE_LIMIT_EXCEEDED'
      }
    });
  }

  // Get current rate limiting status
  getStatus() {
    return {
      redisConnected: this.isRedisConnected,
      storeType: this.isRedisConnected ? 'redis' : 'memory',
      memoryStoreSize: this.fallbackStore.size
    };
  }
}

module.exports = new RateLimiter();