import { Admin } from '../models/Admin.js';
import { User } from '../models/User.js';
import { Brand } from '../models/Brand.js';
import { ContentItem } from '../models/ContentItem.js';
import { CalendarPlan } from '../models/CalendarPlan.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { ROLES } from '../config/permissions.js';
import {
  migrateCredentialCas,
  CURRENT_PASSWORD_SCHEME,
} from '../services/passwordService.js';
import {
  createSession,
  rotateRefreshToken,
  revokeSession,
  revokePrincipalSessions,
} from '../services/sessionService.js';

export const adminLogin = async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const identifier = (email || username || '').trim().toLowerCase();
    const cleanPass = (password || '').trim();

    if (!identifier || !cleanPass) {
      return res.status(400).json({ message: 'Email/Username and Password are required.' });
    }

    const admin = await Admin.findOne({
      $or: [{ email: identifier }, { username: identifier }],
    });

    if (!admin) {
      return res.status(401).json({ message: 'Invalid Super Admin credentials.' });
    }

    const isAuthenticated = await admin.comparePassword(cleanPass);
    if (!isAuthenticated) {
      return res.status(401).json({ message: 'Invalid Super Admin credentials.' });
    }

    if (admin.passwordScheme !== CURRENT_PASSWORD_SCHEME) {
      try {
        await migrateCredentialCas({
          model: Admin,
          selector: { _id: admin._id },
          currentStoredPassword: admin.password,
          currentScheme: admin.passwordScheme,
          candidatePassword: cleanPass,
        });
      } catch {}
    }

    const { accessToken, refreshToken } = await createSession({
      principalType: 'superadmin',
      principalId: admin._id,
      agencyId: null,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || '',
    });

    res.cookie('token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      token: accessToken,
      admin: {
        id: admin._id,
        username: admin.username,
        email: admin.email,
        role: ROLES.SUPERADMIN,
      },
    });
  } catch (error) {
    console.error('[adminLogin error]', error);
    return res.status(500).json({ message: 'Server error during Super Admin login.' });
  }
};

export const adminRefresh = async (req, res) => {
  try {
    const candidateRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!candidateRefreshToken) {
      return res.status(401).json({ success: false, message: 'Refresh token missing.' });
    }

    const { accessToken, refreshToken } = await rotateRefreshToken(candidateRefreshToken, {
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || '',
    });

    res.cookie('token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({ success: true, token: accessToken });
  } catch (error) {
    res.clearCookie('token');
    res.clearCookie('refreshToken');
    return res.status(401).json({ success: false, message: error.message || 'Session expired.' });
  }
};

export const adminLogout = async (req, res) => {
  try {
    if (req.session?._id) {
      await revokeSession(req.session._id, 'Superadmin logout');
    }
  } catch {}

  res.clearCookie('token');
  res.clearCookie('accessToken');
  res.clearCookie('refreshToken');
  return res.status(200).json({ success: true, message: 'Super Admin logged out successfully.' });
};

/**
 * GET /api/admin/users
 * Fetches all registered Google users (pending, approved, rejected, suspended) with their brand count.
 */
export const getUsers = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== 'all') {
      filter.status = status;
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).lean();

    const brandCounts = await Brand.aggregate([
      { $match: { isActive: true, isDeleting: { $ne: true } } },
      { $group: { _id: '$ownerId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(brandCounts.map((b) => [String(b._id), b.count]));

    const enrichedUsers = users.map((u) => ({
      ...u,
      id: u._id,
      brandsCount: countMap.get(String(u._id)) || 0,
    }));

    return res.status(200).json({
      success: true,
      count: enrichedUsers.length,
      users: enrichedUsers,
    });
  } catch (error) {
    console.error('[getUsers error]', error);
    return res.status(500).json({ message: 'Failed to load users.' });
  }
};

/**
 * PATCH /api/admin/users/:id/status
 * Approves, rejects, or suspends a user access request.
 */
export const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['pending', 'approved', 'rejected', 'suspended'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const update = { status };
    if (status === 'approved') {
      update.approvedAt = new Date();
      update.approvedBy = req.user?.email || req.user?.username || 'superadmin';
    }

    const user = await User.findByIdAndUpdate(id, { $set: update }, { new: true });
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (status === 'rejected' || status === 'suspended') {
      await revokePrincipalSessions('user', user._id, `Account ${status} by admin`);
    }

    return res.status(200).json({
      success: true,
      user: {
        ...user.toObject(),
        id: user._id,
      },
    });
  } catch (error) {
    console.error('[updateUserStatus error]', error);
    return res.status(500).json({ message: 'Failed to update user status.' });
  }
};

/**
 * DELETE /api/admin/users/:id
 * Deletes a user and all brands/content owned by them.
 */
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    await revokePrincipalSessions('user', user._id, 'User deleted by admin');

    const ownedBrandIds = await Brand.find({ ownerId: user._id }).distinct('_id');
    if (ownedBrandIds.length > 0) {
      await Promise.all([
        CalendarAssignment.deleteMany({ brandId: { $in: ownedBrandIds } }),
        ContentItem.deleteMany({ brandId: { $in: ownedBrandIds } }),
        CalendarPlan.deleteMany({ brandId: { $in: ownedBrandIds } }),
        MediaAsset.deleteMany({ brandId: { $in: ownedBrandIds } }),
        ActivityLog.deleteMany({ brandId: { $in: ownedBrandIds } }),
        Brand.deleteMany({ _id: { $in: ownedBrandIds } }),
      ]);
    }

    await User.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: `User "${user.email}" and associated brands deleted.`,
    });
  } catch (error) {
    console.error('[deleteUser error]', error);
    return res.status(500).json({ message: 'Failed to delete user.' });
  }
};
