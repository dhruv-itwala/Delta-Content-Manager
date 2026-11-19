import { encrypt, decrypt } from 'delta-encrypt-decrypt';
import dotenv from 'dotenv';
dotenv.config();

// Ensure 32-character encryption key for AES-256-CBC
const MASTER_KEY =
  (process.env.DELTA_ENCRYPTION_KEY && process.env.DELTA_ENCRYPTION_KEY.length === 32)
    ? process.env.DELTA_ENCRYPTION_KEY
    : 'Delta_Vault_SecretKey_2026_Prod!';

/**
 * Checks if a string is already encrypted in IV:Cipher format
 */
export const isEncrypted = (val) => {
  if (typeof val !== 'string') return false;
  const clean = val.trim().replace(/^["']|["']$/g, '');
  return /^[0-9a-fA-F]{32}:[0-9a-fA-F]+$/.test(clean);
};

/**
 * Encrypt a plain string (passwords, tokens, api keys)
 */
export const encryptString = (text, key = MASTER_KEY) => {
  if (!text) return text;
  const str = String(text);
  if (isEncrypted(str)) return str; // Already encrypted
  return encrypt(str, key);
};

/**
 * Decrypt an AES-256-CBC string back to plain text
 */
export const decryptString = (cipherText, key = MASTER_KEY) => {
  if (!cipherText) return cipherText;
  const clean = typeof cipherText === 'string' ? cipherText.trim().replace(/^["']|["']$/g, '') : cipherText;
  if (!isEncrypted(clean)) return cipherText;
  try {
    return decrypt(clean, key);
  } catch (err) {
    console.warn('[Encryption Warning] Decryption failed, returning raw string:', err.message);
    return cipherText;
  }
};

/**
 * Encrypt any JSON object or nested configuration
 */
export const encryptJson = (obj, key = MASTER_KEY) => {
  if (!obj) return obj;
  try {
    const jsonStr = typeof obj === 'string' ? obj : JSON.stringify(obj);
    return encryptString(jsonStr, key);
  } catch (err) {
    console.error('[Encryption Error] Failed to encrypt JSON:', err);
    return obj;
  }
};

/**
 * Decrypt an encrypted JSON cipher back to object
 */
export const decryptJson = (cipherText, key = MASTER_KEY) => {
  if (!cipherText) return cipherText;
  try {
    const raw = decryptString(cipherText, key);
    return JSON.parse(raw);
  } catch {
    return decryptString(cipherText, key);
  }
};

export default {
  encryptString,
  decryptString,
  encryptJson,
  decryptJson,
  isEncrypted,
};

