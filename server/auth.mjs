import crypto from 'node:crypto';
import { mapCustomerRow, mapStaffRow } from './db.mjs';

export const SESSION_COOKIE_NAME = 'geppetto_session';
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const PBKDF2_ITERATIONS = 600000;

export function hashPassword(plainText) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(plainText, salt, PBKDF2_ITERATIONS, 32, 'sha256');
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${salt.toString('base64')}$${derived.toString('base64')}`;
}

export function verifyPassword(plainText, storedHash) {
  if (typeof storedHash !== 'string' || typeof plainText !== 'string') {
    return false;
  }

  if (storedHash.startsWith('pbkdf2_sha256$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return false;
    const [, iterStr, saltB64, hashB64] = parts;
    const iterations = Number(iterStr);
    if (!Number.isInteger(iterations) || iterations <= 0 || !saltB64 || !hashB64) {
      return false;
    }
    try {
      const saltBuf = Buffer.from(saltB64, 'base64');
      const expectedBuf = Buffer.from(hashB64, 'base64');
      if (saltBuf.length === 0 || expectedBuf.length === 0) return false;
      const actualBuf = crypto.pbkdf2Sync(plainText, saltBuf, iterations, expectedBuf.length, 'sha256');
      if (expectedBuf.length !== actualBuf.length) return false;
      return crypto.timingSafeEqual(expectedBuf, actualBuf);
    } catch {
      return false;
    }
  }

  if (storedHash.startsWith('scrypt$')) {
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

  return false;
}

function toMysqlDatetime(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export async function createSession(pool, { accountType, accountId, role }) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000);
  await pool.execute(
    `INSERT INTO Sessions (token, account_type, account_id, role, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [token, accountType, accountId, role, toMysqlDatetime(now), toMysqlDatetime(expires)]
  );
  return token;
}

export async function deleteSession(pool, token) {
  if (!token) return;
  await pool.execute('DELETE FROM Sessions WHERE token = ?', [token]);
}

export async function deleteAccountSessions(connOrPool, accountType, accountId) {
  await connOrPool.execute('DELETE FROM Sessions WHERE account_type = ? AND account_id = ?', [
    accountType,
    accountId,
  ]);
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

export async function getSessionFromRequest(pool, req) {
  const cookies = parseCookies(req.headers?.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const [rows] = await pool.execute(
    'SELECT token, account_type, account_id, role, expires_at FROM Sessions WHERE token = ?',
    [token]
  );
  const row = rows[0];
  if (!row) return null;

  const expiresDate = new Date(row.expires_at);
  if (Number.isNaN(expiresDate.getTime()) || expiresDate <= new Date()) {
    await deleteSession(pool, token);
    return null;
  }

  if (row.account_type === 'CUSTOMER') {
    const [custRows] = await pool.execute(
      `SELECT c.customer_id, c.full_name, c.email,
              cp.phone, cp.default_address, cp.created_at
       FROM Customers c
       LEFT JOIN CustomerProfiles cp ON cp.customer_id = c.customer_id
       WHERE c.customer_id = ?`,
      [row.account_id]
    );
    const customerRow = custRows[0];
    if (!customerRow) {
      await deleteSession(pool, token);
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
    const [staffRows] = await pool.execute(
      'SELECT staff_id, full_name, email, role, created_at FROM StaffUsers WHERE staff_id = ?',
      [row.account_id]
    );
    const staffRow = staffRows[0];
    if (!staffRow) {
      await deleteSession(pool, token);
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

  await deleteSession(pool, token);
  return null;
}

export function buildSessionCookie(token) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export function buildClearSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}
