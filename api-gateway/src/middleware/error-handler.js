class ErrorHandler {
  // 404 Not Found handler
  notFound = (req, res, next) => {
    const error = new Error(`Not found - ${req.originalUrl}`);
    error.statusCode = 404;
    error.code = 'ROUTE_NOT_FOUND';
    next(error);
  };

  // Global error handler
  globalErrorHandler = (error, req, res, next) => {
    let statusCode = error.statusCode || 500;
    let message = error.message || 'Internal Server Error';
    let code = error.code || 'INTERNAL_ERROR';
    let details = error.details || null;

    // Log error
    if (statusCode >= 500) {
      console.error('🚨 Server Error:', {
        correlationId: req.correlationId,
        error: error.message,
        stack: error.stack,
        url: req.url,
        method: req.method
      });
    }

    // Handle specific error types
    if (error.name === 'ValidationError') {
      statusCode = 400;
      message = 'Validation Error';
      code = 'VALIDATION_ERROR';
      details = error.details;
    }

    if (error.name === 'JsonWebTokenError') {
      statusCode = 401;
      message = 'Invalid token';
      code = 'INVALID_TOKEN';
    }

    if (error.name === 'TokenExpiredError') {
      statusCode = 401;
      message = 'Token expired';
      code = 'TOKEN_EXPIRED';
    }

    if (error.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      message = 'File too large';
      code = 'FILE_TOO_LARGE';
    }

    // Circuit breaker errors
    if (error.code === 'CIRCUIT_BREAKER_OPEN') {
      statusCode = 503;
      message = 'Service temporarily unavailable';
      code = 'SERVICE_UNAVAILABLE';
    }

    // Rate limiting errors
    if (error.statusCode === 429) {
      code = 'RATE_LIMIT_EXCEEDED';
    }

    // Response
    const errorResponse = {
      error: {
        message,
        code,
        correlationId: req.correlationId,
        timestamp: new Date().toISOString(),
        ...(details && { details })
      }
    };

    // Include stack trace in development
    if (process.env.NODE_ENV === 'development' && statusCode >= 500) {
      errorResponse.error.stack = error.stack;
    }

    res.status(statusCode).json(errorResponse);
  };

  // Async error wrapper
  asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

  // Custom error classes
  createError(statusCode, message, code, details = null) {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.code = code;
    error.details = details;
    return error;
  }

  // Common error types
  unauthorized(message = 'Unauthorized') {
    return this.createError(401, message, 'UNAUTHORIZED');
  }

  forbidden(message = 'Forbidden') {
    return this.createError(403, message, 'FORBIDDEN');
  }

  notFound(message = 'Resource not found') {
    return this.createError(404, message, 'NOT_FOUND');
  }

  conflict(message = 'Resource already exists') {
    return this.createError(409, message, 'CONFLICT');
  }

  validationError(message = 'Validation failed', details = null) {
    return this.createError(400, message, 'VALIDATION_ERROR', details);
  }
}

module.exports = new ErrorHandler();