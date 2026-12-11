import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

let ephemeralDevSecret = null;
export const getJwtSecret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: JWT_SECRET environment variable is required in production.');
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('base64');
  }
  return ephemeralDevSecret;
};

export function getJwtSecretFingerprint() {
  return crypto.createHash('sha256').update(getJwtSecret(), 'utf8').digest('hex').substring(0, 16);
}

export function hashTokenSecret(secret) {
  return crypto.createHash('sha256').update(secret, 'utf8').digest('hex');
}

export function generateRandomTokenSecret() {
  return crypto.randomBytes(40).toString('hex'); // 320 bits of entropy
}

/**
 * Creates an authoritative state-backed session and mints dual tokens:
 * - 15-minute access JWT (referencing sessionId)
 * - 7-day high-entropy refresh token (<sessionId>.<secret>)
 */
export async function createSession({
  principalType,
  principalId,
  agencyId = null,
  userAgent = '',
  ipAddress = '',
}) {
  const familyId = crypto.randomUUID();
  const secret = generateRandomTokenSecret();
  const refreshTokenHash = hashTokenSecret(secret);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  const session = await Session.create({
    familyId,
    principalType,
    principalId,
    agencyId,
    refreshTokenHash,
    jwtSecretFingerprint: getJwtSecretFingerprint(),
    expiresAt,
    userAgent,
    ipAddress,
  });

  const accessToken = jwt.sign(
    {
      sessionId: session._id,
      sub: String(principalId),
      principalType,
      agencyId: agencyId ? String(agencyId) : null,
    },
    getJwtSecret(),
    { expiresIn: '15m' }
  );

  const refreshToken = `${session._id}.${secret}`;

  return {
    session,
    accessToken,
    refreshToken,
  };
}

/**
 * Validates active session state against MongoDB.
 * Fails closed if revoked, expired, or non-existent.
 */
export async function validateSession(sessionId) {
  if (!sessionId) return null;

  try {
    const session = await Session.findOne({
      _id: sessionId,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    });

    return session;
  } catch (error) {
    console.error('[SessionService] Session validation error:', error.message);
    return null;
  }
}

/**
 * Rotates a refresh token using atomic compare-and-set.
 * If reuse of a replaced token is detected, immediately revokes the entire token family.
 */
export async function rotateRefreshToken(candidateRefreshToken, context = {}) {
  if (!candidateRefreshToken || typeof candidateRefreshToken !== 'string') {
    throw new Error('Refresh token is required');
  }

  const parts = candidateRefreshToken.split('.');
  if (parts.length !== 2) {
    throw new Error('Malformed refresh token');
  }

  const [sessionId, secret] = parts;
  const candidateHash = hashTokenSecret(secret);

  // Check if session exists and whether it belongs to a stale JWT secret generation
  const candidateSession = await Session.findById(sessionId);
  if (candidateSession) {
    if (candidateSession.isRevoked) {
      throw new Error('Session has been revoked.');
    }
    const currentFingerprint = getJwtSecretFingerprint();
    if (!candidateSession.jwtSecretFingerprint || candidateSession.jwtSecretFingerprint !== currentFingerprint) {
      console.warn(
        `[Security Alert] Refresh token from stale or invalid JWT secret generation used for family ${candidateSession.familyId}! Revoking family.`
      );
      await Session.updateMany(
        { familyId: candidateSession.familyId },
        {
          $set: {
            isRevoked: true,
            revokedReason: 'Automatic revocation: JWT signing secret rotated or invalid fingerprint',
          },
        }
      );
      throw new Error('Security violation: Refresh token belongs to a rotated JWT signing generation. Session terminated.');
    }
  }

  const nextSecret = generateRandomTokenSecret();
  const nextHash = hashTokenSecret(nextSecret);
  const nextExpiry = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  // 1. Atomic Compare-And-Set Rotation
  const rotated = await Session.findOneAndUpdate(
    {
      _id: sessionId,
      refreshTokenHash: candidateHash,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        refreshTokenHash: nextHash,
        previousRefreshTokenHash: candidateHash,
        expiresAt: nextExpiry,
        lastUsedAt: new Date(),
        userAgent: context.userAgent || '',
        ipAddress: context.ipAddress || '',
      },
      $inc: { generation: 1 },
    },
    { new: true }
  );

  // 2. If rotation succeeded, verify principal is still active before issuing new tokens
  if (rotated) {
    let isPrincipalActive = false;

    if (rotated.principalType === 'superadmin') {
      if (mongoose.isValidObjectId(rotated.principalId)) {
        const admin = await Admin.findById(rotated.principalId);
        isPrincipalActive = Boolean(admin);
      } else {
        const admin = await Admin.findOne({ role: 'superadmin' });
        isPrincipalActive = Boolean(admin);
      }
    } else if (rotated.principalType === 'user') {
      if (mongoose.connection && mongoose.connection.readyState === 1) {
        const user = await User.findById(rotated.principalId);
        isPrincipalActive = Boolean(user && user.status !== 'rejected' && user.status !== 'suspended');
      } else {
        isPrincipalActive = true;
      }
    }

    if (!isPrincipalActive) {
      await revokeSession(rotated._id, 'Principal or agency inactive at refresh');
      throw new Error('User or agency account is no longer active.');
    }

    const nextAccessToken = jwt.sign(
      {
        sessionId: rotated._id,
        sub: String(rotated.principalId),
        principalType: rotated.principalType,
        agencyId: rotated.agencyId ? String(rotated.agencyId) : null,
      },
      getJwtSecret(),
      { expiresIn: '15m' }
    );

    const nextRefreshToken = `${rotated._id}.${nextSecret}`;

    return {
      session: rotated,
      accessToken: nextAccessToken,
      refreshToken: nextRefreshToken,
    };
  }

  // 3. CAS Failed: Investigate whether this was token reuse or expiration
  const existingSession = await Session.findById(sessionId);

  if (existingSession) {
    if (existingSession.isRevoked) {
      throw new Error('Session has been revoked.');
    }

    if (existingSession.expiresAt <= new Date()) {
      throw new Error('Session has expired.');
    }

    // Distinguish genuinely replayed previous token from arbitrary invalid secret
    if (
      existingSession.previousRefreshTokenHash &&
      existingSession.previousRefreshTokenHash === candidateHash
    ) {
      console.warn(`[Security Alert] Refresh token reuse detected for family ${existingSession.familyId}! Revoking family.`);
      await Session.updateMany(
        { familyId: existingSession.familyId },
        {
          $set: {
            isRevoked: true,
            revokedReason: 'Automatic revocation: Token family reuse detected',
          },
        }
      );
      throw new Error('Security violation: Refresh token reuse detected. Session terminated.');
    }
  }

  throw new Error('Invalid or expired refresh token.');
}

/**
 * Revokes an individual session.
 */
export async function revokeSession(sessionId, reason = 'User logout') {
  if (!sessionId) return;
  await Session.updateOne(
    { _id: sessionId },
    { $set: { isRevoked: true, revokedReason: reason } }
  );
}

/**
 * Revokes all sessions belonging to a specific principal.
 */
export async function revokePrincipalSessions(principalType, principalId, reason = 'Credential change') {
  if (!principalId) return;
  await Session.updateMany(
    { principalType, principalId, isRevoked: false },
    { $set: { isRevoked: true, revokedReason: reason } }
  );
}

/**
 * Revokes all sessions belonging to an entire agency (e.g. on suspension).
 */
export async function revokeAgencySessions(agencyId, reason = 'Agency suspension') {
  if (!agencyId) return;
  await Session.updateMany(
    { agencyId, isRevoked: false },
    { $set: { isRevoked: true, revokedReason: reason } }
  );
}

/**
 * Revokes all active sessions across the entire database.
 * Used during JWT_SECRET rotation or global emergency security incidents.
 *
 * Implements transaction-based revocation or a safe idempotent revoke-and-verify process
 * with majority write/read consistency. Post-verifies that exactly 0 active sessions remain
 * before declaring success. Fails closed on any error, timeout, or partial state.
 */
export async function revokeAllActiveSessions(reason = 'Global JWT Secret Rotation', options = {}) {
  const isProduction = process.env.NODE_ENV === 'production';
  let session = null;
  const useTransaction = options.useTransaction !== false && mongoose.connection && mongoose.connection.readyState === 1;

  if (useTransaction) {
    try {
      session = await mongoose.startSession();
      session.startTransaction({
        readConcern: { level: 'majority' },
        writeConcern: { w: 'majority', j: true },
      });
    } catch (txErr) {
      if (isProduction || options.enforceTransaction) {
        throw new Error(
          `[SessionService Error] Multi-document transaction failed to start for session revocation: ${txErr.message}. Aborting to protect session security.`
        );
      }
      // Non-production test fallback
      session = null;
    }
  }

  const sessionOpts = session ? { session } : {};
  const writeOpts = session ? { session } : { writeConcern: { w: 'majority', j: true } };

  try {
    const result = await Session.updateMany(
      { isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedReason: reason,
          revokedAt: new Date(),
        },
      },
      writeOpts
    );

    // Strict Verification: confirm zero unrevoked active sessions remain using majority read consistency
    const remainingActive = await Session.countDocuments({ isRevoked: false }, sessionOpts);

    if (remainingActive > 0) {
      throw new Error(
        `[SessionService Security Error] Post-revocation verification failed: ${remainingActive} active sessions remain. Aborting rotation.`
      );
    }

    if (session && session.inTransaction()) {
      await session.commitTransaction();
    }

    return {
      success: true,
      modifiedCount: result.modifiedCount || 0,
      remainingActive: 0,
    };
  } catch (err) {
    if (session && session.inTransaction()) {
      await session.abortTransaction();
    }
    console.error('[SessionService Fatal] Session revocation aborted:', err.message);
    throw err;
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}
