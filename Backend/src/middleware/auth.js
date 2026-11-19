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
    if (decoded.isAgency || decoded.agencyId) {
      let agency = null;
      try {
        if (decoded.agencyId) {
          agency = await Agency.findOne({ agencyId: decoded.agencyId.toUpperCase() });
        }
        if (!agency && decoded.agencyDbId) {
          agency = await Agency.findById(decoded.agencyDbId);
        }
      } catch (e) {}

      if (agency) {
        req.agency = agency;
        req.user = {
          _id: agency._id,
          id: agency._id,
          name: agency.ownerName,
          email: agency.ownerEmail,
          role: decoded.role || 'agency_admin',
        };
        return next();
      }
    }

    // 2. Check if token belongs to Super Admin
    if (decoded.role === 'superadmin' || decoded.isAdmin) {
      req.user = {
        _id: decoded.userId || 'superadmin',
        username: decoded.username || 'itwala_dhruv',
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

      if (decoded.isAgency || decoded.agencyId) {
        const agency = decoded.agencyId
          ? await Agency.findOne({ agencyId: decoded.agencyId.toUpperCase() })
          : await Agency.findById(decoded.agencyDbId);
        if (agency) {
          req.agency = agency;
          req.user = {
            _id: agency._id,
            id: agency._id,
            name: agency.ownerName,
            email: agency.ownerEmail,
            role: decoded.role || 'agency_admin',
          };
        }
      } else if (decoded.role === 'superadmin' || decoded.isAdmin) {
        req.user = {
          _id: decoded.userId || 'superadmin',
          username: decoded.username || 'itwala_dhruv',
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
      // Agency Admins / Owners have super permissions over their agency
      if (req.user?.role === 'agency_admin' || req.user?.role === 'Agency Owner' || req.user?.role === 'superadmin') {
        return next();
      }

      const organizationId =
        req.params.organizationId ||
        req.body.organizationId ||
        req.query.organizationId ||
        req.headers['x-organization-id'];

      if (!organizationId) {
        return res.status(400).json({ message: 'Organization ID is required for permission check.' });
      }

      const membership = await Membership.findOne({
        organizationId,
        userId: req.user._id,
        status: 'active',
      });

      if (!membership) {
        return res.status(403).json({ message: 'You do not belong to this organization.' });
      }

      if (allowedRoles.length > 0 && !allowedRoles.includes(membership.role)) {
        return res.status(403).json({
          message: `Insufficient permissions. Requires one of: ${allowedRoles.join(', ')}`,
        });
      }

      req.membership = membership;
      next();
    } catch (error) {
      return res.status(500).json({ message: 'Permission evaluation error.', error: error.message });
    }
  };
};

export const requireBrandAccess = async (req, res, next) => {
  try {
    const brandId = req.params.brandId || req.body.brandId || req.query.brandId;
    if (!brandId) return next();

    if (req.user?.role === 'agency_admin' || req.user?.role === 'Agency Owner' || req.user?.role === 'superadmin') {
      return next();
    }

    const membership = req.membership;
    if (!membership) return next();

    // Owner and Admin have access to all brands
    if (membership.role === 'owner' || membership.role === 'admin') {
      return next();
    }

    // Check specific brand access
    if (membership.brandAccess && membership.brandAccess.length > 0) {
      const hasAccess = membership.brandAccess.some((id) => id.toString() === brandId.toString());
      if (!hasAccess) {
        return res.status(403).json({ message: 'You do not have access to this client brand.' });
      }
    }

    next();
  } catch (error) {
    return res.status(500).json({ message: 'Brand access check failed.', error: error.message });
  }
};
