import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createAppServer } from '../index.mjs';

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

describe('Geppetto Real Full-Stack API & SQLite Integration', () => {
  let tmpDir;
  let app;
  let baseUrl;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'geppetto-api-test-'));
    const dbPath = path.join(tmpDir, 'test.db');
    app = createAppServer({ dbPath });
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
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('starts with a clean database (0 demo accounts/orders) and requires initial admin setup', async () => {
    const guest = createHttpClient(baseUrl);
    const boot = await guest.request('/api/bootstrap');
    assert.equal(boot.status, 200);
    assert.equal(boot.json.setupRequired, true);
    assert.equal(boot.json.session, null);
    assert.equal(boot.json.db.products.length, 6);
    assert.equal(boot.json.db.customizationOptions.length, 48);
    assert.equal(boot.json.db.customers.length, 0);
    assert.equal(boot.json.db.orders.length, 0);
    assert.equal(boot.json.db.quotations.length, 0);

    // Guest is blocked from protected endpoints
    assert.equal(
      (await guest.request('/api/quotations', { method: 'POST', body: { productId: 1, optionIds: [] } })).status,
      401
    );
    assert.equal(
      (await guest.request('/api/staff/users', { method: 'POST', body: {} })).status,
      401
    );
  });

  it('supports real customer registration, profile update, isolation, and ON DELETE RESTRICT', async () => {
    const custA = createHttpClient(baseUrl);
    const custB = createHttpClient(baseUrl);

    // Register A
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

    // Profile update + password change validation
    const badPw = await custA.request('/api/auth/profile', {
      method: 'PATCH',
      body: {
        fullName: 'Ayse Demir',
        currentPassword: 'wrongpassword',
        newPassword: 'newpassword123',
      },
    });
    assert.equal(badPw.status, 400);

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

    // Logout & Re-login with updated password
    await custA.request('/api/auth/logout', { method: 'POST' });
    const loginA = await custA.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ayse@example.com', password: 'newpassword123' },
    });
    assert.equal(loginA.status, 200);

    // Request quotation & accept into order
    const qRes = await custA.request('/api/quotations', {
      method: 'POST',
      body: { productId: 1, optionIds: [101, 105] },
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

    const bootB = await custB.request('/api/bootstrap');
    assert.equal(bootB.json.db.quotations.length, 0);
    assert.equal(bootB.json.db.orders.length, 0);

    const payB = await custB.request(`/api/orders/${orderId}/payments`, {
      method: 'POST',
      body: { paymentType: 'DEPOSIT', paymentMethod: 'CARD' },
    });
    assert.equal(payB.status, 403);

    // Customer B with 0 records CAN delete account
    const delB = await custB.request('/api/auth/account', { method: 'DELETE' });
    assert.equal(delB.status, 200);
    const loginB = await custB.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'mehmet@example.com', password: 'password123' },
    });
    assert.equal(loginB.status, 401);
  });

  it('enforces one-time admin setup, RBAC, full production/QC/payment lifecycle, and refunds', async () => {
    const admin = createHttpClient(baseUrl);
    const acct = createHttpClient(baseUrl);
    const prod = createHttpClient(baseUrl);
    const qc = createHttpClient(baseUrl);
    const wh = createHttpClient(baseUrl);
    const cust = createHttpClient(baseUrl);

    // Setup initial admin
    const setupRes = await admin.request('/api/staff/setup', {
      method: 'POST',
      body: { fullName: 'Store Owner', email: 'owner@geppetto.com', password: 'ownerpassword' },
    });
    assert.equal(setupRes.status, 201);

    // Second setup attempt blocked
    const secondSetup = await acct.request('/api/staff/setup', {
      method: 'POST',
      body: { fullName: 'Attacker', email: 'evil@geppetto.com', password: 'password123' },
    });
    assert.equal(secondSetup.status, 403);
    assert.equal(secondSetup.json.code, 'SETUP_ALREADY_COMPLETE');

    // Admin creates specialized staff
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

    assert.equal(
      (await acct.request('/api/staff/login', {
        method: 'POST',
        body: { email: 'acct@geppetto.com', password: 'staffpassword' },
      })).status,
      200
    );
    assert.equal(
      (await prod.request('/api/staff/login', {
        method: 'POST',
        body: { email: 'prod@geppetto.com', password: 'staffpassword' },
      })).status,
      200
    );
    assert.equal(
      (await qc.request('/api/staff/login', {
        method: 'POST',
        body: { email: 'qc@geppetto.com', password: 'staffpassword' },
      })).status,
      200
    );
    assert.equal(
      (await wh.request('/api/staff/login', {
        method: 'POST',
        body: { email: 'wh@geppetto.com', password: 'staffpassword' },
      })).status,
      200
    );

    // Role isolation checks
    assert.equal(
      (await acct.request('/api/materials', {
        method: 'POST',
        body: { name: 'Test', unit: 'kg', qtyOnHand: 5, lowStockThreshold: 1 },
      })).status,
      403
    );
    assert.equal(
      (await wh.request('/api/staff/users', {
        method: 'POST',
        body: { fullName: 'X', email: 'x@geppetto.com', password: 'password123', role: 'ADMIN' },
      })).status,
      403
    );

    // Log in existing Customer A (ayse@example.com) and verify Order #1 lifecycle
    await cust.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ayse@example.com', password: 'newpassword123' },
    });

    // Cannot start production on Order #1 without 30% deposit
    const blockedStart = await prod.request('/api/orders/1/transition', {
      method: 'POST',
      body: { targetStatus: 'IN_PRODUCTION' },
    });
    assert.equal(blockedStart.status, 409);
    assert.equal(blockedStart.json.code, 'DEPOSIT_REQUIRED');

    // Customer pays 30% deposit
    const payDep = await cust.request('/api/orders/1/payments', {
      method: 'POST',
      body: { paymentType: 'DEPOSIT', paymentMethod: 'CARD', referenceNote: '**** 4242' },
    });
    assert.equal(payDep.status, 201);

    // Production starts -> BOM materials deducted
    const oakBefore = (await wh.request('/api/bootstrap')).json.db.materials.find(
      (m) => m.material_id === 1
    ).qty_on_hand;
    const startOk = await prod.request('/api/orders/1/transition', {
      method: 'POST',
      body: { targetStatus: 'IN_PRODUCTION' },
    });
    assert.equal(startOk.status, 200);
    const oakAfter = (await wh.request('/api/bootstrap')).json.db.materials.find(
      (m) => m.material_id === 1
    ).qty_on_hand;
    assert.equal(oakAfter, oakBefore - 24);

    // Move to QC
    assert.equal(
      (await prod.request('/api/orders/1/transition', {
        method: 'POST',
        body: { targetStatus: 'QUALITY_CHECK' },
      })).status,
      200
    );

    // Cannot release without PASS inspection
    assert.equal(
      (await prod.request('/api/orders/1/transition', {
        method: 'POST',
        body: { targetStatus: 'READY_FOR_DELIVERY' },
      })).status,
      409
    );

    // QC FAIL loops back to IN_PRODUCTION
    assert.equal(
      (await qc.request('/api/orders/1/inspections', {
        method: 'POST',
        body: { result: 'FAIL', notes: 'Minor finish touchup needed' },
      })).status,
      201
    );
    const midBoot = await prod.request('/api/bootstrap');
    assert.equal(midBoot.json.db.orders.find((o) => o.order_id === 1).status, 'IN_PRODUCTION');

    // Back to QC, submit PASS, release
    await prod.request('/api/orders/1/transition', {
      method: 'POST',
      body: { targetStatus: 'QUALITY_CHECK' },
    });
    await qc.request('/api/orders/1/inspections', {
      method: 'POST',
      body: { result: 'PASS', notes: 'All specifications verified' },
    });
    assert.equal(
      (await qc.request('/api/orders/1/transition', {
        method: 'POST',
        body: { targetStatus: 'READY_FOR_DELIVERY' },
      })).status,
      200
    );

    // Dispatch blocked until remaining balance paid
    assert.equal(
      (await prod.request('/api/orders/1/transition', {
        method: 'POST',
        body: { targetStatus: 'DISPATCHED' },
      })).status,
      409
    );

    await cust.request('/api/orders/1/payments', {
      method: 'POST',
      body: { paymentType: 'BALANCE', paymentMethod: 'BANK_TRANSFER', referenceNote: 'EFT-8891' },
    });
    assert.equal(
      (await prod.request('/api/orders/1/transition', {
        method: 'POST',
        body: { targetStatus: 'DISPATCHED' },
      })).status,
      200
    );
    assert.equal(
      (await prod.request('/api/orders/1/transition', {
        method: 'POST',
        body: { targetStatus: 'DELIVERED' },
      })).status,
      200
    );

    // Accountant design revision + Customer cancellation + Refund flow
    const q2 = await cust.request('/api/quotations', {
      method: 'POST',
      body: { productId: 2, optionIds: [201, 205] },
    });
    const revRes = await acct.request(`/api/quotations/${q2.json.id}/revisions`, {
      method: 'POST',
      body: { optionIds: [202, 206], deliveryFee: 75 },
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

    // Refund exceeding collected fails, exact refund succeeds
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

    // Warehouse ON DELETE RESTRICT on used option
    assert.equal((await wh.request('/api/options/101', { method: 'DELETE' })).status, 409);

    // Warehouse can create and delete an unused option
    const newOpt = await wh.request('/api/options', {
      method: 'POST',
      body: { productId: 1, optionGroup: 'OTHER', optionValue: 'Brass Corner Braces', extraCost: 50 },
    });
    assert.equal(newOpt.status, 201);
    assert.equal((await wh.request(`/api/options/${newOpt.json.id}`, { method: 'DELETE' })).status, 200);
  });
});
