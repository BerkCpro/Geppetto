import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { getMysqlConfig } from '../db.mjs';
import { createAppServer } from '../index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SQL_DIR = path.resolve(__dirname, '..', '..', '..', 'sql');
const TEST_DB_NAME = 'geppetto_test';

function createHttpClient(baseUrl) {
  const cookies = new Map();

  async function request(urlPath, { method = 'GET', body } = {}) {
    const cookieHeader = Array.from(cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');

    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) continue;
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (val === '') cookies.delete(name);
      else cookies.set(name, val);
    }

    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }

    return { status: res.status, ok: res.ok, json };
  }

  return { request };
}

function stripDelimitersAndUse(sqlText, targetDb) {
  // Strip /* ... */ block comments first so semicolons inside comments don't split statements
  const withoutBlockComments = sqlText.replace(/\/\*[\s\S]*?\*\//g, '');
  const statements = [];
  let delimiter = ';';
  let buffer = '';
  const lines = withoutBlockComments.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;
    const delimMatch = trimmed.match(/^delimiter\s+(\S+)$/i);
    if (delimMatch) {
      delimiter = delimMatch[1];
      continue;
    }
    const rewrittenLine = line
      .replace(/\bdrop database if exists geppetto\b/gi, `DROP DATABASE IF EXISTS ${targetDb}`)
      .replace(/\bcreate database geppetto\b/gi, `CREATE DATABASE ${targetDb}`)
      .replace(/\buse geppetto\b/gi, `USE ${targetDb}`);

    buffer += rewrittenLine + '\n';
    if (buffer.trimEnd().endsWith(delimiter)) {
      const stmt = buffer.trimEnd().slice(0, -delimiter.length).trim();
      if (stmt) statements.push(stmt);
      buffer = '';
    }
  }
  if (buffer.trim()) {
    statements.push(buffer.trim());
  }
  return statements;
}

async function setupIsolatedTestDatabase() {
  const cfg = getMysqlConfig();
  const conn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    multipleStatements: false,
    charset: 'utf8mb4',
  });

  try {
    const ddl = fs.readFileSync(path.join(SQL_DIR, '01_schema_ddl.sql'), 'utf8');
    const seed = fs.readFileSync(path.join(SQL_DIR, '02_data_seed.sql'), 'utf8');
    const ext = fs.readFileSync(path.join(SQL_DIR, '00_app_extensions.sql'), 'utf8');

    for (const stmt of stripDelimitersAndUse(ddl, TEST_DB_NAME)) {
      await conn.query(stmt);
    }
    for (const stmt of stripDelimitersAndUse(seed, TEST_DB_NAME)) {
      await conn.query(stmt);
    }
    for (const stmt of stripDelimitersAndUse(ext, TEST_DB_NAME)) {
      await conn.query(stmt);
    }
  } finally {
    await conn.end();
  }
}

describe('Geppetto Real Full-Stack API & MySQL 8.0 Integration', () => {
  let app;
  let baseUrl;

  before(async () => {
    await setupIsolatedTestDatabase();
    app = await createAppServer({ dbConfig: { database: TEST_DB_NAME } });
    await new Promise((resolve) => {
      app.server.listen(0, '127.0.0.1', () => {
        const addr = app.server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await app.close();
    const cfg = getMysqlConfig();
    const conn = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
    });
    await conn.query(`DROP DATABASE IF EXISTS ${TEST_DB_NAME}`);
    await conn.end();
  });

  it('loads the 6 seeded products & 18 options publicly and authenticates PBKDF2 seed customers', async () => {
    const guest = createHttpClient(baseUrl);
    const boot = await guest.request('/api/bootstrap');
    assert.equal(boot.status, 200);
    assert.equal(boot.json.setupRequired, true);
    assert.equal(boot.json.session, null);
    assert.equal(boot.json.db.products.length, 6);
    assert.equal(boot.json.db.customizationOptions.length, 18);
    assert.equal(boot.json.db.customers.length, 0);
    assert.equal(boot.json.db.orders.length, 0);

    // Seed Customer #1 (Alex Morgan) logs in with PBKDF2-HMAC-SHA256 demo password
    const alex = createHttpClient(baseUrl);
    const loginRes = await alex.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'alex.morgan01@example.test', password: 'c@a#Z08o5o1GP$HmY6@ZC$' },
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.json.customer.full_name, 'Alex Morgan');

    const alexBoot = await alex.request('/api/bootstrap');
    assert.equal(alexBoot.status, 200);
    assert.equal(alexBoot.json.db.orders.length, 1);
    assert.equal(alexBoot.json.db.payments.length, 2);

    // Guest is blocked from protected endpoints
    assert.equal(
      (await guest.request('/api/quotations', { method: 'POST', body: { productId: 1, optionIds: [1] } })).status,
      401
    );
  });

  it('supports customer registration, profile update, isolation, and ON DELETE RESTRICT', async () => {
    const custA = createHttpClient(baseUrl);
    const custB = createHttpClient(baseUrl);

    const regA = await custA.request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Ayse Demir',
        email: 'ayse@example.com',
        password: 'password123',
        phone: '+90 555 111 2233',
        defaultAddress: 'Moda Cad. No:12 Kadikoy, Istanbul',
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.json.customer.email, 'ayse@example.com');

    // Duplicate email rejected
    const dupA = await custB.request('/api/auth/register', {
      method: 'POST',
      body: { fullName: 'Duplicate', email: 'AYSE@example.com', password: 'password123' },
    });
    assert.equal(dupA.status, 409);
    assert.equal(dupA.json.code, 'EMAIL_EXISTS');

    const goodProfile = await custA.request('/api/auth/profile', {
      method: 'PATCH',
      body: {
        fullName: 'Ayse Yilmaz',
        phone: '+90 555 999 0000',
        currentPassword: 'password123',
        newPassword: 'newpassword123',
      },
    });
    assert.equal(goodProfile.status, 200);
    assert.equal(goodProfile.json.customer.full_name, 'Ayse Yilmaz');

    await custA.request('/api/auth/logout', { method: 'POST' });
    const loginA = await custA.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ayse@example.com', password: 'newpassword123' },
    });
    assert.equal(loginA.status, 200);

    const qRes = await custA.request('/api/quotations', {
      method: 'POST',
      body: { productId: 1, optionIds: [1, 3] },
    });
    assert.equal(qRes.status, 201);
    const quoteId = qRes.json.id;

    const acceptRes = await custA.request(`/api/quotations/${quoteId}/accept`, {
      method: 'POST',
      body: { deliveryAddress: 'Bagdat Caddesi No:45 Kadikoy Istanbul' },
    });
    assert.equal(acceptRes.status, 201);
    const orderId = acceptRes.json.id;

    // 1:1 rule prevents accepting same quotation twice
    const acceptAgain = await custA.request(`/api/quotations/${quoteId}/accept`, {
      method: 'POST',
      body: { deliveryAddress: 'Bagdat Caddesi No:45 Kadikoy Istanbul' },
    });
    assert.equal(acceptAgain.status, 409);

    // Customer A cannot delete account with linked records
    const delA = await custA.request('/api/auth/account', { method: 'DELETE' });
    assert.equal(delA.status, 409);
    assert.equal(delA.json.code, 'ACCOUNT_HAS_RECORDS');

    // Customer B registers and cannot see or act on Customer A's order
    const regB = await custB.request('/api/auth/register', {
      method: 'POST',
      body: { fullName: 'Mehmet Kaya', email: 'mehmet@example.com', password: 'password123' },
    });
    assert.equal(regB.status, 201);

    const payB = await custB.request(`/api/orders/${orderId}/payments`, {
      method: 'POST',
      body: { paymentType: 'DEPOSIT', paymentMethod: 'CARD' },
    });
    assert.equal(payB.status, 403);

    // Customer B with 0 records CAN delete account
    const delB = await custB.request('/api/auth/account', { method: 'DELETE' });
    assert.equal(delB.status, 200);
  });

  it('enforces MySQL triggers, FIFO shipments, QC, analytics, and RefundPolicies', async () => {
    const admin = createHttpClient(baseUrl);
    const acct = createHttpClient(baseUrl);
    const prod = createHttpClient(baseUrl);
    const qc = createHttpClient(baseUrl);
    const wh = createHttpClient(baseUrl);
    const cust = createHttpClient(baseUrl);

    const setupRes = await admin.request('/api/staff/setup', {
      method: 'POST',
      body: { fullName: 'Store Owner', email: 'owner@geppetto.com', password: 'ownerpassword' },
    });
    assert.equal(setupRes.status, 201);

    for (const [email, role] of [
      ['acct@geppetto.com', 'ACCOUNTANT'],
      ['prod@geppetto.com', 'PRODUCTION_MANAGER'],
      ['qc@geppetto.com', 'QUALITY_INSPECTOR'],
      ['wh@geppetto.com', 'WAREHOUSE_OFFICER'],
    ]) {
      const res = await admin.request('/api/staff/users', {
        method: 'POST',
        body: { fullName: role, email, password: 'staffpassword', role },
      });
      assert.equal(res.status, 201);
    }

    await acct.request('/api/staff/login', {
      method: 'POST',
      body: { email: 'acct@geppetto.com', password: 'staffpassword' },
    });
    await prod.request('/api/staff/login', {
      method: 'POST',
      body: { email: 'prod@geppetto.com', password: 'staffpassword' },
    });
    await qc.request('/api/staff/login', {
      method: 'POST',
      body: { email: 'qc@geppetto.com', password: 'staffpassword' },
    });
    await wh.request('/api/staff/login', {
      method: 'POST',
      body: { email: 'wh@geppetto.com', password: 'staffpassword' },
    });

    // Analytics endpoint runs all 9 queries + Steve Conger summary + KVKK masking views
    const analytics = await acct.request('/api/analytics');
    assert.equal(analytics.status, 200);
    assert.equal(analytics.json.queries.q1.length, 21);
    assert.equal(analytics.json.queries.q2.length, 6);
    assert.equal(analytics.json.queries.q5.length, 12);
    assert.equal(analytics.json.queries.q8.length, 5);
    assert.equal(analytics.json.summary.orderCount, 21);
    assert.equal(analytics.json.summary.materialCount, 12);
    assert.equal(analytics.json.kvkk.customersMasked.length, 21);
    assert.equal(analytics.json.kvkk.ordersMasked.length, 21);

    // Log in Customer A and find Order #21 (latest order)
    await cust.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ayse@example.com', password: 'newpassword123' },
    });
    const custBoot = await cust.request('/api/bootstrap');
    const orderId = custBoot.json.db.orders[0].order_id;

    // Cannot start production without 30% deposit (trg_orders_bu)
    const blockedStart = await prod.request(`/api/orders/${orderId}/transition`, {
      method: 'POST',
      body: { targetStatus: 'IN_PRODUCTION' },
    });
    assert.equal(blockedStart.status, 409);
    assert.equal(blockedStart.json.code, 'DEPOSIT_REQUIRED');

    // Pay 30% deposit
    const payDep = await cust.request(`/api/orders/${orderId}/payments`, {
      method: 'POST',
      body: { paymentType: 'DEPOSIT', paymentMethod: 'CARD', referenceNote: '**** 4242' },
    });
    assert.equal(payDep.status, 201);

    // Production starts -> MySQL trigger deducts FIFO Shipments (Product 1 uses 1.750 of Material 1)
    const oakBefore = (await wh.request('/api/bootstrap')).json.db.materials.find(
      (m) => m.material_id === 1
    ).qty_on_hand;
    const startOk = await prod.request(`/api/orders/${orderId}/transition`, {
      method: 'POST',
      body: { targetStatus: 'IN_PRODUCTION' },
    });
    assert.equal(startOk.status, 200);
    const oakAfter = (await wh.request('/api/bootstrap')).json.db.materials.find(
      (m) => m.material_id === 1
    ).qty_on_hand;
    assert.equal(oakAfter, Number((oakBefore - 1.75).toFixed(3)));

    // Move to QC
    assert.equal(
      (await prod.request(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        body: { targetStatus: 'QUALITY_CHECK' },
      })).status,
      200
    );

    // Cannot release without PASS inspection
    assert.equal(
      (await prod.request(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        body: { targetStatus: 'READY_FOR_DELIVERY' },
      })).status,
      409
    );

    // QC FAIL loops back to IN_PRODUCTION
    assert.equal(
      (await qc.request(`/api/orders/${orderId}/inspections`, {
        method: 'POST',
        body: { result: 'FAIL', notes: 'Minor finish touchup needed' },
      })).status,
      201
    );

    // Back to QC, submit PASS, release
    await prod.request(`/api/orders/${orderId}/transition`, {
      method: 'POST',
      body: { targetStatus: 'QUALITY_CHECK' },
    });
    await qc.request(`/api/orders/${orderId}/inspections`, {
      method: 'POST',
      body: { result: 'PASS', notes: 'All specifications verified' },
    });
    assert.equal(
      (await qc.request(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        body: { targetStatus: 'READY_FOR_DELIVERY' },
      })).status,
      200
    );

    // Dispatch blocked until balance paid
    assert.equal(
      (await prod.request(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        body: { targetStatus: 'DISPATCHED' },
      })).status,
      409
    );

    await cust.request(`/api/orders/${orderId}/payments`, {
      method: 'POST',
      body: { paymentType: 'BALANCE', paymentMethod: 'BANK_TRANSFER', referenceNote: 'EFT-8891' },
    });
    assert.equal(
      (await prod.request(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        body: { targetStatus: 'DISPATCHED' },
      })).status,
      200
    );
    assert.equal(
      (await prod.request(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        body: { targetStatus: 'DELIVERED' },
      })).status,
      200
    );

    // Issue gap-free invoice via sp_issue_invoice
    const invRes = await acct.request(`/api/orders/${orderId}/invoice`, { method: 'POST' });
    assert.equal(invRes.status, 201);
    assert.equal(invRes.json.doc_number, 1);

    // Accountant design revision + Customer cancellation + Refund flow
    const q2 = await cust.request('/api/quotations', {
      method: 'POST',
      body: { productId: 2, optionIds: [4, 6] },
    });
    const revRes = await acct.request(`/api/quotations/${q2.json.id}/revisions`, {
      method: 'POST',
      body: { optionIds: [4, 5], deliveryFee: 75 },
    });
    assert.equal(revRes.status, 201);

    const o2 = await cust.request(`/api/quotations/${revRes.json.id}/accept`, {
      method: 'POST',
      body: { deliveryAddress: 'Bagdat Caddesi No:45 Kadikoy Istanbul' },
    });
    await cust.request(`/api/orders/${o2.json.id}/payments`, {
      method: 'POST',
      body: { paymentType: 'DEPOSIT', paymentMethod: 'CARD' },
    });
    assert.equal(
      (await cust.request(`/api/orders/${o2.json.id}/cancel`, { method: 'POST' })).status,
      200
    );

    assert.equal(
      (await acct.request(`/api/orders/${o2.json.id}/refunds`, {
        method: 'POST',
        body: { amount: 99999 },
      })).status,
      400
    );
    assert.equal(
      (await acct.request(`/api/orders/${o2.json.id}/refunds`, {
        method: 'POST',
        body: { amount: 100, note: 'Partial refund test' },
      })).status,
      201
    );

    // Warehouse ON DELETE RESTRICT on used option & product
    assert.equal((await wh.request('/api/options/1', { method: 'DELETE' })).status, 409);
    const delUsedProd = await wh.request('/api/products/1', { method: 'DELETE' });
    assert.equal(delUsedProd.status, 409);
    assert.equal(delUsedProd.json.code, 'PRODUCT_IN_USE');

    // Warehouse can create, update, and delete an unused option
    const newOpt = await wh.request('/api/options', {
      method: 'POST',
      body: { productId: 1, optionGroup: 'OTHER', optionValue: 'Brass Corner Braces', extraCost: 50 },
    });
    assert.equal(newOpt.status, 201);
    const patchOpt = await wh.request(`/api/options/${newOpt.json.id}`, {
      method: 'PATCH',
      body: { optionValue: 'Aged Brass Corner Braces', extraCost: 65 },
    });
    assert.equal(patchOpt.status, 200);
    assert.equal((await wh.request(`/api/options/${newOpt.json.id}`, { method: 'DELETE' })).status, 200);

    // Warehouse can create & delete unused product and test duplicate material name (MySQL 1062)
    const newProd = await wh.request('/api/products', {
      method: 'POST',
      body: {
        name: 'Test Console',
        basePrice: 1500,
        category: 'Living Room',
        description: 'Temp test product',
        svgType: 'bespoke-console',
        defaultDeliveryFee: 100,
        badge: 'Test',
      },
    });
    assert.equal(newProd.status, 201);
    assert.equal((await wh.request(`/api/products/${newProd.json.id}`, { method: 'DELETE' })).status, 200);

    const dupMat = await wh.request('/api/materials', {
      method: 'POST',
      body: { name: 'Oak Wood', unit: 'M3', qtyOnHand: 10, lowStockThreshold: 5 },
    });
    assert.equal(dupMat.status, 409);
    assert.equal(dupMat.json.code, 'DUPLICATE_ENTRY');
  });
});
