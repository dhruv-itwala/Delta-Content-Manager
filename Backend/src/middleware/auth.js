import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { ROLES, hasCapability } from '../config/permissions.js';
import { requireBrandWorkspace } from './tenantIsolation.js';
import { validateSession, getJwtSecret } from '../services/sessionService.js';

/**
 * Authoritative authentication middleware.
 * Verifies JWT token, validates state-backed session, and loads current active principal from MongoDB.
 */
export const authenticate = async (req, res, next) => {
  try {
    let token = req.cookies?.token || req.cookies?.accessToken;

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required. No token provided.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch (err) {
      res.clearCookie('token');
      res.clearCookie('accessToken');
      return res.status(401).json({ success: false, message: 'Invalid or expired token. Please log in again.' });
    }

    // State-backed session validation
    if (decoded.sessionId) {
      const activeSession = await validateSession(decoded.sessionId);
      if (!activeSession) {
        res.clearCookie('token');
        res.clearCookie('accessToken');
        res.clearCookie('refreshToken');
        return res.status(401).json({
          success: false,
          message: 'Session has been revoked or expired. Please log in again.',
        });
      }
      req.session = activeSession;
    }

    // 1. Super Admin Authentication
    if (decoded.role === ROLES.SUPERADMIN || decoded.principalType === 'superadmin') {
      let admin = null;
      try {
        const adminId = decoded.sub || decoded.userId;
        if (adminId && String(adminId).match(/^[0-9a-fA-F]{24}$/)) {
          admin = await Admin.findById(adminId).select('-password');
        } else if (decoded.username) {
          admin = await Admin.findOne({ username: decoded.username }).select('-password');
        }
      } catch {}

      if (!admin) {
        return res.status(401).json({ success: false, message: 'Admin account not found.' });
      }

      req.principal = {
        type: 'superadmin',
        userId: admin._id,
        username: admin.username,
        email: admin.email,
        role: ROLES.SUPERADMIN,
      };

      req.user = {
        _id: admin._id,
        id: admin._id,
        username: admin.username,
        email: admin.email,
        role: ROLES.SUPERADMIN,
      };

      return next();
    }

    // 2. Individual User Authentication (Google Login)
    const userId = decoded.sub || decoded.userId;
    if (!userId || !String(userId).match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(401).json({ success: false, message: 'Invalid user token.' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'User account not found.' });
    }

    if (user.status === 'rejected' || user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: `Account access is ${user.status}. Please contact the administrator.`,
      });
    }

    const effectiveRole = user.status === 'approved' ? ROLES.USER : ROLES.BRAND_VIEWER;

    req.principal = {
      type: 'user',
      userId: user._id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      status: user.status,
      role: effectiveRole,
    };

    req.user = {
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      status: user.status,
      role: effectiveRole,
    };

    return next();
  } catch (error) {
    console.error('[Auth Error]', error);
    return res.status(401).json({ success: false, message: 'Invalid or expired authentication token.' });
  }
};

export const optionalAuthenticate = async (req, res, next) => {
  try {
    let token = req.cookies?.token || req.cookies?.accessToken;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next();
    }

    return authenticate(req, res, next);
  } catch {
    return next();
  }
};

export const requireRole = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const userRole = req.user.role;
    if (userRole === ROLES.SUPERADMIN) return next();

    if (allowedRoles.includes(userRole)) return next();

    return res.status(403).json({
      success: false,
      message: 'Forbidden: Insufficient permissions for this operation.',
    });
  };
};

export const requireBrandAccess = requireBrandWorkspace;
