import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Agency } from '../models/Agency.js';
import { Membership } from '../models/Membership.js';

export const authenticate = async (req, res, next) => {
  try {
    let token = req.cookies?.token;

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    // Support explicit Agency ID header
    if (!token && req.headers['x-agency-id']) {
      const cleanAgencyId = req.headers['x-agency-id'].trim().toUpperCase();
      let agency = null;
      try {
        agency = await Agency.findOne({ agencyId: cleanAgencyId });
      } catch (e) {}

      if (agency) {
        req.agency = agency;
        req.user = {
          _id: agency._id,
          id: agency._id,
          name: agency.ownerName,
          email: agency.ownerEmail,
          role: 'agency_admin',
        };
        return next();
      }
    }

    if (!token) {
      return res.status(401).json({ message: 'Authentication required. No token provided.' });
    }

    // Support simple agency token strings (e.g. agency_AGC-1234_session)
    if (typeof token === 'string' && token.startsWith('agency_')) {
      const parts = token.split('_');
      const agcId = parts[1];
      if (agcId) {
        let agency = null;
        try {
          agency = await Agency.findOne({ agencyId: agcId.toUpperCase() });
        } catch (e) {}

        if (agency) {
          req.agency = agency;
          req.user = {
            _id: agency._id,
            id: agency._id,
            name: agency.ownerName,
            email: agency.ownerEmail,
            role: 'agency_admin',
          };
          return next();
        }
      }
    }

    let decoded;
    try {
      decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'super_secret_visual_content_studio_jwt_key_2027'
      );
    } catch (err) {
      res.clearCookie('token');
      return res.status(401).json({ message: 'Invalid or expired token. Please log in again.' });
    }

    // 1. Check if token belongs to an Agency
    if (decoded.isAgency || decoded.agencyId || decoded.agencyDbId) {
      let agency = null;
      try {
        if (decoded.agencyDbId) {
          agency = await Agency.findById(decoded.agencyDbId);
        }
        if (!agency && decoded.agencyId) {
          agency = await Agency.findOne({ agencyId: decoded.agencyId.toUpperCase() });
        }
      } catch (e) {}

      if (agency) {
        req.agency = agency;
        req.user = {
          _id: agency._id,
          id: decoded.userId || agency._id,
          userId: decoded.userId || agency._id,
          agencyId: agency._id,
          name: decoded.name || agency.ownerName,
          email: decoded.email || agency.ownerEmail,
          role: decoded.role || (decoded.isOwner ? 'owner' : 'viewer'),
          isOwner: Boolean(decoded.isOwner),
          brandAccess: Array.isArray(decoded.brandAccess) ? decoded.brandAccess : [],
        };
        return next();
      }
    }

    // 2. Check if token belongs to Super Admin
    if (decoded.role === 'superadmin' || decoded.isAdmin) {
      req.user = {
        _id: decoded.userId || 'superadmin',
        username: decoded.username || 'admin',
        role: 'superadmin',
      };
      return next();
    }

    // 3. Check regular User
    if (decoded.userId) {
      let user = null;
      try {
        user = await User.findById(decoded.userId).select('-password');
      } catch (e) {}

      if (user) {
        req.user = user;
        return next();
      }
    }

    // Stale or deleted user account: clear cookie so browser stops sending poisoned token
    res.clearCookie('token');
    return res.status(401).json({ message: 'Session expired or user account not found. Please log in again.' });
  } catch (error) {
    res.clearCookie('token');
    return res.status(401).json({ message: 'Authentication error.', error: error.message });
  }
};

export const optionalAuthenticate = async (req, res, next) => {
  try {
    let token = req.cookies?.token;

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token && req.headers['x-agency-id']) {
      const cleanAgencyId = req.headers['x-agency-id'].trim().toUpperCase();
      try {
        const agency = await Agency.findOne({ agencyId: cleanAgencyId });
        if (agency) {
          req.agency = agency;
          req.user = {
            _id: agency._id,
            id: agency._id,
            name: agency.ownerName,
            email: agency.ownerEmail,
            role: 'agency_admin',
          };
        }
      } catch (e) {}
      return next();
    }

    if (!token) return next();

    if (typeof token === 'string' && token.startsWith('agency_')) {
      const parts = token.split('_');
      const agcId = parts[1];
      if (agcId) {
        try {
          const agency = await Agency.findOne({ agencyId: agcId.toUpperCase() });
          if (agency) {
            req.agency = agency;
            req.user = {
              _id: agency._id,
              id: agency._id,
              name: agency.ownerName,
              email: agency.ownerEmail,
              role: 'agency_admin',
            };
          }
        } catch (e) {}
      }
      return next();
    }

    try {
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'super_secret_visual_content_studio_jwt_key_2027'
      );

      if (decoded.isAgency || decoded.agencyId || decoded.agencyDbId) {
        let agency = null;
        try {
          if (decoded.agencyDbId) {
            agency = await Agency.findById(decoded.agencyDbId);
          }
          if (!agency && decoded.agencyId) {
            agency = await Agency.findOne({ agencyId: decoded.agencyId.toUpperCase() });
          }
        } catch (e) {}

        if (agency) {
          req.agency = agency;
          req.user = {
            _id: agency._id,
            id: decoded.userId || agency._id,
            userId: decoded.userId || agency._id,
            agencyId: agency._id,
            name: decoded.name || agency.ownerName,
            email: decoded.email || agency.ownerEmail,
            role: decoded.role || (decoded.isOwner ? 'owner' : 'viewer'),
            isOwner: Boolean(decoded.isOwner),
            brandAccess: Array.isArray(decoded.brandAccess) ? decoded.brandAccess : [],
          };
        }
      } else if (decoded.role === 'superadmin' || decoded.isAdmin) {
        req.user = {
          _id: decoded.userId || 'superadmin',
          username: decoded.username || 'admin',
          role: 'superadmin',
        };
      } else if (decoded.userId) {
        const user = await User.findById(decoded.userId).select('-password');
        if (user) req.user = user;
      }
    } catch {
      // Clear poisoned cookie
      res.clearCookie('token');
    }

    next();
  } catch {
    next();
  }
};

export const requireRole = (allowedRoles = []) => {
  return async (req, res, next) => {
    try {
      // 1. Superadmin and verified Agency Owner have unrestricted permissions
      if (
        req.user?.role === 'superadmin' ||
        req.user?.isOwner ||
        req.user?.role === 'owner' ||
        req.user?.role === 'Agency Owner'
      ) {
        return next();
      }

      // If no restrictions specified, allow
      if (!allowedRoles || allowedRoles.length === 0) {
        return next();
      }

      // 2. Check team member's role against allowed roles
      const rawRole = (req.user?.role || 'viewer').toLowerCase().trim();
      const normalizedRole =
        rawRole.includes('manage') || rawRole === 'admin' ? 'manager' :
        rawRole.includes('design') ? 'designer' :
        rawRole.includes('view') ? 'viewer' :
        rawRole;

      const hasPermission =
        allowedRoles.includes(normalizedRole) ||
        allowedRoles.includes(rawRole);

      if (!hasPermission) {
        return res.status(403).json({
          message: `Access denied. Your role (${req.user?.role || 'Viewer'}) does not have permission for this action.`,
        });
      }

      return next();
    } catch (error) {
      return res.status(500).json({ message: 'Permission evaluation error.', error: error.message });
    }
  };
};

export const requireBrandAccess = async (req, res, next) => {
  try {
    const brandId = req.params.brandId || req.body.brandId || req.query.brandId;
    if (!brandId) return next();

    // Superadmin and Agency Owner have universal access
    if (
      req.user?.role === 'superadmin' ||
      req.user?.isOwner ||
      req.user?.role === 'owner' ||
      req.user?.role === 'Agency Owner'
    ) {
      return next();
    }

    // Team members: Check granular brand restriction if defined
    if (Array.isArray(req.user?.brandAccess) && req.user.brandAccess.length > 0) {
      const brandIdStr = brandId.toString();
      const hasAccess = req.user.brandAccess.some(
        (id) => id.toString() === brandIdStr
      );
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied: You do not have permission for this client brand.' });
      }
    }

    return next();
  } catch (error) {
    return res.status(500).json({ message: 'Brand access check failed.', error: error.message });
  }
};
