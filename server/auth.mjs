import crypto from 'node:crypto';
import { mapCustomerRow, mapStaffRow } from './db.mjs';

export const SESSION_COOKIE_NAME = 'geppetto_session';
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function hashPassword(plainText) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainText, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plainText, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.startsWith('scrypt$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;

  try {
    const expectedBuf = Buffer.from(hexDigest, 'hex');
    const actualBuf = crypto.scryptSync(plainText, salt, expectedBuf.length);
    if (expectedBuf.length !== actualBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

export function createSession(db, { accountType, accountId, role }) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000);
  db.prepare(`
    INSERT INTO sessions (token, account_type, account_id, role, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(token, accountType, accountId, role, now.toISOString(), expires.toISOString());
  return token;
}

export function deleteSession(db, token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function deleteAccountSessions(db, accountType, accountId) {
  db.prepare('DELETE FROM sessions WHERE account_type = ? AND account_id = ?').run(
    accountType,
    accountId
  );
}

export function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function getSessionFromRequest(db, req) {
  const cookies = parseCookies(req.headers?.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const row = db
    .prepare('SELECT token, account_type, account_id, role, expires_at FROM sessions WHERE token = ?')
    .get(token);

  if (!row) return null;

  if (Number.isNaN(new Date(row.expires_at).getTime()) || new Date(row.expires_at) <= new Date()) {
    deleteSession(db, token);
    return null;
  }

  if (row.account_type === 'CUSTOMER') {
    const customerRow = db
      .prepare('SELECT customer_id, full_name, email, phone, default_address, created_at FROM customers WHERE customer_id = ?')
      .get(row.account_id);
    if (!customerRow) {
      deleteSession(db, token);
      return null;
    }
    return {
      token,
      accountType: 'CUSTOMER',
      accountId: customerRow.customer_id,
      role: 'CUSTOMER',
      customer: mapCustomerRow(customerRow),
    };
  }

  if (row.account_type === 'STAFF') {
    const staffRow = db
      .prepare('SELECT staff_id, full_name, email, role, created_at FROM staff_users WHERE staff_id = ?')
      .get(row.account_id);
    if (!staffRow) {
      deleteSession(db, token);
      return null;
    }
    return {
      token,
      accountType: 'STAFF',
      accountId: staffRow.staff_id,
      role: staffRow.role,
      staff: mapStaffRow(staffRow),
    };
  }

  deleteSession(db, token);
  return null;
}

export function buildSessionCookie(token) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export function buildClearSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}
