import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  createSession,
  deleteAccountSessions,
  deleteSession,
  getSessionFromRequest,
  hashPassword,
  verifyPassword,
} from './auth.mjs';
import {
  DEFAULT_DB_PATH,
  initDatabase,
  mapCustomerRow,
  mapOptionRow,
  mapProductRow,
  mapStaffRow,
} from './db.mjs';
import {
  calculateFifoMaterialCost,
  calculateOrderFinancials,
  calculateQuotationPricing,
  canAcceptQuotation,
  canCancelOrder,
  canDispatchOrder,
  canMoveToReadyForDelivery,
  evaluateProductionReadiness,
  QUOTATION_VALIDITY_DAYS,
  roundCurrency,
  STAFF_ROLES,
  validateBomInput,
  validateCustomizationOptionInput,
  validateMaterialStockInput,
  validateProductInput,
  validateRefundAmount,
  validateRestockInput,
  validateShipmentInput,
} from './rules.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DIST_DIR = path.resolve(__dirname, '..', 'dist');
const MAX_BODY_BYTES = 1024 * 1024;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds size limit.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new HttpError(400, 'INVALID_JSON', 'Request body must be a JSON object.'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new HttpError(400, 'INVALID_JSON', 'Malformed JSON request body.'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function runTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

function requireSession(session) {
  if (!session) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required.');
  }
  return session;
}

function requireCustomer(session) {
  requireSession(session);
  if (session.accountType !== 'CUSTOMER') {
    throw new HttpError(403, 'FORBIDDEN', 'Customer account required.');
  }
  return session;
}

function requireStaffRoles(session, allowedRoles) {
  requireSession(session);
  if (session.accountType !== 'STAFF' || !allowedRoles.includes(session.role)) {
    throw new HttpError(403, 'FORBIDDEN', 'You do not have permission for this action.');
  }
  return session;
}

function parseIntParam(raw, label = 'ID') {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new HttpError(400, 'INVALID_INPUT', `Invalid ${label}.`);
  }
  return num;
}

function getQuotationPricingFromDb(db, quotation) {
  const productRow = db
    .prepare('SELECT * FROM products WHERE product_id = ?')
    .get(quotation.product_id);
  if (!productRow) {
    throw new HttpError(404, 'NOT_FOUND', 'Linked product not found.');
  }
  const optionRows = db
    .prepare(`
      SELECT co.*
      FROM quotation_options qo
      JOIN customization_options co ON co.option_id = qo.option_id
      WHERE qo.quotation_id = ?
    `)
    .all(quotation.quotation_id);
  return {
    product: mapProductRow(productRow),
    options: optionRows.map(mapOptionRow),
    pricing: calculateQuotationPricing(productRow.base_price, optionRows, quotation.delivery_fee),
  };
}

function buildBootstrapPayload(db, session) {
  const staffCount = db.prepare('SELECT COUNT(*) AS count FROM staff_users').get().count;
  const setupRequired = staffCount === 0;

  const products = db
    .prepare('SELECT * FROM products ORDER BY product_id ASC')
    .all()
    .map(mapProductRow);
  const customizationOptions = db
    .prepare('SELECT * FROM customization_options ORDER BY option_id ASC')
    .all()
    .map(mapOptionRow);

  if (!session) {
    return {
      setupRequired,
      session: null,
      db: {
        customers: [],
        staffUsers: [],
        products,
        customizationOptions,
        quotations: [],
        quotationOptions: [],
        orders: [],
        orderStatusHistory: [],
        payments: [],
        qualityInspections: [],
        materials: [],
        shipments: [],
        productMaterials: [],
      },
    };
  }

  if (session.accountType === 'CUSTOMER') {
    const cid = session.accountId;
    const quotations = db
      .prepare('SELECT * FROM quotations WHERE customer_id = ? ORDER BY quotation_id DESC')
      .all(cid);
    const quotationOptions = db
      .prepare(`
        SELECT qo.quotation_id, qo.option_id
        FROM quotation_options qo
        JOIN quotations q ON q.quotation_id = qo.quotation_id
        WHERE q.customer_id = ?
      `)
      .all(cid);
    const orders = db
      .prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY order_id DESC')
      .all(cid);
    const orderStatusHistory = db
      .prepare(`
        SELECT osh.*
        FROM order_status_history osh
        JOIN orders o ON o.order_id = osh.order_id
        WHERE o.customer_id = ?
        ORDER BY osh.history_id ASC
      `)
      .all(cid);
    const payments = db
      .prepare(`
        SELECT p.*
        FROM payments p
        JOIN orders o ON o.order_id = p.order_id
        WHERE o.customer_id = ?
        ORDER BY p.payment_id DESC
      `)
      .all(cid);
    const qualityInspections = db
      .prepare(`
        SELECT qi.*
        FROM quality_inspections qi
        JOIN orders o ON o.order_id = qi.order_id
        WHERE o.customer_id = ?
        ORDER BY qi.inspection_id DESC
      `)
      .all(cid);

    return {
      setupRequired,
      session: { kind: 'CUSTOMER', customer: session.customer },
      db: {
        customers: [session.customer],
        staffUsers: [],
        products,
        customizationOptions,
        quotations,
        quotationOptions,
        orders,
        orderStatusHistory,
        payments,
        qualityInspections,
        materials: [],
        shipments: [],
        productMaterials: [],
      },
    };
  }

  // STAFF session
  const customers = db
    .prepare(
      'SELECT customer_id, full_name, email, phone, default_address, created_at FROM customers ORDER BY customer_id ASC'
    )
    .all()
    .map(mapCustomerRow);
  const staffUsers =
    session.role === 'ADMIN'
      ? db
          .prepare('SELECT staff_id, full_name, email, role, created_at FROM staff_users ORDER BY staff_id ASC')
          .all()
          .map(mapStaffRow)
      : [];
  const quotations = db.prepare('SELECT * FROM quotations ORDER BY quotation_id DESC').all();
  const quotationOptions = db.prepare('SELECT * FROM quotation_options').all();
  const orders = db.prepare('SELECT * FROM orders ORDER BY order_id DESC').all();
  const orderStatusHistory = db
    .prepare('SELECT * FROM order_status_history ORDER BY history_id ASC')
    .all();
  const payments = db.prepare('SELECT * FROM payments ORDER BY payment_id DESC').all();
  const qualityInspections = db
    .prepare('SELECT * FROM quality_inspections ORDER BY inspection_id DESC')
    .all();
  const materials = db.prepare('SELECT * FROM materials ORDER BY material_id ASC').all();
  const shipments = db
    .prepare('SELECT * FROM shipments ORDER BY received_at ASC, shipment_id ASC')
    .all();
  const productMaterials = db.prepare('SELECT * FROM product_materials').all();

  return {
    setupRequired,
    session: { kind: 'STAFF', staff: session.staff },
    db: {
      customers,
      staffUsers,
      products,
      customizationOptions,
      quotations,
      quotationOptions,
      orders,
      orderStatusHistory,
      payments,
      qualityInspections,
      materials,
      shipments,
      productMaterials,
    },
  };
}

function serveStaticFile(req, res, distDir) {
  const urlPath = (req.url || '/').split('?')[0];
  let relativePath = '/';
  try {
    relativePath = decodeURIComponent(urlPath);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  const resolvedDist = path.resolve(distDir);
  if (!fs.existsSync(resolvedDist)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend build not found. Run vite build first.');
    return;
  }

  const cleanRel = relativePath.replace(/^\/+/, '');
  let targetPath = path.resolve(resolvedDist, cleanRel || 'index.html');

  // Path traversal protection
  if (targetPath !== resolvedDist && !targetPath.startsWith(resolvedDist + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
    targetPath = path.resolve(resolvedDist, 'index.html');
  }

  if (!fs.existsSync(targetPath)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  fs.createReadStream(targetPath).pipe(res);
}

export function createAppServer({ dbPath = DEFAULT_DB_PATH, distDir = DEFAULT_DIST_DIR } = {}) {
  const db = initDatabase(dbPath);

  const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0];

    if (!pathname.startsWith('/api/')) {
      if (method === 'GET' || method === 'HEAD') {
        serveStaticFile(req, res, distDir);
      } else {
        res.writeHead(405);
        res.end('Method Not Allowed');
      }
      return;
    }

    try {
      const session = getSessionFromRequest(db, req);

      // Health check
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { ok: true });
        return;
      }

      // Bootstrap state
      if (method === 'GET' && pathname === '/api/bootstrap') {
        sendJson(res, 200, buildBootstrapPayload(db, session));
        return;
      }

      // Customer Register
      if (method === 'POST' && pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        const fullName = String(body.fullName ?? '').trim();
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        const phone = body.phone ? String(body.phone).trim() : null;
        const defaultAddress = body.defaultAddress ? String(body.defaultAddress).trim() : null;

        if (!fullName) {
          throw new HttpError(400, 'NAME_REQUIRED', 'Full name is required.');
        }
        if (!email || !EMAIL_REGEX.test(email)) {
          throw new HttpError(400, 'INVALID_EMAIL', 'Please enter a valid email address.');
        }
        if (password.length < 6) {
          throw new HttpError(400, 'PASSWORD_TOO_SHORT', 'Password must be at least 6 characters.');
        }

        const existing = db
          .prepare('SELECT customer_id FROM customers WHERE email = ?')
          .get(email);
        if (existing) {
          throw new HttpError(409, 'EMAIL_EXISTS', 'This email address is already registered.');
        }

        const pwHash = hashPassword(password);
        const nowIso = new Date().toISOString();
        const info = db
          .prepare(`
            INSERT INTO customers (full_name, email, password_hash, phone, default_address, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `)
          .run(fullName, email, pwHash, phone || null, defaultAddress || null, nowIso);
        const customerId = Number(info.lastInsertRowid);

        const token = createSession(db, {
          accountType: 'CUSTOMER',
          accountId: customerId,
          role: 'CUSTOMER',
        });

        const customer = mapCustomerRow(
          db
            .prepare(
              'SELECT customer_id, full_name, email, phone, default_address, created_at FROM customers WHERE customer_id = ?'
            )
            .get(customerId)
        );
        sendJson(
          res,
          201,
          { ok: true, id: customerId, customer },
          { 'Set-Cookie': buildSessionCookie(token) }
        );
        return;
      }

      // Customer Login
      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        if (!email || !password) {
          throw new HttpError(400, 'CREDENTIALS_REQUIRED', 'Email and password are required.');
        }
        const row = db.prepare('SELECT * FROM customers WHERE email = ?').get(email);
        if (!row || !verifyPassword(password, row.password_hash)) {
          throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
        }
        const token = createSession(db, {
          accountType: 'CUSTOMER',
          accountId: row.customer_id,
          role: 'CUSTOMER',
        });
        sendJson(
          res,
          200,
          { ok: true, id: row.customer_id, customer: mapCustomerRow(row) },
          { 'Set-Cookie': buildSessionCookie(token) }
        );
        return;
      }

      // Logout
      if (method === 'POST' && pathname === '/api/auth/logout') {
        if (session?.token) {
          deleteSession(db, session.token);
        }
        sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildClearSessionCookie() });
        return;
      }

      // Customer Profile Update
      if (method === 'PATCH' && pathname === '/api/auth/profile') {
        const custSession = requireCustomer(session);
        const body = await readJsonBody(req);
        const fullName = String(body.fullName ?? '').trim();
        const phone = body.phone !== undefined ? (String(body.phone).trim() || null) : undefined;
        const defaultAddress =
          body.defaultAddress !== undefined
            ? String(body.defaultAddress).trim() || null
            : undefined;
        const newPassword = body.newPassword ? String(body.newPassword) : '';
        const currentPassword = body.currentPassword ? String(body.currentPassword) : '';

        if (!fullName) {
          throw new HttpError(400, 'NAME_REQUIRED', 'Full name cannot be empty.');
        }

        const existingRow = db
          .prepare('SELECT * FROM customers WHERE customer_id = ?')
          .get(custSession.accountId);
        if (!existingRow) {
          throw new HttpError(404, 'NOT_FOUND', 'Customer record not found.');
        }

        let nextHash = existingRow.password_hash;
        if (newPassword.length > 0) {
          if (!currentPassword) {
            throw new HttpError(
              400,
              'CURRENT_PASSWORD_REQUIRED',
              'Current password is required to set a new password.'
            );
          }
          if (!verifyPassword(currentPassword, existingRow.password_hash)) {
            throw new HttpError(
              400,
              'INVALID_CURRENT_PASSWORD',
              'Current password is incorrect.'
            );
          }
          if (newPassword.length < 6) {
            throw new HttpError(
              400,
              'PASSWORD_TOO_SHORT',
              'New password must be at least 6 characters.'
            );
          }
          nextHash = hashPassword(newPassword);
        }

        db.prepare(`
          UPDATE customers
          SET full_name = ?,
              phone = ?,
              default_address = ?,
              password_hash = ?
          WHERE customer_id = ?
        `).run(
          fullName,
          phone !== undefined ? phone : existingRow.phone,
          defaultAddress !== undefined ? defaultAddress : existingRow.default_address,
          nextHash,
          custSession.accountId
        );

        const updated = mapCustomerRow(
          db
            .prepare(
              'SELECT customer_id, full_name, email, phone, default_address, created_at FROM customers WHERE customer_id = ?'
            )
            .get(custSession.accountId)
        );
        sendJson(res, 200, { ok: true, customer: updated });
        return;
      }

      // Customer Delete Own Account (ON DELETE RESTRICT)
      if (method === 'DELETE' && pathname === '/api/auth/account') {
        const custSession = requireCustomer(session);
        const cid = custSession.accountId;

        const qCount = db
          .prepare('SELECT COUNT(*) AS count FROM quotations WHERE customer_id = ?')
          .get(cid).count;
        const oCount = db
          .prepare('SELECT COUNT(*) AS count FROM orders WHERE customer_id = ?')
          .get(cid).count;

        if (qCount > 0 || oCount > 0) {
          throw new HttpError(
            409,
            'ACCOUNT_HAS_RECORDS',
            'Accounts with existing quotations or orders cannot be deleted.'
          );
        }

        runTransaction(db, () => {
          deleteAccountSessions(db, 'CUSTOMER', cid);
          db.prepare('DELETE FROM customers WHERE customer_id = ?').run(cid);
        });

        sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildClearSessionCookie() });
        return;
      }

      // Initial Store Owner / Admin Setup
      if (method === 'POST' && pathname === '/api/staff/setup') {
        const body = await readJsonBody(req);
        const fullName = String(body.fullName ?? '').trim();
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');

        if (!fullName) {
          throw new HttpError(400, 'NAME_REQUIRED', 'Full name is required.');
        }
        if (!email || !EMAIL_REGEX.test(email)) {
          throw new HttpError(400, 'INVALID_EMAIL', 'Please enter a valid email address.');
        }
        if (password.length < 6) {
          throw new HttpError(400, 'PASSWORD_TOO_SHORT', 'Password must be at least 6 characters.');
        }

        const { staff, token } = runTransaction(db, () => {
          const count = db.prepare('SELECT COUNT(*) AS count FROM staff_users').get().count;
          if (count > 0) {
            throw new HttpError(
              403,
              'SETUP_ALREADY_COMPLETE',
              'Initial store owner account has already been configured.'
            );
          }
          const nowIso = new Date().toISOString();
          const info = db
            .prepare(`
              INSERT INTO staff_users (full_name, email, password_hash, role, created_at)
              VALUES (?, ?, ?, 'ADMIN', ?)
            `)
            .run(fullName, email, hashPassword(password), nowIso);
          const staffId = Number(info.lastInsertRowid);
          const createdToken = createSession(db, {
            accountType: 'STAFF',
            accountId: staffId,
            role: 'ADMIN',
          });
          const staffRow = db
            .prepare('SELECT staff_id, full_name, email, role, created_at FROM staff_users WHERE staff_id = ?')
            .get(staffId);
          return { staff: mapStaffRow(staffRow), token: createdToken };
        });

        sendJson(
          res,
          201,
          { ok: true, id: staff.staff_id, staff },
          { 'Set-Cookie': buildSessionCookie(token) }
        );
        return;
      }

      // Staff Login
      if (method === 'POST' && pathname === '/api/staff/login') {
        const body = await readJsonBody(req);
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        if (!email || !password) {
          throw new HttpError(400, 'CREDENTIALS_REQUIRED', 'Email and password are required.');
        }
        const row = db.prepare('SELECT * FROM staff_users WHERE email = ?').get(email);
        if (!row || !verifyPassword(password, row.password_hash)) {
          throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid staff email or password.');
        }
        const token = createSession(db, {
          accountType: 'STAFF',
          accountId: row.staff_id,
          role: row.role,
        });
        sendJson(
          res,
          200,
          { ok: true, id: row.staff_id, staff: mapStaffRow(row) },
          { 'Set-Cookie': buildSessionCookie(token) }
        );
        return;
      }

      // Staff Quick / Access Code Login
      if (method === 'POST' && pathname === '/api/staff/access-login') {
        const body = await readJsonBody(req);
        const role = String(body.role ?? '').trim();
        const accessCode = body.accessCode !== undefined ? String(body.accessCode) : undefined;

        if (!['PRODUCTION_MANAGER', 'QUALITY_INSPECTOR', 'ACCOUNTANT', 'WAREHOUSE_OFFICER'].includes(role)) {
          throw new HttpError(400, 'INVALID_INPUT', 'Invalid staff role.');
        }

        if (accessCode !== undefined && accessCode !== 'geppetto2026') {
          throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid staff access code.');
        }

        const roleMeta = {
          PRODUCTION_MANAGER: { name: 'Üretim Yöneticisi', email: 'production@geppetto.workshop' },
          QUALITY_INSPECTOR: { name: 'Kalite Kontrol Uzmanı', email: 'qc@geppetto.workshop' },
          ACCOUNTANT: { name: 'Muhasebe Uzmanı', email: 'accountant@geppetto.workshop' },
          WAREHOUSE_OFFICER: { name: 'Depo Sorumlusu', email: 'warehouse@geppetto.workshop' },
        }[role];

        let staffRow = db.prepare('SELECT * FROM staff_users WHERE email = ?').get(roleMeta.email);
        if (!staffRow) {
          const info = db
            .prepare(`
              INSERT INTO staff_users (full_name, email, password_hash, role, created_at)
              VALUES (?, ?, ?, ?, ?)
            `)
            .run(roleMeta.name, roleMeta.email, hashPassword('geppetto2026'), role, new Date().toISOString());
          staffRow = db
            .prepare('SELECT * FROM staff_users WHERE staff_id = ?')
            .get(Number(info.lastInsertRowid));
        }

        const token = createSession(db, {
          accountType: 'STAFF',
          accountId: staffRow.staff_id,
          role: staffRow.role,
        });

        sendJson(
          res,
          200,
          { ok: true, id: staffRow.staff_id, staff: mapStaffRow(staffRow) },
          { 'Set-Cookie': buildSessionCookie(token) }
        );
        return;
      }

      // Admin: Create Staff User
      if (method === 'POST' && pathname === '/api/staff/users') {
        requireStaffRoles(session, ['ADMIN']);
        const body = await readJsonBody(req);
        const fullName = String(body.fullName ?? '').trim();
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        const role = String(body.role ?? '').trim();

        if (!fullName) {
          throw new HttpError(400, 'NAME_REQUIRED', 'Full name is required.');
        }
        if (!email || !EMAIL_REGEX.test(email)) {
          throw new HttpError(400, 'INVALID_EMAIL', 'Please enter a valid email address.');
        }
        if (password.length < 6) {
          throw new HttpError(400, 'PASSWORD_TOO_SHORT', 'Password must be at least 6 characters.');
        }
        if (!STAFF_ROLES.includes(role)) {
          throw new HttpError(400, 'INVALID_INPUT', 'Invalid staff role.');
        }

        const existing = db.prepare('SELECT staff_id FROM staff_users WHERE email = ?').get(email);
        if (existing) {
          throw new HttpError(409, 'EMAIL_EXISTS', 'A staff member with this email already exists.');
        }

        const nowIso = new Date().toISOString();
        const info = db
          .prepare(`
            INSERT INTO staff_users (full_name, email, password_hash, role, created_at)
            VALUES (?, ?, ?, ?, ?)
          `)
          .run(fullName, email, hashPassword(password), role, nowIso);
        const staffId = Number(info.lastInsertRowid);
        const staff = mapStaffRow(
          db
            .prepare('SELECT staff_id, full_name, email, role, created_at FROM staff_users WHERE staff_id = ?')
            .get(staffId)
        );
        sendJson(res, 201, { ok: true, id: staffId, staff });
        return;
      }

      // Admin: Delete Staff User
      const staffDeleteMatch = pathname.match(/^\/api\/staff\/users\/(\d+)$/);
      if (method === 'DELETE' && staffDeleteMatch) {
        const adminSession = requireStaffRoles(session, ['ADMIN']);
        const targetId = parseIntParam(staffDeleteMatch[1], 'staff ID');
        if (targetId === adminSession.accountId) {
          throw new HttpError(400, 'CANNOT_DELETE_SELF', 'You cannot remove your own active session account.');
        }

        const target = db.prepare('SELECT * FROM staff_users WHERE staff_id = ?').get(targetId);
        if (!target) {
          throw new HttpError(404, 'NOT_FOUND', 'Staff user not found.');
        }

        if (target.role === 'ADMIN') {
          const adminCount = db
            .prepare("SELECT COUNT(*) AS count FROM staff_users WHERE role = 'ADMIN'")
            .get().count;
          if (adminCount <= 1) {
            throw new HttpError(409, 'LAST_ADMIN_REQUIRED', 'At least one admin account must remain.');
          }
        }

        runTransaction(db, () => {
          deleteAccountSessions(db, 'STAFF', targetId);
          db.prepare('DELETE FROM staff_users WHERE staff_id = ?').run(targetId);
        });
        sendJson(res, 200, { ok: true });
        return;
      }

      // Customer: Request Quotation
      if (method === 'POST' && pathname === '/api/quotations') {
        const custSession = requireCustomer(session);
        const body = await readJsonBody(req);
        const productId = parseIntParam(body.productId, 'product ID');
        const rawOptionIds = Array.isArray(body.optionIds) ? body.optionIds : [];

        const product = db.prepare('SELECT * FROM products WHERE product_id = ?').get(productId);
        if (!product) {
          throw new HttpError(404, 'NOT_FOUND', 'Selected product was not found.');
        }

        const productOptRows = db
          .prepare('SELECT option_id FROM customization_options WHERE product_id = ?')
          .all(productId);
        const allowedOptSet = new Set(productOptRows.map((o) => o.option_id));
        const parsedOptionIds = rawOptionIds.map((x) => Number(x));
        if (parsedOptionIds.some((id) => !Number.isInteger(id) || !allowedOptSet.has(id))) {
          throw new HttpError(
            400,
            'INVALID_OPTION',
            'One or more selected customization options do not belong to this product.'
          );
        }
        const uniqueOptionIds = Array.from(new Set(parsedOptionIds));

        const now = new Date();
        const validUntil = new Date(now.getTime() + QUOTATION_VALIDITY_DAYS * 24 * 60 * 60 * 1000);

        const quotationId = runTransaction(db, () => {
          const bomRows = db
            .prepare('SELECT * FROM product_materials WHERE product_id = ?')
            .all(productId);
          const shipments = db
            .prepare('SELECT * FROM shipments WHERE qty_remaining > 0 ORDER BY received_at ASC, shipment_id ASC')
            .all();
          const materialCostSnapshot = calculateFifoMaterialCost(bomRows, shipments);

          const info = db
            .prepare(`
              INSERT INTO quotations (customer_id, product_id, revision_of, delivery_fee, material_cost_snapshot, status, issued_at, valid_until, accepted_at)
              VALUES (?, ?, NULL, ?, ?, 'ISSUED', ?, ?, NULL)
            `)
            .run(
              custSession.accountId,
              productId,
              product.default_delivery_fee,
              materialCostSnapshot,
              now.toISOString(),
              validUntil.toISOString()
            );
          const qId = Number(info.lastInsertRowid);
          const insOpt = db.prepare(
            'INSERT INTO quotation_options (quotation_id, option_id) VALUES (?, ?)'
          );
          for (const optId of uniqueOptionIds) {
            insOpt.run(qId, optId);
          }
          return qId;
        });

        sendJson(res, 201, { ok: true, id: quotationId });
        return;
      }

      // Customer: Accept Quotation -> Order
      const acceptMatch = pathname.match(/^\/api\/quotations\/(\d+)\/accept$/);
      if (method === 'POST' && acceptMatch) {
        const custSession = requireCustomer(session);
        const quotationId = parseIntParam(acceptMatch[1], 'quotation ID');
        const body = await readJsonBody(req);
        const deliveryAddress = String(body.deliveryAddress ?? '').trim();
        if (deliveryAddress.length < 8) {
          throw new HttpError(
            400,
            'ADDRESS_TOO_SHORT',
            'Please enter a complete delivery address (at least 8 characters).'
          );
        }

        const orderId = runTransaction(db, () => {
          const quotation = db
            .prepare('SELECT * FROM quotations WHERE quotation_id = ?')
            .get(quotationId);
          if (!quotation) {
            throw new HttpError(404, 'NOT_FOUND', 'Quotation not found.');
          }
          if (quotation.customer_id !== custSession.accountId) {
            throw new HttpError(403, 'FORBIDDEN', 'You can only accept your own quotations.');
          }
          const orders = db
            .prepare('SELECT * FROM orders WHERE quotation_id = ?')
            .all(quotationId);
          const check = canAcceptQuotation(quotation, orders);
          if (!check.allowed) {
            throw new HttpError(409, check.code, check.message);
          }

          const nowIso = new Date().toISOString();
          db.prepare(
            "UPDATE quotations SET status = 'ACCEPTED', accepted_at = ? WHERE quotation_id = ?"
          ).run(nowIso, quotationId);

          const orderInfo = db
            .prepare(`
              INSERT INTO orders (quotation_id, customer_id, delivery_address, status, created_at)
              VALUES (?, ?, ?, 'CONFIRMED', ?)
            `)
            .run(quotationId, custSession.accountId, deliveryAddress, nowIso);
          const newOrderId = Number(orderInfo.lastInsertRowid);

          db.prepare(`
            INSERT INTO order_status_history (order_id, status, changed_at, changed_by_role, note)
            VALUES (?, 'CONFIRMED', ?, 'CUSTOMER', ?)
          `).run(newOrderId, nowIso, `Quotation #Q-${quotationId} accepted by customer.`);

          return newOrderId;
        });

        sendJson(res, 201, { ok: true, id: orderId });
        return;
      }

      // Customer: Pay Deposit or Balance
      const payMatch = pathname.match(/^\/api\/orders\/(\d+)\/payments$/);
      if (method === 'POST' && payMatch) {
        const custSession = requireCustomer(session);
        const orderId = parseIntParam(payMatch[1], 'order ID');
        const body = await readJsonBody(req);
        const paymentType = body.paymentType;
        const paymentMethod = body.paymentMethod === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'CARD';
        const customNote = String(body.referenceNote ?? '').trim();

        if (paymentType !== 'DEPOSIT' && paymentType !== 'BALANCE') {
          throw new HttpError(400, 'INVALID_INPUT', 'Invalid payment type.');
        }

        const result = runTransaction(db, () => {
          const order = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(orderId);
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
          if (order.customer_id !== custSession.accountId) {
            throw new HttpError(403, 'FORBIDDEN', 'You can only pay for your own orders.');
          }
          if (order.status === 'CANCELLED') {
            throw new HttpError(409, 'ORDER_CANCELLED', 'Cannot pay for a cancelled order.');
          }

          const quotation = db
            .prepare('SELECT * FROM quotations WHERE quotation_id = ?')
            .get(order.quotation_id);
          if (!quotation) throw new HttpError(404, 'NOT_FOUND', 'Linked quotation not found.');

          const { pricing } = getQuotationPricingFromDb(db, quotation);
          const allPayments = db
            .prepare('SELECT * FROM payments WHERE order_id = ?')
            .all(orderId);
          const financials = calculateOrderFinancials(order, pricing, allPayments);

          let amount = 0;
          if (paymentType === 'DEPOSIT') {
            if (financials.isDepositSatisfied) {
              throw new HttpError(409, 'DEPOSIT_ALREADY_PAID', 'The 30% deposit has already been paid.');
            }
            amount = roundCurrency(Math.max(0, financials.requiredDeposit - financials.depositPaid));
          } else {
            if (!financials.isDepositSatisfied) {
              throw new HttpError(409, 'DEPOSIT_REQUIRED', 'Please pay the 30% deposit first.');
            }
            if (financials.isFullyPaid) {
              throw new HttpError(409, 'ALREADY_FULLY_PAID', 'Order balance is already $0.00.');
            }
            amount = financials.remainingBalance;
          }

          const txnCode = `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
          const methodTag = paymentMethod === 'BANK_TRANSFER' ? 'Bank Transfer' : 'Card';
          const referenceNote = customNote
            ? `${methodTag} (${txnCode}) — ${customNote}`
            : `${methodTag} (${txnCode})`;

          const info = db
            .prepare(`
              INSERT INTO payments (order_id, payment_type, amount, paid_at, reference_note)
              VALUES (?, ?, ?, ?, ?)
            `)
            .run(orderId, paymentType, amount, new Date().toISOString(), referenceNote);

          return { paymentId: Number(info.lastInsertRowid), amount, txnCode };
        });

        sendJson(res, 201, { ok: true, id: result.paymentId, amount: result.amount });
        return;
      }

      // Customer / Staff: View Orders (BR-07)
      if (method === 'GET' && pathname === '/api/orders') {
        const auth = requireSession(session);
        const orders =
          auth.accountType === 'CUSTOMER'
            ? db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY order_id DESC').all(auth.accountId)
            : db.prepare('SELECT * FROM orders ORDER BY order_id DESC').all();
        sendJson(res, 200, { ok: true, orders });
        return;
      }

      // Customer: Cancel Order (supports both POST /cancel and PATCH /cancel per report)
      const cancelMatch = pathname.match(/^\/api\/orders\/(\d+)\/cancel$/);
      if ((method === 'POST' || method === 'PATCH') && cancelMatch) {
        const custSession = requireCustomer(session);
        const orderId = parseIntParam(cancelMatch[1], 'order ID');

        runTransaction(db, () => {
          const order = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(orderId);
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
          if (order.customer_id !== custSession.accountId) {
            throw new HttpError(403, 'FORBIDDEN', 'You can only cancel your own orders.');
          }
          const optionCount = db
            .prepare('SELECT COUNT(*) AS count FROM quotation_options WHERE quotation_id = ?')
            .get(order.quotation_id).count;
          const check = canCancelOrder(order, optionCount);
          if (!check.allowed) {
            throw new HttpError(409, check.code, check.message);
          }

          const nowIso = new Date().toISOString();
          db.prepare("UPDATE orders SET status = 'CANCELLED' WHERE order_id = ?").run(orderId);
          db.prepare(`
            INSERT INTO order_status_history (order_id, status, changed_at, changed_by_role, note)
            VALUES (?, 'CANCELLED', ?, 'CUSTOMER', ?)
          `).run(orderId, nowIso, check.message);
        });

        sendJson(res, 200, { ok: true });
        return;
      }

      // Accountant / Admin: Create Design Revision (supports /revisions and /revise)
      const reviseMatch = pathname.match(/^\/api\/quotations\/(\d+)\/(?:revisions|revise)$/);
      if (method === 'POST' && reviseMatch) {
        requireStaffRoles(session, ['ADMIN', 'ACCOUNTANT']);
        const sourceId = parseIntParam(reviseMatch[1], 'quotation ID');
        const body = await readJsonBody(req);
        const rawOptionIds = Array.isArray(body.optionIds) ? body.optionIds : [];
        const deliveryFee = Number(body.deliveryFee);

        if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
          throw new HttpError(400, 'INVALID_INPUT', 'Delivery fee must be 0 or greater.');
        }

        const newQuotationId = runTransaction(db, () => {
          const source = db
            .prepare('SELECT * FROM quotations WHERE quotation_id = ?')
            .get(sourceId);
          if (!source) throw new HttpError(404, 'NOT_FOUND', 'Source quotation not found.');
          if (source.status === 'SUPERSEDED') {
            throw new HttpError(
              409,
              'ALREADY_SUPERSEDED',
              'Cannot revise an already superseded quotation.'
            );
          }

          const productOptRows = db
            .prepare('SELECT option_id FROM customization_options WHERE product_id = ?')
            .all(source.product_id);
          const allowedOptSet = new Set(productOptRows.map((o) => o.option_id));
          const uniqueOptionIds = Array.from(
            new Set(rawOptionIds.map((x) => Number(x)).filter((x) => allowedOptSet.has(x)))
          );

          const now = new Date();
          const validUntil = new Date(
            now.getTime() + QUOTATION_VALIDITY_DAYS * 24 * 60 * 60 * 1000
          );

          db.prepare("UPDATE quotations SET status = 'SUPERSEDED' WHERE quotation_id = ?").run(
            sourceId
          );

          const info = db
            .prepare(`
              INSERT INTO quotations (customer_id, product_id, revision_of, delivery_fee, status, issued_at, valid_until, accepted_at)
              VALUES (?, ?, ?, ?, 'ISSUED', ?, ?, NULL)
            `)
            .run(
              source.customer_id,
              source.product_id,
              sourceId,
              roundCurrency(deliveryFee),
              now.toISOString(),
              validUntil.toISOString()
            );
          const qId = Number(info.lastInsertRowid);
          const insOpt = db.prepare(
            'INSERT INTO quotation_options (quotation_id, option_id) VALUES (?, ?)'
          );
          for (const optId of uniqueOptionIds) {
            insOpt.run(qId, optId);
          }
          return qId;
        });

        sendJson(res, 201, { ok: true, id: newQuotationId });
        return;
      }

      // Accountant / Admin: Issue Refund (supports /refunds and /refund)
      const refundMatch = pathname.match(/^\/api\/orders\/(\d+)\/refunds?$/);
      if (method === 'POST' && refundMatch) {
        requireStaffRoles(session, ['ADMIN', 'ACCOUNTANT']);
        const orderId = parseIntParam(refundMatch[1], 'order ID');
        const body = await readJsonBody(req);
        const amount = Number(body.amount);
        const note = String(body.note ?? '').trim() || 'Cancellation refund issued by Accountant';

        const paymentId = runTransaction(db, () => {
          const order = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(orderId);
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
          if (order.status !== 'CANCELLED') {
            throw new HttpError(
              409,
              'REFUND_REQUIRES_CANCELLED',
              'Refunds can only be issued for cancelled orders.'
            );
          }
          const quotation = db
            .prepare('SELECT * FROM quotations WHERE quotation_id = ?')
            .get(order.quotation_id);
          if (!quotation) throw new HttpError(404, 'NOT_FOUND', 'Linked quotation not found.');

          const { pricing } = getQuotationPricingFromDb(db, quotation);
          const orderPayments = db.prepare('SELECT * FROM payments WHERE order_id = ?').all(orderId);
          const financials = calculateOrderFinancials(order, pricing, orderPayments);

          const err = validateRefundAmount(amount, financials.refundableAmount);
          if (err) {
            throw new HttpError(400, err.code, err.message);
          }

          const info = db
            .prepare(`
              INSERT INTO payments (order_id, payment_type, amount, paid_at, reference_note)
              VALUES (?, 'REFUND', ?, ?, ?)
            `)
            .run(orderId, roundCurrency(amount), new Date().toISOString(), note);
          return Number(info.lastInsertRowid);
        });

        sendJson(res, 201, { ok: true, id: paymentId });
        return;
      }

      // Production / QC / Admin: Order Status Transition (supports POST /transition and PATCH /status)
      const transitionMatch = pathname.match(/^\/api\/orders\/(\d+)\/(?:transition|status)$/);
      if ((method === 'POST' || method === 'PATCH') && transitionMatch) {
        const staffSession = requireStaffRoles(session, [
          'ADMIN',
          'PRODUCTION_MANAGER',
          'QUALITY_INSPECTOR',
        ]);
        const orderId = parseIntParam(transitionMatch[1], 'order ID');
        const body = await readJsonBody(req);
        const targetStatus = String(body.targetStatus ?? '').trim();
        const note = String(body.note ?? '').trim();

        runTransaction(db, () => {
          const order = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(orderId);
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');

          // Role authorization per transition
          if (staffSession.role === 'QUALITY_INSPECTOR') {
            if (!(order.status === 'QUALITY_CHECK' && targetStatus === 'READY_FOR_DELIVERY')) {
              throw new HttpError(
                403,
                'FORBIDDEN',
                'Quality Inspectors may only release QUALITY_CHECK orders to READY_FOR_DELIVERY.'
              );
            }
          }

          const quotation = db
            .prepare('SELECT * FROM quotations WHERE quotation_id = ?')
            .get(order.quotation_id);
          if (!quotation) throw new HttpError(404, 'NOT_FOUND', 'Linked quotation not found.');

          const { pricing } = getQuotationPricingFromDb(db, quotation);
          const orderPayments = db.prepare('SELECT * FROM payments WHERE order_id = ?').all(orderId);
          const financials = calculateOrderFinancials(order, pricing, orderPayments);
          const bomRows = db
            .prepare('SELECT * FROM product_materials WHERE product_id = ?')
            .all(quotation.product_id);
          const materials = db.prepare('SELECT * FROM materials').all();

          if (order.status === 'CONFIRMED' && targetStatus === 'IN_PRODUCTION') {
            const readiness = evaluateProductionReadiness(order, financials, bomRows, materials);
            if (!readiness.canStart) {
              throw new HttpError(
                409,
                readiness.blockingCode || 'PRODUCTION_BLOCKED',
                readiness.blockingReasons.join(' ')
              );
            }
            const updMat = db.prepare(
              'UPDATE materials SET qty_on_hand = ? WHERE material_id = ?'
            );
            const updShip = db.prepare(
              'UPDATE shipments SET qty_remaining = ? WHERE shipment_id = ?'
            );
            const getMatShipments = db.prepare(
              'SELECT * FROM shipments WHERE material_id = ? AND qty_remaining > 0 ORDER BY received_at ASC, shipment_id ASC'
            );

            for (const bom of bomRows) {
              // Deduct from oldest shipments first (FIFO)
              let toDeduct = bom.qty_required;
              const batches = getMatShipments.all(bom.material_id);
              for (const batch of batches) {
                if (toDeduct <= 0) break;
                const take = Math.min(toDeduct, batch.qty_remaining);
                updShip.run(roundCurrency(batch.qty_remaining - take), batch.shipment_id);
                toDeduct = roundCurrency(toDeduct - take);
              }

              const mat = materials.find((m) => m.material_id === bom.material_id);
              if (mat) {
                const nextQty = Math.max(0, roundCurrency(mat.qty_on_hand - bom.qty_required));
                updMat.run(nextQty, mat.material_id);
              }
            }
          } else if (order.status === 'IN_PRODUCTION' && targetStatus === 'QUALITY_CHECK') {
            // Valid transition
          } else if (order.status === 'QUALITY_CHECK' && targetStatus === 'READY_FOR_DELIVERY') {
            const inspections = db
              .prepare('SELECT * FROM quality_inspections WHERE order_id = ?')
              .all(orderId);
            const history = db
              .prepare('SELECT * FROM order_status_history WHERE order_id = ?')
              .all(orderId);
            const qcCheck = canMoveToReadyForDelivery(order, inspections, history);
            if (!qcCheck.allowed) {
              throw new HttpError(409, qcCheck.code, qcCheck.message);
            }
          } else if (order.status === 'READY_FOR_DELIVERY' && targetStatus === 'DISPATCHED') {
            const dispatchCheck = canDispatchOrder(order, financials);
            if (!dispatchCheck.allowed) {
              throw new HttpError(409, dispatchCheck.code, dispatchCheck.message);
            }
          } else if (order.status === 'DISPATCHED' && targetStatus === 'DELIVERED') {
            // Valid transition
          } else {
            throw new HttpError(
              400,
              'INVALID_TRANSITION',
              `Invalid workflow transition: ${order.status} -> ${targetStatus}.`
            );
          }

          db.prepare('UPDATE orders SET status = ? WHERE order_id = ?').run(targetStatus, orderId);
          db.prepare(`
            INSERT INTO order_status_history (order_id, status, changed_at, changed_by_role, note)
            VALUES (?, ?, ?, ?, ?)
          `).run(
            orderId,
            targetStatus,
            new Date().toISOString(),
            staffSession.role,
            note || `Order moved to ${targetStatus}.`
          );
        });

        sendJson(res, 200, { ok: true });
        return;
      }

      // Quality Inspector / Admin: Submit Inspection
      const inspectMatch = pathname.match(/^\/api\/orders\/(\d+)\/inspections$/);
      if (method === 'POST' && inspectMatch) {
        requireStaffRoles(session, ['ADMIN', 'QUALITY_INSPECTOR']);
        const orderId = parseIntParam(inspectMatch[1], 'order ID');
        const body = await readJsonBody(req);
        const result = body.result;
        const notes = String(body.notes ?? '').trim();

        if (result !== 'PASS' && result !== 'FAIL') {
          throw new HttpError(400, 'INVALID_INPUT', 'Inspection result must be PASS or FAIL.');
        }
        if (!notes) {
          throw new HttpError(400, 'INVALID_INPUT', 'Inspection notes are required.');
        }

        const inspectionId = runTransaction(db, () => {
          const order = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(orderId);
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
          if (order.status !== 'QUALITY_CHECK') {
            throw new HttpError(
              409,
              'INVALID_STATUS',
              'Quality inspections can only be logged for orders in QUALITY_CHECK.'
            );
          }

          const nowIso = new Date().toISOString();
          const info = db
            .prepare(`
              INSERT INTO quality_inspections (order_id, inspected_at, result, notes)
              VALUES (?, ?, ?, ?)
            `)
            .run(orderId, nowIso, result, notes);

          if (result === 'FAIL') {
            db.prepare("UPDATE orders SET status = 'IN_PRODUCTION' WHERE order_id = ?").run(
              orderId
            );
            db.prepare(`
              INSERT INTO order_status_history (order_id, status, changed_at, changed_by_role, note)
              VALUES (?, 'IN_PRODUCTION', ?, 'QUALITY_INSPECTOR', ?)
            `).run(orderId, nowIso, `QC FAIL — returned to production for rework: ${notes}`);
          }

          return Number(info.lastInsertRowid);
        });

        sendJson(res, 201, { ok: true, id: inspectionId });
        return;
      }

      // Warehouse / Admin: Create Material
      if (method === 'POST' && pathname === '/api/materials') {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const body = await readJsonBody(req);
        const name = String(body.name ?? '').trim();
        const unit = String(body.unit ?? '').trim();
        const qtyOnHand = Number(body.qtyOnHand);
        const lowStockThreshold = Number(body.lowStockThreshold);

        if (!name || !unit) {
          throw new HttpError(400, 'INVALID_INPUT', 'Material name and unit are required.');
        }
        const stockErr = validateMaterialStockInput(qtyOnHand);
        if (stockErr) throw new HttpError(400, stockErr.code, stockErr.message);
        if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
          throw new HttpError(400, 'INVALID_INPUT', 'Alert threshold must be 0 or greater.');
        }

        const info = db
          .prepare(`
            INSERT INTO materials (name, unit, qty_on_hand, restock_qty, restock_date, low_stock_threshold)
            VALUES (?, ?, ?, NULL, NULL, ?)
          `)
          .run(name, unit, roundCurrency(qtyOnHand), roundCurrency(lowStockThreshold));
        sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid) });
        return;
      }

      // Warehouse / Admin: Log Material Shipment (FIFO batch)
      if (method === 'POST' && pathname === '/api/shipments') {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const body = await readJsonBody(req);
        const materialId = parseIntParam(body.materialId, 'material ID');
        const supplierName =
          String(body.supplierName ?? 'Anatolian Timber & Hardware').trim() ||
          'Anatolian Timber & Hardware';
        const unitCost = Number(body.unitCost ?? 0);
        const qtyReceived = Number(body.qtyReceived);

        const err = validateShipmentInput({ materialId, unitCost, qtyReceived });
        if (err) throw new HttpError(400, err.code, err.message);

        const shipmentId = runTransaction(db, () => {
          const mat = db.prepare('SELECT * FROM materials WHERE material_id = ?').get(materialId);
          if (!mat) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');

          const info = db
            .prepare(`
              INSERT INTO shipments (material_id, supplier_name, unit_cost, qty_received, qty_remaining, received_at)
              VALUES (?, ?, ?, ?, ?, ?)
            `)
            .run(
              materialId,
              supplierName,
              roundCurrency(unitCost),
              roundCurrency(qtyReceived),
              roundCurrency(qtyReceived),
              new Date().toISOString()
            );

          db.prepare('UPDATE materials SET qty_on_hand = ? WHERE material_id = ?').run(
            roundCurrency(mat.qty_on_hand + qtyReceived),
            materialId
          );
          return Number(info.lastInsertRowid);
        });

        sendJson(res, 201, { ok: true, id: shipmentId });
        return;
      }

      // Warehouse / Admin: Update Material Restock/Unit (PATCH /api/materials/:id)
      const matPatchMatch = pathname.match(/^\/api\/materials\/(\d+)$/);
      if (method === 'PATCH' && matPatchMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const materialId = parseIntParam(matPatchMatch[1], 'material ID');
        const body = await readJsonBody(req);

        runTransaction(db, () => {
          const mat = db.prepare('SELECT * FROM materials WHERE material_id = ?').get(materialId);
          if (!mat) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');

          const nextUnit =
            body.unit !== undefined ? String(body.unit).trim() || mat.unit : mat.unit;
          const nextRestockQty =
            body.restockQty !== undefined
              ? body.restockQty === null
                ? null
                : Number(body.restockQty)
              : mat.restock_qty;
          const nextRestockDate =
            body.restockDate !== undefined
              ? body.restockDate === null
                ? null
                : String(body.restockDate).trim()
              : mat.restock_date;

          if (nextRestockQty !== null && nextRestockDate !== null) {
            const err = validateRestockInput(nextRestockQty, nextRestockDate);
            if (err) throw new HttpError(400, err.code, err.message);
          }

          db.prepare(
            'UPDATE materials SET unit = ?, restock_qty = ?, restock_date = ? WHERE material_id = ?'
          ).run(nextUnit, nextRestockQty, nextRestockDate, materialId);
        });

        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Update Stock
      const matStockMatch = pathname.match(/^\/api\/materials\/(\d+)\/stock$/);
      if (method === 'PATCH' && matStockMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const materialId = parseIntParam(matStockMatch[1], 'material ID');
        const body = await readJsonBody(req);
        const qtyOnHand = Number(body.qtyOnHand);
        const err = validateMaterialStockInput(qtyOnHand);
        if (err) throw new HttpError(400, err.code, err.message);

        const info = db
          .prepare('UPDATE materials SET qty_on_hand = ? WHERE material_id = ?')
          .run(roundCurrency(qtyOnHand), materialId);
        if (info.changes === 0) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Schedule Restock
      const matRestockMatch = pathname.match(/^\/api\/materials\/(\d+)\/restock$/);
      if (method === 'POST' && matRestockMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const materialId = parseIntParam(matRestockMatch[1], 'material ID');
        const body = await readJsonBody(req);
        const restockQty = Number(body.restockQty);
        const restockDate = String(body.restockDate ?? '');
        const err = validateRestockInput(restockQty, restockDate);
        if (err) throw new HttpError(400, err.code, err.message);

        const info = db
          .prepare('UPDATE materials SET restock_qty = ?, restock_date = ? WHERE material_id = ?')
          .run(roundCurrency(restockQty), restockDate.slice(0, 10), materialId);
        if (info.changes === 0) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Receive Restock
      const matReceiveMatch = pathname.match(/^\/api\/materials\/(\d+)\/receive-restock$/);
      if (method === 'POST' && matReceiveMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const materialId = parseIntParam(matReceiveMatch[1], 'material ID');

        runTransaction(db, () => {
          const mat = db
            .prepare('SELECT * FROM materials WHERE material_id = ?')
            .get(materialId);
          if (!mat) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');
          if (!mat.restock_qty || mat.restock_qty <= 0) {
            throw new HttpError(
              409,
              'NO_RESTOCK_SCHEDULED',
              'No scheduled replenishment delivery to receive.'
            );
          }
          db.prepare(`
            UPDATE materials
            SET qty_on_hand = ?, restock_qty = NULL, restock_date = NULL
            WHERE material_id = ?
          `).run(roundCurrency(mat.qty_on_hand + mat.restock_qty), materialId);
        });
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Create Product
      if (method === 'POST' && pathname === '/api/products') {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const body = await readJsonBody(req);
        const name = String(body.name ?? '').trim();
        const basePrice = Number(body.basePrice);
        const category = String(body.category ?? '').trim();
        const description =
          String(body.description ?? '').trim() || 'Bespoke solid wood piece crafted to order.';
        const svgType = String(body.svgType ?? 'bespoke-console').trim();
        const defaultDeliveryFee = Number(body.defaultDeliveryFee);
        const badge = String(body.badge ?? '').trim() || 'Bespoke Edition';

        const err = validateProductInput({
          name,
          base_price: basePrice,
          default_delivery_fee: defaultDeliveryFee,
          category,
        });
        if (err) throw new HttpError(400, err.code, err.message);

        const info = db
          .prepare(`
            INSERT INTO products (name, base_price, category, description, svg_type, default_delivery_fee, badge, is_new)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1)
          `)
          .run(
            name,
            roundCurrency(basePrice),
            category,
            description,
            svgType,
            roundCurrency(defaultDeliveryFee),
            badge
          );
        sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid) });
        return;
      }

      // Warehouse / Admin: Update Product
      const prodPatchMatch = pathname.match(/^\/api\/products\/(\d+)$/);
      if (method === 'PATCH' && prodPatchMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const productId = parseIntParam(prodPatchMatch[1], 'product ID');
        const body = await readJsonBody(req);

        const existing = db.prepare('SELECT * FROM products WHERE product_id = ?').get(productId);
        if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');

        const name = String(body.name ?? '').trim();
        const basePrice = Number(body.basePrice);
        const category = String(body.category ?? '').trim();
        const description = String(body.description ?? '').trim() || existing.description;
        const defaultDeliveryFee = Number(body.defaultDeliveryFee);

        const err = validateProductInput({
          name,
          base_price: basePrice,
          default_delivery_fee: defaultDeliveryFee,
          category,
        });
        if (err) throw new HttpError(400, err.code, err.message);

        db.prepare(`
          UPDATE products
          SET name = ?, base_price = ?, category = ?, description = ?, default_delivery_fee = ?
          WHERE product_id = ?
        `).run(
          name,
          roundCurrency(basePrice),
          category,
          description,
          roundCurrency(defaultDeliveryFee),
          productId
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Create Customization Option
      if (method === 'POST' && pathname === '/api/options') {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const body = await readJsonBody(req);
        const productId = parseIntParam(body.productId, 'product ID');
        const optionGroup = String(body.optionGroup ?? '').trim();
        const optionValue = String(body.optionValue ?? '').trim();
        const extraCost = Number(body.extraCost);

        const product = db.prepare('SELECT product_id FROM products WHERE product_id = ?').get(productId);
        if (!product) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');

        const err = validateCustomizationOptionInput({
          option_group: optionGroup,
          option_value: optionValue,
          extra_cost: extraCost,
        });
        if (err) throw new HttpError(400, err.code, err.message);

        const swatchBg =
          optionGroup === 'MATERIAL' || optionGroup === 'COLOR' ? '#C49A6C' : null;
        const info = db
          .prepare(`
            INSERT INTO customization_options (product_id, option_group, option_value, extra_cost, swatch_bg, wood_palette_json, svg_feature)
            VALUES (?, ?, ?, ?, ?, NULL, NULL)
          `)
          .run(productId, optionGroup, optionValue, roundCurrency(extraCost), swatchBg);
        sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid) });
        return;
      }

      // Warehouse / Admin: Delete Customization Option
      const optDeleteMatch = pathname.match(/^\/api\/options\/(\d+)$/);
      if (method === 'DELETE' && optDeleteMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const optionId = parseIntParam(optDeleteMatch[1], 'option ID');

        const inUse = db
          .prepare('SELECT COUNT(*) AS count FROM quotation_options WHERE option_id = ?')
          .get(optionId).count;
        if (inUse > 0) {
          throw new HttpError(
            409,
            'OPTION_IN_USE',
            'This option is referenced by existing quotations and cannot be removed.'
          );
        }

        const info = db
          .prepare('DELETE FROM customization_options WHERE option_id = ?')
          .run(optionId);
        if (info.changes === 0) throw new HttpError(404, 'NOT_FOUND', 'Option not found.');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Update Customization Option
      const optPatchMatch = pathname.match(/^\/api\/options\/(\d+)$/);
      if (method === 'PATCH' && optPatchMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const optionId = parseIntParam(optPatchMatch[1], 'option ID');
        const body = await readJsonBody(req);
        const existing = db
          .prepare('SELECT * FROM customization_options WHERE option_id = ?')
          .get(optionId);
        if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Option not found.');

        const nextValue =
          body.optionValue !== undefined
            ? String(body.optionValue).trim() || existing.option_value
            : existing.option_value;
        const nextCost =
          body.extraCost !== undefined ? Number(body.extraCost) : existing.extra_cost;
        if (!Number.isFinite(nextCost) || nextCost < 0) {
          throw new HttpError(400, 'INVALID_INPUT', 'Extra cost must be 0 or greater.');
        }

        db.prepare(
          'UPDATE customization_options SET option_value = ?, extra_cost = ? WHERE option_id = ?'
        ).run(nextValue, roundCurrency(nextCost), optionId);
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Delete Unused Product (ON DELETE RESTRICT)
      const prodDeleteMatch = pathname.match(/^\/api\/products\/(\d+)$/);
      if (method === 'DELETE' && prodDeleteMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const productId = parseIntParam(prodDeleteMatch[1], 'product ID');
        const inUse = db
          .prepare('SELECT COUNT(*) AS count FROM quotations WHERE product_id = ?')
          .get(productId).count;
        if (inUse > 0) {
          throw new HttpError(
            409,
            'PRODUCT_IN_USE',
            'This product has existing quotations and cannot be deleted (ON DELETE RESTRICT).'
          );
        }
        const info = db.prepare('DELETE FROM products WHERE product_id = ?').run(productId);
        if (info.changes === 0) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Delete Unused Material (ON DELETE RESTRICT)
      const matDeleteMatch = pathname.match(/^\/api\/materials\/(\d+)$/);
      if (method === 'DELETE' && matDeleteMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const materialId = parseIntParam(matDeleteMatch[1], 'material ID');
        const bomCount = db
          .prepare('SELECT COUNT(*) AS count FROM product_materials WHERE material_id = ?')
          .get(materialId).count;
        const shipCount = db
          .prepare('SELECT COUNT(*) AS count FROM shipments WHERE material_id = ?')
          .get(materialId).count;
        if (bomCount > 0 || shipCount > 0) {
          throw new HttpError(
            409,
            'MATERIAL_IN_USE',
            'This material is referenced by BOM or Shipments and cannot be deleted (ON DELETE RESTRICT).'
          );
        }
        const info = db.prepare('DELETE FROM materials WHERE material_id = ?').run(materialId);
        if (info.changes === 0) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Upsert BOM Row
      const bomPutMatch = pathname.match(/^\/api\/products\/(\d+)\/bom$/);
      if (method === 'PUT' && bomPutMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const productId = parseIntParam(bomPutMatch[1], 'product ID');
        const body = await readJsonBody(req);
        const materialId = parseIntParam(body.materialId, 'material ID');
        const qtyRequired = Number(body.qtyRequired);

        const err = validateBomInput(qtyRequired);
        if (err) throw new HttpError(400, err.code, err.message);

        const prod = db.prepare('SELECT product_id FROM products WHERE product_id = ?').get(productId);
        if (!prod) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');
        const mat = db.prepare('SELECT material_id FROM materials WHERE material_id = ?').get(materialId);
        if (!mat) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');

        db.prepare(`
          INSERT INTO product_materials (product_id, material_id, qty_required)
          VALUES (?, ?, ?)
          ON CONFLICT(product_id, material_id)
          DO UPDATE SET qty_required = excluded.qty_required
        `).run(productId, materialId, roundCurrency(qtyRequired));

        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Delete BOM Row
      const bomDeleteMatch = pathname.match(/^\/api\/products\/(\d+)\/bom\/(\d+)$/);
      if (method === 'DELETE' && bomDeleteMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const productId = parseIntParam(bomDeleteMatch[1], 'product ID');
        const materialId = parseIntParam(bomDeleteMatch[2], 'material ID');

        db.prepare('DELETE FROM product_materials WHERE product_id = ? AND material_id = ?').run(
          productId,
          materialId
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: 'API route not found.' });
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.status, { ok: false, code: err.code, message: err.message });
        return;
      }
      console.error('[server error]', err);
      sendJson(res, 500, {
        ok: false,
        code: 'INTERNAL_ERROR',
        message: 'An unexpected server error occurred.',
      });
    }
  });

  return {
    server,
    db,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          try {
            db.close();
          } catch {
            // ignore
          }
          resolve();
        });
      }),
  };
}

// CLI entry point
const isCliEntry =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  const portFlagIdx = process.argv.indexOf('--port');
  const rawPort =
    portFlagIdx !== -1 && process.argv[portFlagIdx + 1]
      ? process.argv[portFlagIdx + 1]
      : process.env.PORT || '5173';
  const port = Number(rawPort) || 5173;

  const host = process.env.HOST || '0.0.0.0';
  const { server } = createAppServer();
  server.listen(port, host, () => {
    console.log(`Geppetto server running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`);
  });
}
