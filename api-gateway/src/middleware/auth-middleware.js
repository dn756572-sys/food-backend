const jwt = require('jsonwebtoken')
const axios = require('axios')

class AuthMiddleware {
  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || 'food-ordering-secret-key-change-in-production'
    this.serviceDiscoveryUrl = process.env.SERVICE_DISCOVERY_URL || 'http://localhost:3001'
    
    this.publicRoutes = new Set([
      '/health',
      '/api/v1/auth/login',
      '/api/v1/auth/register',
      '/api/v1/auth/refresh-token',
      '/api/v1/auth/forgot-password',
      '/api/v1/auth/reset-password',
      '/api/v1/catalog/products',
      '/api/v1/catalog/categories',
      '/api/v1/catalog/search',
      '/api/v1/catalog/products/:id'
    ])
    
    this.adminRoutes = new Set([
      '/api/v1/admin',
      '/api/v1/admin/dashboard',
      '/api/v1/admin/users',
      '/api/v1/admin/products',
      '/api/v1/admin/orders',
      '/api/v1/admin/categories'
    ])
  }

  authenticateUnlessPublic = (req, res, next) => {
    // Skip authentication for public routes and OPTIONS requests
    if (req.method === 'OPTIONS' || this.isPublicRoute(req.path)) {
      return next()
    }

    return this.authenticate(req, res, next)
  }

  authenticate = (req, res, next) => {
    const token = this.extractToken(req)
    
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Access token required',
        code: 'MISSING_TOKEN'
      })
    }

    try {
      const decoded = jwt.verify(token, this.jwtSecret)
      
      // Check token expiration
      if (decoded.exp && Date.now() >= decoded.exp * 1000) {
        return res.status(401).json({
          success: false,
          error: 'Token expired',
          code: 'TOKEN_EXPIRED'
        })
      }
      
      // Add user info to request
      req.user = {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
        permissions: decoded.permissions || []
      }
      
      // Check admin routes access
      if (this.isAdminRoute(req.path) && !this.isAdminUser(decoded)) {
        return res.status(403).json({
          success: false,
          error: 'Insufficient permissions to access admin resources',
          code: 'FORBIDDEN'
        })
      }
      
      next()
    } catch (error) {
      console.error('Token verification error:', error)
      
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token',
        code: 'INVALID_TOKEN'
      })
    }
  }

  authorize = (roles = []) => {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required',
          code: 'UNAUTHORIZED'
        })
      }

      if (roles.length > 0 && !roles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          error: 'Insufficient permissions',
          code: 'FORBIDDEN',
          requiredRoles: roles,
          userRole: req.user.role
        })
      }

      next()
    }
  }

  extractToken(req) {
    // Check Authorization header
    const authHeader = req.headers.authorization
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7)
    }
    
    // Check query parameter
    if (req.query.token) {
      return req.query.token
    }
    
    // Check cookies
    if (req.cookies && req.cookies.accessToken) {
      return req.cookies.accessToken
    }
    
    return null
  }

  isPublicRoute(path) {
    // Health checks are always public
    if (path === '/health' || path === '/api/health') {
      return true
    }

    // Check if path matches any public route pattern
    for (const publicRoute of this.publicRoutes) {
      if (path.startsWith(publicRoute)) {
        return true
      }
      
      // Handle parameterized routes
      const routePattern = publicRoute.replace(/:\w+/g, '([^/]+)')
      const regex = new RegExp(`^${routePattern}$`)
      if (regex.test(path)) {
        return true
      }
    }

    return false
  }

  isAdminRoute(path) {
    for (const adminRoute of this.adminRoutes) {
      if (path.startsWith(adminRoute)) {
        return true
      }
    }
    return false
  }

  isAdminUser(user) {
    return user.role === 'Admin' || user.role === 'Manager'
  }

  // Enhanced token refresh middleware
  refreshToken = async (req, res, next) => {
    const refreshToken = req.cookies?.refreshToken || req.body.refreshToken
    
    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        error: 'Refresh token required',
        code: 'MISSING_REFRESH_TOKEN'
      })
    }

    try {
      // Verify refresh token
      const decoded = jwt.verify(refreshToken, this.jwtSecret)
      
      // Generate new access token
      const newAccessToken = jwt.sign(
        { 
          userId: decoded.userId, 
          email: decoded.email, 
          role: decoded.role,
          permissions: decoded.permissions 
        },
        this.jwtSecret,
        { expiresIn: process.env.ACCESS_TOKEN_EXPIRY || '15m' }
      )

      // Set new access token in response header
      res.set('X-New-Access-Token', newAccessToken)
      
      // Update request user with new token info
      req.user = decoded
      req.newAccessToken = newAccessToken
      
      next()
    } catch (error) {
      console.error('Refresh token error:', error)
      
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired refresh token',
        code: 'INVALID_REFRESH_TOKEN'
      })
    }
  }

  // Rate limiting helper (can be integrated with Redis)
  createRateLimiter(maxRequests, windowMs) {
    const requests = new Map()
    
    return (req, res, next) => {
      const key = req.ip || req.connection.remoteAddress
      const now = Date.now()
      const windowStart = now - windowMs
      
      // Clean old entries
      for (const [ip, timestamps] of requests.entries()) {
        const validTimestamps = timestamps.filter(time => time > windowStart)
        if (validTimestamps.length === 0) {
          requests.delete(ip)
        } else {
          requests.set(ip, validTimestamps)
        }
      }
      
      const userRequests = requests.get(key) || []
      
      if (userRequests.length >= maxRequests) {
        return res.status(429).json({
          success: false,
          error: 'Too many requests',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: Math.ceil((userRequests[0] + windowMs - now) / 1000)
        })
      }
      
      userRequests.push(now)
      requests.set(key, userRequests)
      
      next()
    }
  }
}

module.exports = new AuthMiddleware()