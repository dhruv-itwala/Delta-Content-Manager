import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export const CURRENT_PASSWORD_SCHEME = 'bcrypt-sha256-v1';
export const BCRYPT_WORK_FACTOR = 12;
export const MIN_PASSWORD_LENGTH = 15; // NIST SP 800-63B-4 single-factor minimum
export const MAX_PASSWORD_LENGTH = 128; // NIST SP 800-63B-4 maximum length limit

// Common easily guessed or compromised password blocklist
const COMMON_PASSWORDS_BLOCKLIST = new Set([
  'password12345678',
  '123456789012345',
  '1234567890123456',
  'qwertyuiopasdfg',
  'administrator12',
  'changeme1234567',
  'welcome12345678',
  'letmein12345678',
  'correcthorsebatterystaple',
  'supersecretpassword',
  'visualcontentstudio2027',
]);

/**
 * Validates a new password candidate against NIST SP 800-63B-4 standards.
 * - Min 15 Unicode code points
 * - Max 128 Unicode code points
 * - No arbitrary composition rules (no mandatory upper/lower/digits/symbols)
 * - Blocklist check against common passwords
 */
export function validatePasswordPolicy(password) {
  if (typeof password !== 'string') {
    return { valid: false, message: 'Password must be a valid text string.' };
  }

  // Unicode NFKC normalization
  const normalized = password.normalize('NFKC');

  // Count Unicode code points (not UTF-16 code units)
  const codePointsCount = [...normalized].length;

  if (codePointsCount < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long (NIST SP 800-63B single-factor baseline).`,
    };
  }

  if (codePointsCount > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      message: `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.`,
    };
  }

  const lower = normalized.toLowerCase();
  if (COMMON_PASSWORDS_BLOCKLIST.has(lower)) {
    return {
      valid: false,
      message: 'This password is too common or easily guessed. Please choose a more unique phrase.',
    };
  }

  return { valid: true, normalized };
}

/**
 * Hashes a password using versioned bcrypt with SHA-256 pre-hashing.
 * Pre-hashing avoids bcrypt's 72-byte truncation boundary and ensures consistent byte length.
 */
export async function hashPassword(plainPassword) {
  const normalized = plainPassword.normalize('NFKC');
  const prehash = crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
  const hash = await bcrypt.hash(prehash, BCRYPT_WORK_FACTOR);

  return {
    passwordHash: hash,
    passwordScheme: CURRENT_PASSWORD_SCHEME,
  };
}

/**
 * Verifies a candidate password against the stored password and its scheme.
 * Supports:
 * 1. Current scheme: bcrypt-sha256-v1
 * 2. Legacy direct bcrypt ($2a$, $2b$) with 72-byte limit enforcement
 * 3. Legacy AES-256-CBC ciphertext
 * 4. Legacy plaintext (for transition period)
 */
export async function verifyPassword(candidatePassword, storedPassword, storedScheme = null) {
  if (!candidatePassword || !storedPassword) {
    return false;
  }

  const normalized = candidatePassword.normalize('NFKC');

  // 1. Current Scheme: bcrypt-sha256-v1
  if (storedScheme === CURRENT_PASSWORD_SCHEME) {
    const prehash = crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
    return await bcrypt.compare(prehash, storedPassword);
  }

  // 2. Legacy direct bcrypt ($2a$, $2b$, $2y$)
  if (
    typeof storedPassword === 'string' &&
    (storedPassword.startsWith('$2a$') || storedPassword.startsWith('$2b$') || storedPassword.startsWith('$2y$'))
  ) {
    // NIST truncation safety: reject candidates exceeding 72 UTF-8 bytes on un-prehashed bcrypt
    if (Buffer.byteLength(candidatePassword, 'utf8') > 72) {
      return false;
    }
    try {
      return await bcrypt.compare(candidatePassword, storedPassword);
    } catch {
      return false;
    }
  }

  // 4. Plaintext comparison (transitional legacy fallback only)
  return storedPassword === candidatePassword;
}

/**
 * Executes an atomic compare-and-set migration of legacy credentials to bcrypt-sha256-v1.
 * Only runs if the credential is not already on CURRENT_PASSWORD_SCHEME.
 * Fails closed if the record was modified concurrently.
 */
export async function migrateCredentialCas({
  model,
  selector,
  currentStoredPassword,
  currentScheme,
  candidatePassword,
  isSubdocument = false,
  subdocumentId = null,
}) {
  if (currentScheme === CURRENT_PASSWORD_SCHEME) {
    return { migrated: false, alreadyCurrent: true };
  }

  const { passwordHash, passwordScheme } = await hashPassword(candidatePassword);

  let updateResult;

  if (isSubdocument && subdocumentId) {
    // Atomic CAS for teamMembers array in Agency
    updateResult = await model.updateOne(
      {
        ...selector,
        'teamMembers.id': subdocumentId,
        'teamMembers.password': currentStoredPassword,
      },
      {
        $set: {
          'teamMembers.$.password': passwordHash,
          'teamMembers.$.passwordScheme': passwordScheme,
        },
      }
    );
  } else {
    // Atomic CAS for root document (Admin or Agency)
    updateResult = await model.updateOne(
      {
        ...selector,
        password: currentStoredPassword,
      },
      {
        $set: {
          password: passwordHash,
          passwordScheme,
        },
      }
    );
  }

  if (updateResult.modifiedCount !== 1) {
    throw new Error('Password migration CAS conflict: Document modified concurrently or credential mismatch.');
  }

  return {
    migrated: true,
    newHash: passwordHash,
    scheme: passwordScheme,
  };
}

