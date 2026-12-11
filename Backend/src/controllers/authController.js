import { User } from '../models/User.js';
import { Brand } from '../models/Brand.js';
import { ROLES } from '../config/permissions.js';
import {
  createSession,
  rotateRefreshToken,
  revokeSession,
} from '../services/sessionService.js';

/**
 * Verifies a Google ID token or OAuth2 access token directly with Google's OAuth2 endpoints.
 */
async function verifyGoogleToken({ credential, accessToken }) {
  if (credential) {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) {
      throw new Error('Invalid or expired Google ID token.');
    }
    const payload = await res.json();
    const expectedClientId = process.env.GOOGLE_CLIENT_ID;
    if (expectedClientId && payload.aud !== expectedClientId) {
      throw new Error('Google token audience mismatch.');
    }
    if (payload.email_verified !== 'true' && payload.email_verified !== true) {
      throw new Error('Google account email is not verified.');
    }
    return {
      googleId: payload.sub,
      email: String(payload.email).trim().toLowerCase(),
      name: payload.name || payload.email.split('@')[0],
      avatar: payload.picture || '',
    };
  }

  if (accessToken) {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error('Invalid or expired Google access token.');
    }
    const payload = await res.json();
    if (!payload.email || payload.email_verified === false) {
      throw new Error('Google account email is missing or not verified.');
    }
    return {
      googleId: payload.sub,
      email: String(payload.email).trim().toLowerCase(),
      name: payload.name || payload.email.split('@')[0],
      avatar: payload.picture || '',
    };
  }

  throw new Error('Google credential or accessToken is required.');
}

/**
 * POST /api/auth/google
 * Handles Google Sign-In for individual users & brand viewers.
 * New users enter 'pending' status until approved by Admin.
 */
export const googleLogin = async (req, res) => {
  try {
    const { credential, accessToken } = req.body;
    const googleProfile = await verifyGoogleToken({ credential, accessToken });

    let user = await User.findOne({ email: googleProfile.email });

    if (!user) {
      user = await User.create({
        name: googleProfile.name,
        email: googleProfile.email,
        googleId: googleProfile.googleId,
        avatar: googleProfile.avatar,
        status: 'pending',
        role: 'user',
        requestedAt: new Date(),
        lastLoginAt: new Date(),
      });
    } else {
      user.googleId = user.googleId || googleProfile.googleId;
      if (googleProfile.avatar) user.avatar = googleProfile.avatar;
      if (googleProfile.name && !user.name) user.name = googleProfile.name;
      user.lastLoginAt = new Date();
      await user.save();
    }

    if (user.status === 'rejected' || user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        status: user.status,
        message: `Your access request has been ${user.status}. Please contact the administrator.`,
      });
    }

    // Check if user's email matches any Brand's brandEmail (client/brand viewer)
    const isBrandViewer = Boolean(
      await Brand.exists({
        brandEmail: user.email,
        isActive: true,
        isDeleting: { $ne: true },
      })
    );

    if (user.status === 'pending' && !isBrandViewer) {
      return res.status(200).json({
        success: true,
        status: 'pending',
        isBrandViewer: false,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          status: user.status,
          requestedAt: user.requestedAt,
        },
        message: 'Access request generated. Waiting for administrator approval.',
      });
    }

    const { accessToken: jwtToken, refreshToken } = await createSession({
      principalType: 'user',
      principalId: user._id,
      agencyId: null,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || '',
    });

    const isProd = process.env.NODE_ENV === 'production';
    const cookieSameSite = isProd ? 'none' : 'lax';

    res.cookie('token', jwtToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: cookieSameSite,
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: cookieSameSite,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      status: user.status,
      isBrandViewer: user.status !== 'approved' && isBrandViewer,
      token: jwtToken,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        status: user.status,
        role: user.status === 'approved' ? ROLES.USER : ROLES.BRAND_VIEWER,
      },
    });
  } catch (error) {
    console.error('[GoogleAuth Error]', error.message);
    return res.status(401).json({
      success: false,
      message: error.message || 'Google authentication failed.',
    });
  }
};

/**
 * POST /api/auth/refresh
 */
export const refreshAuthToken = async (req, res) => {
  try {
    const candidateRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!candidateRefreshToken) {
      return res.status(401).json({ success: false, message: 'Refresh token missing.' });
    }

    const { accessToken, refreshToken, session } = await rotateRefreshToken(candidateRefreshToken, {
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || '',
    });

    const user = await User.findById(session.principalId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found.' });
    }

    const isProd = process.env.NODE_ENV === 'production';
    const cookieSameSite = isProd ? 'none' : 'lax';

    res.cookie('token', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: cookieSameSite,
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: cookieSameSite,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      token: accessToken,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        status: user.status,
        role: user.status === 'approved' ? ROLES.USER : ROLES.BRAND_VIEWER,
      },
    });
  } catch (error) {
    res.clearCookie('token');
    res.clearCookie('refreshToken');
    return res.status(401).json({ success: false, message: error.message || 'Session expired.' });
  }
};

/**
 * POST /api/auth/logout
 */
export const logout = async (req, res) => {
  try {
    if (req.session?._id) {
      await revokeSession(req.session._id, 'User logout');
    }
  } catch {}

  res.clearCookie('token');
  res.clearCookie('accessToken');
  res.clearCookie('refreshToken');

  return res.status(200).json({ success: true, message: 'Logged out successfully.' });
};

/**
 * GET /api/auth/me
 */
export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
};
