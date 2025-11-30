const winston = require('winston');
const morgan = require('morgan');

class RequestLogger {
  constructor() {
    this.logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      defaultMeta: { service: 'api-gateway' },
      transports: [
        new winston.transports.File({ 
          filename: 'logs/error.log', 
          level: 'error',
          maxsize: 5242880, // 5MB
          maxFiles: 5
        }),
        new winston.transports.File({ 
          filename: 'logs/combined.log',
          maxsize: 5242880, // 5MB
          maxFiles: 5
        }),
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          )
        })
      ]
    });

    // Morgan token for correlation ID
    morgan.token('correlation-id', (req) => {
      return req.correlationId || 'unknown';
    });

    this.morganFormat = morgan(
      ':method :url :status :res[content-length] - :response-time ms - :correlation-id',
      {
        stream: {
          write: (message) => this.logger.info(message.trim())
        }
      }
    );
  }

  // Middleware to add correlation ID
  addCorrelationId = (req, res, next) => {
    req.correlationId = req.headers['x-correlation-id'] || 
                       req.headers['x-request-id'] || 
                       this.generateCorrelationId();
    
    res.setHeader('x-correlation-id', req.correlationId);
    next();
  };

  generateCorrelationId() {
    return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Log incoming request
  logRequest = (req, res, next) => {
    const start = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - start;
      
      this.logger.info('HTTP Request', {
        correlationId: req.correlationId,
        method: req.method,
        url: req.url,
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        userId: req.user?.userId || 'anonymous'
      });
    });
    
    next();
  };

  // Log outgoing response
  logResponse = (req, res, next) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      const correlationId = req.correlationId;
      const logger = req.app.get('logger') || console;
      
      logger.debug('HTTP Response', {
        correlationId,
        statusCode: res.statusCode,
        contentLength: res.get('Content-Length'),
        data: typeof data === 'string' ? data.substring(0, 200) : data
      });
      
      originalSend.call(this, data);
    };
    
    next();
  };

  // Error logging middleware
  logError = (error, req, res, next) => {
    this.logger.error('API Gateway Error', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      url: req.url,
      method: req.method,
      userId: req.user?.userId || 'anonymous'
    });
    
    next(error);
  };

  get stream() {
    return {
      write: (message) => this.logger.info(message.trim())
    };
  }
}

module.exports = new RequestLogger();