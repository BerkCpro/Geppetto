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
  initDatabase,
  mapCustomerRow,
  mapIssuedDocumentRow,
  mapInspectionRow,
  mapMaterialRow,
  mapOptionRow,
  mapOrderHistoryRow,
  mapOrderRow,
  mapPaymentRow,
  mapProductRow,
  mapQuotationOptionRow,
  mapQuotationRow,
  mapRefundPolicyRow,
  mapShipmentRow,
  mapStaffRow,
  toMysqlDatetime,
} from './db.mjs';
import {
  calculateOrderFinancials,
  calculateQuotationPricing,
  canAcceptQuotation,
  canCancelOrder,
  canDispatchOrder,
  canMoveToReadyForDelivery,
  evaluateProductionReadiness,
  MATERIAL_UNITS,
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

function mapMysqlError(err) {
  if (err instanceof HttpError) return err;

  if (err?.sqlState === '45000' || err?.errno === 1644) {
    const msg = String(err.sqlMessage || err.message || 'Business rule violation.');
    if (msg.includes('30 percent deposit')) return new HttpError(409, 'DEPOSIT_REQUIRED', msg);
    if (msg.includes('Insufficient material stock')) return new HttpError(409, 'MATERIAL_SHORTAGE', msg);
    if (msg.includes('passing quality inspection')) return new HttpError(409, 'QC_PASS_REQUIRED', msg);
    if (msg.includes('Outstanding balance')) return new HttpError(409, 'BALANCE_DUE', msg);
    if (msg.includes('Refund exceeds')) return new HttpError(409, 'REFUND_EXCEEDS_NET', msg);
    if (msg.includes('Refund is allowed only for cancelled')) {
      return new HttpError(409, 'REFUND_REQUIRES_CANCELLED', msg);
    }
    if (msg.includes('more than two customized parts')) {
      return new HttpError(409, 'CANCELLATION_LOCKED_CUSTOM', msg);
    }
    if (msg.includes('Invalid order status transition')) {
      return new HttpError(409, 'INVALID_TRANSITION', msg);
    }
    return new HttpError(409, 'BUSINESS_RULE_VIOLATION', msg);
  }

  if (err?.code === 'ER_DUP_ENTRY' || err?.errno === 1062) {
    const sqlMsg = String(err.sqlMessage || '');
    if (sqlMsg.includes('uq_customers_email') || sqlMsg.includes('uq_staff_email')) {
      return new HttpError(409, 'EMAIL_EXISTS', 'This email address is already registered (MySQL Error 1062).');
    }
    return new HttpError(
      409,
      'DUPLICATE_ENTRY',
      'Duplicate entry: a record with this unique value already exists (MySQL Error 1062).'
    );
  }
  if (
    err?.code === 'ER_ROW_IS_REFERENCED' ||
    err?.code === 'ER_ROW_IS_REFERENCED_2' ||
    err?.errno === 1451
  ) {
    return new HttpError(
      409,
      'RECORD_IN_USE',
      'Cannot delete record because it is referenced by existing rows (MySQL Error 1451 / ON DELETE RESTRICT).'
    );
  }
  if (
    err?.code === 'ER_NO_REFERENCED_ROW' ||
    err?.code === 'ER_NO_REFERENCED_ROW_2' ||
    err?.errno === 1452
  ) {
    return new HttpError(
      400,
      'FK_REFERENCE_NOT_FOUND',
      'Referenced parent record was not found (MySQL Error 1452 / Foreign Key Constraint).'
    );
  }
  if (err?.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err?.errno === 3819) {
    return new HttpError(400, 'INVALID_INPUT', err.sqlMessage || 'Constraint check failed.');
  }
  return null;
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

async function runTransaction(pool, fn) {
  const conn = await pool.getConnection();
  await conn.beginTransaction();
  try {
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback errors
    }
    throw err;
  } finally {
    conn.release();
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

async function hasTrigger(conn, triggerName) {
  const [[row]] = await conn.execute(
    'SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE() AND TRIGGER_NAME = ?',
    [triggerName]
  );
  return Number(row?.cnt ?? 0) > 0;
}

async function hasProcedure(pool, procName) {
  const [[row]] = await pool.execute(
    'SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.ROUTINES WHERE ROUTINE_SCHEMA = DATABASE() AND ROUTINE_TYPE = ? AND ROUTINE_NAME = ?',
    ['PROCEDURE', procName]
  );
  return Number(row?.cnt ?? 0) > 0;
}

async function getQuotationPricingFromDb(conn, quotation) {
  const [prodRows] = await conn.execute(
    `SELECT p.*, pm.category, pm.description, pm.svg_type, pm.default_delivery_fee, pm.badge, pm.is_new
     FROM Products p
     LEFT JOIN ProductCatalogMeta pm ON pm.product_id = p.product_id
     WHERE p.product_id = ?`,
    [quotation.product_id]
  );
  const productRow = prodRows[0];
  if (!productRow) {
    throw new HttpError(404, 'NOT_FOUND', 'Linked product not found.');
  }
  const [optRows] = await conn.execute(
    `SELECT co.option_id, co.product_id, co.option_group, co.option_value, qo.extra_cost_at_quote AS extra_cost
     FROM QuotationOptions qo
     JOIN CustomizationOptions co ON co.option_id = qo.option_id
     WHERE qo.quotation_id = ?`,
    [quotation.quotation_id]
  );
  const basePrice = quotation.base_price_at_quote ?? productRow.base_price;
  return {
    product: mapProductRow(productRow),
    options: optRows.map(mapOptionRow),
    pricing: calculateQuotationPricing(basePrice, optRows, quotation.delivery_fee),
  };
}

async function buildBootstrapPayload(pool, session) {
  const [[staffCountRow]] = await pool.query('SELECT COUNT(*) AS count FROM StaffUsers');
  const setupRequired = Number(staffCountRow.count) === 0;

  const [productRows] = await pool.query(`
    SELECT p.product_id, p.name, p.base_price,
           pm.category, pm.description, pm.svg_type, pm.default_delivery_fee, pm.badge, pm.is_new
    FROM Products p
    LEFT JOIN ProductCatalogMeta pm ON pm.product_id = p.product_id
    ORDER BY p.product_id ASC
  `);
  const products = productRows.map(mapProductRow);

  const [optionRows] = await pool.query(
    'SELECT * FROM CustomizationOptions ORDER BY option_id ASC'
  );
  const customizationOptions = optionRows.map(mapOptionRow);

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
        refundPolicies: [],
        issuedDocuments: [],
      },
    };
  }

  if (session.accountType === 'CUSTOMER') {
    const cid = session.accountId;
    const [quotationRows] = await pool.execute(
      'SELECT * FROM Quotations WHERE customer_id = ? ORDER BY quotation_id DESC',
      [cid]
    );
    const [qoRows] = await pool.execute(
      `SELECT qo.quotation_id, qo.option_id, qo.extra_cost_at_quote
       FROM QuotationOptions qo
       JOIN Quotations q ON q.quotation_id = qo.quotation_id
       WHERE q.customer_id = ?`,
      [cid]
    );
    const [orderRows] = await pool.execute(
      `SELECT o.order_id, o.quotation_id, o.status, o.delivery_address,
              q.customer_id, q.accepted_at,
              (SELECT MIN(h.changed_at) FROM OrderStatusHistory h WHERE h.order_id = o.order_id) AS created_at
       FROM Orders o
       JOIN Quotations q ON q.quotation_id = o.quotation_id
       WHERE q.customer_id = ?
       ORDER BY o.order_id DESC`,
      [cid]
    );
    const [historyRows] = await pool.execute(
      `SELECT h.*, hm.changed_by_role, hm.note
       FROM OrderStatusHistory h
       JOIN Orders o ON o.order_id = h.order_id
       JOIN Quotations q ON q.quotation_id = o.quotation_id
       LEFT JOIN OrderStatusHistoryMeta hm ON hm.history_id = h.history_id
       WHERE q.customer_id = ?
       ORDER BY h.history_id ASC`,
      [cid]
    );
    const [paymentRows] = await pool.execute(
      `SELECT p.*, pm.reference_note
       FROM Payments p
       JOIN Orders o ON o.order_id = p.order_id
       JOIN Quotations q ON q.quotation_id = o.quotation_id
       LEFT JOIN PaymentMeta pm ON pm.payment_id = p.payment_id
       WHERE q.customer_id = ?
       ORDER BY p.payment_id DESC`,
      [cid]
    );
    const [inspectionRows] = await pool.execute(
      `SELECT qi.*, qn.notes
       FROM QualityInspections qi
       JOIN Orders o ON o.order_id = qi.order_id
       JOIN Quotations q ON q.quotation_id = o.quotation_id
       LEFT JOIN QualityInspectionNotes qn ON qn.inspection_id = qi.inspection_id
       WHERE q.customer_id = ?
       ORDER BY qi.inspection_id DESC`,
      [cid]
    );
    const [policyRows] = await pool.query('SELECT * FROM RefundPolicies ORDER BY policy_id ASC');
    const [docRows] = await pool.execute(
      `SELECT idoc.*
       FROM IssuedDocuments idoc
       JOIN Orders o ON o.order_id = idoc.order_id
       JOIN Quotations q ON q.quotation_id = o.quotation_id
       WHERE q.customer_id = ?
       ORDER BY idoc.document_id DESC`,
      [cid]
    );

    return {
      setupRequired,
      session: { kind: 'CUSTOMER', customer: session.customer },
      db: {
        customers: [session.customer],
        staffUsers: [],
        products,
        customizationOptions,
        quotations: quotationRows.map(mapQuotationRow),
        quotationOptions: qoRows.map(mapQuotationOptionRow),
        orders: orderRows.map(mapOrderRow),
        orderStatusHistory: historyRows.map(mapOrderHistoryRow),
        payments: paymentRows.map(mapPaymentRow),
        qualityInspections: inspectionRows.map(mapInspectionRow),
        materials: [],
        shipments: [],
        productMaterials: [],
        refundPolicies: policyRows.map(mapRefundPolicyRow),
        issuedDocuments: docRows.map(mapIssuedDocumentRow),
      },
    };
  }

  // STAFF session
  const [customerRows] = await pool.query(
    `SELECT c.customer_id, c.full_name, c.email,
            cp.phone, cp.default_address, cp.created_at
     FROM Customers c
     LEFT JOIN CustomerProfiles cp ON cp.customer_id = c.customer_id
     ORDER BY c.customer_id ASC`
  );
  const staffUsers =
    session.role === 'ADMIN'
      ? (
          await pool.query(
            'SELECT staff_id, full_name, email, role, created_at FROM StaffUsers ORDER BY staff_id ASC'
          )
        )[0].map(mapStaffRow)
      : [];

  const [quotationRows] = await pool.query(
    'SELECT * FROM Quotations ORDER BY quotation_id DESC'
  );
  const [qoRows] = await pool.query('SELECT * FROM QuotationOptions');
  const [orderRows] = await pool.query(
    `SELECT o.order_id, o.quotation_id, o.status, o.delivery_address,
            q.customer_id, q.accepted_at,
            (SELECT MIN(h.changed_at) FROM OrderStatusHistory h WHERE h.order_id = o.order_id) AS created_at
     FROM Orders o
     JOIN Quotations q ON q.quotation_id = o.quotation_id
     ORDER BY o.order_id DESC`
  );
  const [historyRows] = await pool.query(
    `SELECT h.*, hm.changed_by_role, hm.note
     FROM OrderStatusHistory h
     LEFT JOIN OrderStatusHistoryMeta hm ON hm.history_id = h.history_id
     ORDER BY h.history_id ASC`
  );
  const [paymentRows] = await pool.query(
    `SELECT p.*, pm.reference_note
     FROM Payments p
     LEFT JOIN PaymentMeta pm ON pm.payment_id = p.payment_id
     ORDER BY p.payment_id DESC`
  );
  const [inspectionRows] = await pool.query(
    `SELECT qi.*, qn.notes
     FROM QualityInspections qi
     LEFT JOIN QualityInspectionNotes qn ON qn.inspection_id = qi.inspection_id
     ORDER BY qi.inspection_id DESC`
  );
  const [materialRows] = await pool.query(
    `SELECT v.*, ms.low_stock_threshold
     FROM v_material_stock v
     LEFT JOIN MaterialSettings ms ON ms.material_id = v.material_id
     ORDER BY v.material_id ASC`
  );
  const [shipmentRows] = await pool.query(
    `SELECT s.*, sm.supplier_name
     FROM Shipments s
     LEFT JOIN ShipmentMeta sm ON sm.shipment_id = s.shipment_id
     ORDER BY s.received_at ASC, s.shipment_id ASC`
  );
  const [bomRows] = await pool.query('SELECT * FROM ProductMaterials');
  const [policyRows] = await pool.query('SELECT * FROM RefundPolicies ORDER BY policy_id ASC');
  const [docRows] = await pool.query('SELECT * FROM IssuedDocuments ORDER BY document_id DESC');

  return {
    setupRequired,
    session: { kind: 'STAFF', staff: session.staff },
    db: {
      customers: customerRows.map(mapCustomerRow),
      staffUsers,
      products,
      customizationOptions,
      quotations: quotationRows.map(mapQuotationRow),
      quotationOptions: qoRows.map(mapQuotationOptionRow),
      orders: orderRows.map(mapOrderRow),
      orderStatusHistory: historyRows.map(mapOrderHistoryRow),
      payments: paymentRows.map(mapPaymentRow),
      qualityInspections: inspectionRows.map(mapInspectionRow),
      materials: materialRows.map(mapMaterialRow),
      shipments: shipmentRows.map(mapShipmentRow),
      productMaterials: bomRows.map((r) => ({
        product_id: Number(r.product_id),
        material_id: Number(r.material_id),
        qty_required: Number(r.qty_required),
      })),
      refundPolicies: policyRows.map(mapRefundPolicyRow),
      issuedDocuments: docRows.map(mapIssuedDocumentRow),
    },
  };
}

async function runBusinessAnalyticsQueries(pool) {
  const [q1] = await pool.query(`
    SELECT
        c.customer_id,
        c.full_name,
        COUNT(DISTINCT o.order_id) AS order_count,
        ROUND(SUM(t.total_price),2) AS quoted_order_value,
        ROUND(SUM(COALESCE(b.paid_amount,0)),2) AS amount_paid,
        ROUND(SUM(COALESCE(b.outstanding_balance,0)),2) AS outstanding_balance
    FROM Customers c
    JOIN Quotations q ON q.customer_id=c.customer_id
    JOIN Orders o ON o.quotation_id=q.quotation_id
    JOIN v_quotation_totals t ON t.quotation_id=q.quotation_id
    LEFT JOIN v_order_balance b ON b.order_id=o.order_id
    GROUP BY c.customer_id,c.full_name
    ORDER BY quoted_order_value DESC
  `);

  const [q2] = await pool.query(`
    SELECT
        p.product_id,
        p.name AS product_name,
        COUNT(o.order_id) AS order_count,
        ROUND(AVG(t.total_price),2) AS average_order_value,
        ROUND(SUM(CASE WHEN o.status <> 'CANCELLED' THEN t.total_price ELSE 0 END),2)
            AS non_cancelled_order_value
    FROM Products p
    LEFT JOIN Quotations q ON q.product_id=p.product_id
    LEFT JOIN Orders o ON o.quotation_id=q.quotation_id
    LEFT JOIN v_quotation_totals t ON t.quotation_id=q.quotation_id
    GROUP BY p.product_id,p.name
    ORDER BY non_cancelled_order_value DESC
  `);

  const [q3] = await pool.query(`
    WITH monthly_sales AS (
        SELECT
            DATE_FORMAT(q.issued_at,'%Y-%m') AS sales_month,
            COUNT(o.order_id) AS orders_created,
            ROUND(SUM(t.total_price),2) AS quotation_value
        FROM Quotations q
        JOIN Orders o ON o.quotation_id=q.quotation_id
        JOIN v_quotation_totals t ON t.quotation_id=q.quotation_id
        GROUP BY DATE_FORMAT(q.issued_at,'%Y-%m')
    ),
    trend AS (
        SELECT
            sales_month,
            orders_created,
            quotation_value,
            LAG(quotation_value) OVER (ORDER BY sales_month) AS previous_month_value
        FROM monthly_sales
    )
    SELECT
        sales_month,
        orders_created,
        quotation_value,
        previous_month_value,
        CASE
            WHEN previous_month_value IS NULL OR previous_month_value=0 THEN NULL
            ELSE ROUND((quotation_value-previous_month_value)/previous_month_value*100,2)
        END AS month_over_month_pct
    FROM trend
    ORDER BY sales_month
  `);

  const [q4] = await pool.query(`
    WITH customer_value AS (
        SELECT
            c.customer_id,
            c.full_name,
            COUNT(o.order_id) AS order_count,
            SUM(t.total_price) AS lifetime_order_value
        FROM Customers c
        JOIN Quotations q ON q.customer_id=c.customer_id
        JOIN Orders o ON o.quotation_id=q.quotation_id
        JOIN v_quotation_totals t ON t.quotation_id=q.quotation_id
        WHERE o.status <> 'CANCELLED'
        GROUP BY c.customer_id,c.full_name
    )
    SELECT
        customer_id,
        full_name,
        order_count,
        ROUND(lifetime_order_value,2) AS lifetime_order_value,
        DENSE_RANK() OVER (ORDER BY lifetime_order_value DESC) AS value_rank
    FROM customer_value
    ORDER BY value_rank,customer_id
  `);

  const [q5] = await pool.query(`
    SELECT
        ms.material_id,
        ms.name,
        ms.unit,
        ms.stock_qty,
        ms.restock_qty,
        ms.restock_date,
        CASE
            WHEN ms.stock_qty=0 THEN 'OUT OF STOCK'
            WHEN ms.restock_qty IS NOT NULL AND ms.stock_qty < ms.restock_qty THEN 'REORDER'
            ELSE 'SUFFICIENT'
        END AS stock_status
    FROM v_material_stock ms
    ORDER BY
        CASE
            WHEN ms.stock_qty=0 THEN 1
            WHEN ms.restock_qty IS NOT NULL AND ms.stock_qty < ms.restock_qty THEN 2
            ELSE 3
        END,
        ms.name
  `);

  const [q6] = await pool.query(`
    SELECT
        o.order_id,
        o.status,
        c.full_name AS customer,
        p.name AS product,
        b.total_price,
        b.paid_amount,
        b.refunded_amount,
        b.outstanding_balance,
        ROUND(100*b.paid_amount/NULLIF(b.total_price,0),2) AS payment_coverage_pct
    FROM Orders o
    JOIN Quotations q ON q.quotation_id=o.quotation_id
    JOIN Customers c ON c.customer_id=q.customer_id
    JOIN Products p ON p.product_id=q.product_id
    JOIN v_order_balance b ON b.order_id=o.order_id
    ORDER BY payment_coverage_pct DESC,o.order_id
  `);

  const [q7] = await pool.query(`
    SELECT
        p.name AS product_name,
        co.option_group,
        co.option_value,
        COUNT(*) AS times_selected,
        ROUND(SUM(qo.extra_cost_at_quote),2) AS total_customization_value
    FROM QuotationOptions qo
    JOIN Quotations q ON q.quotation_id=qo.quotation_id
    JOIN Products p ON p.product_id=q.product_id
    JOIN CustomizationOptions co ON co.option_id=qo.option_id
    GROUP BY p.name,co.option_group,co.option_value
    ORDER BY total_customization_value DESC,times_selected DESC
  `);

  const [q8] = await pool.query(`
    SELECT
        order_id,
        customer_id,
        accepted_at,
        deposit_due_at,
        total_price,
        deposit_paid,
        ROUND(total_price*0.30,2) AS required_deposit,
        ROUND(GREATEST(total_price*0.30-deposit_paid,0),2) AS deposit_shortfall
    FROM v_overdue_deposits
    ORDER BY deposit_due_at
  `);

  const [q9] = await pool.query(`
    SELECT
        h.order_id,
        h.from_status,
        h.to_status,
        h.changed_at,
        ROW_NUMBER() OVER (PARTITION BY h.order_id ORDER BY h.changed_at,h.history_id)
            AS transition_number
    FROM OrderStatusHistory h
    ORDER BY h.order_id,transition_number
  `);

  const [[orderSummary]] = await pool.query(`
    SELECT
        COUNT(*) AS order_count,
        ROUND(COALESCE(SUM(total_price), 0), 2) AS total_quoted_value,
        ROUND(COALESCE(SUM(paid_amount), 0), 2) AS total_paid_amount,
        ROUND(COALESCE(SUM(refunded_amount), 0), 2) AS total_refunded_amount,
        ROUND(COALESCE(SUM(outstanding_balance), 0), 2) AS total_outstanding_balance
    FROM v_order_balance
  `);

  const [[overdueSummary]] = await pool.query(`
    SELECT
        COUNT(*) AS overdue_count,
        ROUND(COALESCE(SUM(GREATEST(total_price * 0.30 - deposit_paid, 0)), 0), 2) AS total_shortfall
    FROM v_overdue_deposits
  `);

  const [[stockSummary]] = await pool.query(`
    SELECT
        COUNT(*) AS material_count,
        SUM(CASE WHEN stock_qty = 0 THEN 1 ELSE 0 END) AS out_of_stock_count,
        SUM(CASE WHEN restock_qty IS NOT NULL AND stock_qty < restock_qty THEN 1 ELSE 0 END) AS reorder_count,
        ROUND(COALESCE(SUM(stock_qty), 0), 2) AS total_stock_units
    FROM v_material_stock
  `);

  const [customersMasked] = await pool.query(
    'SELECT customer_id, full_name_masked, email_masked FROM v_customers_masked ORDER BY customer_id ASC'
  );
  const [ordersMasked] = await pool.query(
    'SELECT order_id, status, delivery_address_masked FROM v_orders_masked ORDER BY order_id ASC'
  );

  return {
    q1,
    q2,
    q3,
    q4,
    q5,
    q6,
    q7,
    q8,
    q9,
    summary: {
      orderCount: Number(orderSummary?.order_count ?? 0),
      totalQuotedValue: Number(orderSummary?.total_quoted_value ?? 0),
      totalPaidAmount: Number(orderSummary?.total_paid_amount ?? 0),
      totalRefundedAmount: Number(orderSummary?.total_refunded_amount ?? 0),
      totalOutstandingBalance: Number(orderSummary?.total_outstanding_balance ?? 0),
      overdueCount: Number(overdueSummary?.overdue_count ?? 0),
      overdueShortfall: Number(overdueSummary?.total_shortfall ?? 0),
      materialCount: Number(stockSummary?.material_count ?? 0),
      outOfStockCount: Number(stockSummary?.out_of_stock_count ?? 0),
      reorderCount: Number(stockSummary?.reorder_count ?? 0),
      totalStockUnits: Number(stockSummary?.total_stock_units ?? 0),
    },
    kvkk: {
      customersMasked,
      ordersMasked,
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

export async function createAppServer({ dbConfig = {}, distDir = DEFAULT_DIST_DIR } = {}) {
  const pool = await initDatabase(dbConfig);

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
      const session = await getSessionFromRequest(pool, req);

      // Health check
      if (method === 'GET' && pathname === '/api/health') {
        await pool.query('SELECT 1');
        sendJson(res, 200, { ok: true, database: 'mysql' });
        return;
      }

      // Bootstrap state
      if (method === 'GET' && pathname === '/api/bootstrap') {
        const payload = await buildBootstrapPayload(pool, session);
        sendJson(res, 200, payload);
        return;
      }

      // Live SQL Lab 3 Business Analytics (03_business_queries.sql + Steve Conger & KVKK Views)
      if (method === 'GET' && pathname === '/api/analytics') {
        requireStaffRoles(session, STAFF_ROLES);
        const analytics = await runBusinessAnalyticsQueries(pool);
        sendJson(res, 200, {
          ok: true,
          queries: {
            q1: analytics.q1,
            q2: analytics.q2,
            q3: analytics.q3,
            q4: analytics.q4,
            q5: analytics.q5,
            q6: analytics.q6,
            q7: analytics.q7,
            q8: analytics.q8,
            q9: analytics.q9,
          },
          summary: analytics.summary,
          kvkk: analytics.kvkk,
        });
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

        if (!fullName) throw new HttpError(400, 'NAME_REQUIRED', 'Full name is required.');
        if (!email || !EMAIL_REGEX.test(email)) {
          throw new HttpError(400, 'INVALID_EMAIL', 'Please enter a valid email address.');
        }
        if (password.length < 6) {
          throw new HttpError(400, 'PASSWORD_TOO_SHORT', 'Password must be at least 6 characters.');
        }

        const [existing] = await pool.execute(
          'SELECT customer_id FROM Customers WHERE LOWER(email) = ?',
          [email]
        );
        if (existing.length > 0) {
          throw new HttpError(409, 'EMAIL_EXISTS', 'This email address is already registered.');
        }

        const pwHash = hashPassword(password);
        const customerId = await runTransaction(pool, async (conn) => {
          const [resInsert] = await conn.execute(
            'INSERT INTO Customers (full_name, email, password_hash) VALUES (?, ?, ?)',
            [fullName, email, pwHash]
          );
          const cid = Number(resInsert.insertId);
          await conn.execute(
            'INSERT INTO CustomerProfiles (customer_id, phone, default_address) VALUES (?, ?, ?)',
            [cid, phone || null, defaultAddress || null]
          );
          return cid;
        });

        const token = await createSession(pool, {
          accountType: 'CUSTOMER',
          accountId: customerId,
          role: 'CUSTOMER',
        });

        const [custRows] = await pool.execute(
          `SELECT c.customer_id, c.full_name, c.email, cp.phone, cp.default_address, cp.created_at
           FROM Customers c
           LEFT JOIN CustomerProfiles cp ON cp.customer_id = c.customer_id
           WHERE c.customer_id = ?`,
          [customerId]
        );
        sendJson(
          res,
          201,
          { ok: true, id: customerId, customer: mapCustomerRow(custRows[0]) },
          { 'Set-Cookie': buildSessionCookie(token) }
        );
        return;
      }

      // Customer Login (supports PBKDF2-HMAC-SHA256 from 02_data_seed.sql and scrypt)
      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        if (!email || !password) {
          throw new HttpError(400, 'CREDENTIALS_REQUIRED', 'Email and password are required.');
        }
        const [rows] = await pool.execute(
          `SELECT c.customer_id, c.full_name, c.email, c.password_hash,
                  cp.phone, cp.default_address, cp.created_at
           FROM Customers c
           LEFT JOIN CustomerProfiles cp ON cp.customer_id = c.customer_id
           WHERE LOWER(c.email) = ?`,
          [email]
        );
        const row = rows[0];
        if (!row || !verifyPassword(password, row.password_hash)) {
          throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
        }
        const token = await createSession(pool, {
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
          await deleteSession(pool, session.token);
        }
        sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildClearSessionCookie() });
        return;
      }

      // Customer Profile Update
      if (method === 'PATCH' && pathname === '/api/auth/profile') {
        const custSession = requireCustomer(session);
        const body = await readJsonBody(req);
        const fullName = String(body.fullName ?? '').trim();
        const phone = body.phone !== undefined ? String(body.phone).trim() || null : undefined;
        const defaultAddress =
          body.defaultAddress !== undefined
            ? String(body.defaultAddress).trim() || null
            : undefined;
        const newPassword = body.newPassword ? String(body.newPassword) : '';
        const currentPassword = body.currentPassword ? String(body.currentPassword) : '';

        if (!fullName) {
          throw new HttpError(400, 'NAME_REQUIRED', 'Full name cannot be empty.');
        }

        const [existingRows] = await pool.execute(
          `SELECT c.*, cp.phone, cp.default_address
           FROM Customers c
           LEFT JOIN CustomerProfiles cp ON cp.customer_id = c.customer_id
           WHERE c.customer_id = ?`,
          [custSession.accountId]
        );
        const existingRow = existingRows[0];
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

        await runTransaction(pool, async (conn) => {
          await conn.execute(
            'UPDATE Customers SET full_name = ?, password_hash = ? WHERE customer_id = ?',
            [fullName, nextHash, custSession.accountId]
          );
          await conn.execute(
            `INSERT INTO CustomerProfiles (customer_id, phone, default_address)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE phone = VALUES(phone), default_address = VALUES(default_address)`,
            [
              custSession.accountId,
              phone !== undefined ? phone : existingRow.phone ?? null,
              defaultAddress !== undefined ? defaultAddress : existingRow.default_address ?? null,
            ]
          );
        });

        const [updatedRows] = await pool.execute(
          `SELECT c.customer_id, c.full_name, c.email, cp.phone, cp.default_address, cp.created_at
           FROM Customers c
           LEFT JOIN CustomerProfiles cp ON cp.customer_id = c.customer_id
           WHERE c.customer_id = ?`,
          [custSession.accountId]
        );
        sendJson(res, 200, { ok: true, customer: mapCustomerRow(updatedRows[0]) });
        return;
      }

      // Customer Delete Own Account (ON DELETE RESTRICT)
      if (method === 'DELETE' && pathname === '/api/auth/account') {
        const custSession = requireCustomer(session);
        const cid = custSession.accountId;

        const [[qRow]] = await pool.execute(
          'SELECT COUNT(*) AS count FROM Quotations WHERE customer_id = ?',
          [cid]
        );
        if (Number(qRow.count) > 0) {
          throw new HttpError(
            409,
            'ACCOUNT_HAS_RECORDS',
            'Accounts with existing quotations or orders cannot be deleted.'
          );
        }

        await runTransaction(pool, async (conn) => {
          await deleteAccountSessions(conn, 'CUSTOMER', cid);
          await conn.execute('DELETE FROM Customers WHERE customer_id = ?', [cid]);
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

        if (!fullName) throw new HttpError(400, 'NAME_REQUIRED', 'Full name is required.');
        if (!email || !EMAIL_REGEX.test(email)) {
          throw new HttpError(400, 'INVALID_EMAIL', 'Please enter a valid email address.');
        }
        if (password.length < 6) {
          throw new HttpError(400, 'PASSWORD_TOO_SHORT', 'Password must be at least 6 characters.');
        }

        const staff = await runTransaction(pool, async (conn) => {
          const [[cnt]] = await conn.query('SELECT COUNT(*) AS count FROM StaffUsers FOR UPDATE');
          if (Number(cnt.count) > 0) {
            throw new HttpError(
              403,
              'SETUP_ALREADY_COMPLETE',
              'Initial store owner account has already been configured.'
            );
          }
          const [ins] = await conn.execute(
            `INSERT INTO StaffUsers (full_name, email, password_hash, role)
             VALUES (?, ?, ?, 'ADMIN')`,
            [fullName, email, hashPassword(password)]
          );
          const staffId = Number(ins.insertId);
          const [rows] = await conn.execute(
            'SELECT staff_id, full_name, email, role, created_at FROM StaffUsers WHERE staff_id = ?',
            [staffId]
          );
          return mapStaffRow(rows[0]);
        });

        const token = await createSession(pool, {
          accountType: 'STAFF',
          accountId: staff.staff_id,
          role: 'ADMIN',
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
        const [rows] = await pool.execute('SELECT * FROM StaffUsers WHERE LOWER(email) = ?', [
          email,
        ]);
        const row = rows[0];
        if (!row || !verifyPassword(password, row.password_hash)) {
          throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid staff email or password.');
        }
        const token = await createSession(pool, {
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

        let [rows] = await pool.execute('SELECT * FROM StaffUsers WHERE LOWER(email) = ?', [
          roleMeta.email,
        ]);
        let staffRow = rows[0];
        if (!staffRow) {
          const [ins] = await pool.execute(
            `INSERT INTO StaffUsers (full_name, email, password_hash, role)
             VALUES (?, ?, ?, ?)`,
            [roleMeta.name, roleMeta.email, hashPassword('geppetto2026'), role]
          );
          [rows] = await pool.execute('SELECT * FROM StaffUsers WHERE staff_id = ?', [
            Number(ins.insertId),
          ]);
          staffRow = rows[0];
        }

        const token = await createSession(pool, {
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

        if (!fullName) throw new HttpError(400, 'NAME_REQUIRED', 'Full name is required.');
        if (!email || !EMAIL_REGEX.test(email)) {
          throw new HttpError(400, 'INVALID_EMAIL', 'Please enter a valid email address.');
        }
        if (password.length < 6) {
          throw new HttpError(400, 'PASSWORD_TOO_SHORT', 'Password must be at least 6 characters.');
        }
        if (!STAFF_ROLES.includes(role)) {
          throw new HttpError(400, 'INVALID_INPUT', 'Invalid staff role.');
        }

        const [existing] = await pool.execute(
          'SELECT staff_id FROM StaffUsers WHERE LOWER(email) = ?',
          [email]
        );
        if (existing.length > 0) {
          throw new HttpError(409, 'EMAIL_EXISTS', 'A staff member with this email already exists.');
        }

        const [ins] = await pool.execute(
          `INSERT INTO StaffUsers (full_name, email, password_hash, role)
           VALUES (?, ?, ?, ?)`,
          [fullName, email, hashPassword(password), role]
        );
        const staffId = Number(ins.insertId);
        const [rows] = await pool.execute(
          'SELECT staff_id, full_name, email, role, created_at FROM StaffUsers WHERE staff_id = ?',
          [staffId]
        );
        sendJson(res, 201, { ok: true, id: staffId, staff: mapStaffRow(rows[0]) });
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

        const [rows] = await pool.execute('SELECT * FROM StaffUsers WHERE staff_id = ?', [targetId]);
        const target = rows[0];
        if (!target) throw new HttpError(404, 'NOT_FOUND', 'Staff user not found.');

        if (target.role === 'ADMIN') {
          const [[cnt]] = await pool.query(
            "SELECT COUNT(*) AS count FROM StaffUsers WHERE role = 'ADMIN'"
          );
          if (Number(cnt.count) <= 1) {
            throw new HttpError(409, 'LAST_ADMIN_REQUIRED', 'At least one admin account must remain.');
          }
        }

        await runTransaction(pool, async (conn) => {
          await deleteAccountSessions(conn, 'STAFF', targetId);
          await conn.execute('DELETE FROM StaffUsers WHERE staff_id = ?', [targetId]);
        });
        sendJson(res, 200, { ok: true });
        return;
      }

      // Customer: Request Quotation (prices frozen in base_price_at_quote & extra_cost_at_quote)
      if (method === 'POST' && pathname === '/api/quotations') {
        const custSession = requireCustomer(session);
        const body = await readJsonBody(req);
        const productId = parseIntParam(body.productId, 'product ID');
        const rawOptionIds = Array.isArray(body.optionIds) ? body.optionIds : [];

        const [prodRows] = await pool.execute(
          `SELECT p.*, pm.default_delivery_fee
           FROM Products p
           LEFT JOIN ProductCatalogMeta pm ON pm.product_id = p.product_id
           WHERE p.product_id = ?`,
          [productId]
        );
        const productRow = prodRows[0];
        if (!productRow) {
          throw new HttpError(404, 'NOT_FOUND', 'Selected product was not found.');
        }
        const mappedProduct = mapProductRow(productRow);

        const [productOptRows] = await pool.execute(
          'SELECT option_id, extra_cost FROM CustomizationOptions WHERE product_id = ?',
          [productId]
        );
        const optCostMap = new Map(productOptRows.map((o) => [Number(o.option_id), Number(o.extra_cost)]));
        const parsedOptionIds = rawOptionIds.map((x) => Number(x));
        if (parsedOptionIds.some((id) => !Number.isInteger(id) || !optCostMap.has(id))) {
          throw new HttpError(
            400,
            'INVALID_OPTION',
            'One or more selected customization options do not belong to this product.'
          );
        }
        const uniqueOptionIds = Array.from(new Set(parsedOptionIds));
        if (productOptRows.length > 0 && uniqueOptionIds.length === 0) {
          throw new HttpError(
            400,
            'INVALID_INPUT',
            'Please select at least one customization option for this product.'
          );
        }

        const quotationId = await runTransaction(pool, async (conn) => {
          const [ins] = await conn.execute(
            `INSERT INTO Quotations
               (customer_id, product_id, revision_of, base_price_at_quote, delivery_fee, status, issued_at, valid_until, accepted_at)
             VALUES (?, ?, NULL, ?, ?, 'ISSUED', NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), NULL)`,
            [
              custSession.accountId,
              productId,
              mappedProduct.base_price,
              mappedProduct.default_delivery_fee,
              QUOTATION_VALIDITY_DAYS,
            ]
          );
          const qId = Number(ins.insertId);
          for (const optId of uniqueOptionIds) {
            await conn.execute(
              'INSERT INTO QuotationOptions (quotation_id, option_id, extra_cost_at_quote) VALUES (?, ?, ?)',
              [qId, optId, optCostMap.get(optId) ?? 0]
            );
          }
          return qId;
        });

        sendJson(res, 201, { ok: true, id: quotationId });
        return;
      }

      // Customer: Accept Quotation -> Order (supports BR-12 revision upgrade on existing CONFIRMED order)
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

        const orderId = await runTransaction(pool, async (conn) => {
          const [qRows] = await conn.execute(
            'SELECT * FROM Quotations WHERE quotation_id = ? FOR UPDATE',
            [quotationId]
          );
          const quotation = qRows[0];
          if (!quotation) throw new HttpError(404, 'NOT_FOUND', 'Quotation not found.');
          if (Number(quotation.customer_id) !== custSession.accountId) {
            throw new HttpError(403, 'FORBIDDEN', 'You can only accept your own quotations.');
          }

          const [existingOrders] = await conn.execute(
            'SELECT * FROM Orders WHERE quotation_id = ?',
            [quotationId]
          );
          const check = canAcceptQuotation(quotation, existingOrders);
          if (!check.allowed) {
            throw new HttpError(409, check.code, check.message);
          }

          // Mark quotation ACCEPTED within [issued_at, valid_until]
          await conn.execute(
            "UPDATE Quotations SET status = 'ACCEPTED', accepted_at = NOW() WHERE quotation_id = ?",
            [quotationId]
          );

          // Check if an ancestor revision already has an active CONFIRMED order (BR-12)
          const [chainOrders] = await conn.execute(
            `WITH RECURSIVE chain AS (
               SELECT quotation_id, revision_of FROM Quotations WHERE quotation_id = ?
               UNION ALL
               SELECT q.quotation_id, q.revision_of FROM Quotations q JOIN chain c ON q.quotation_id = c.revision_of
             )
             SELECT o.order_id, o.status
             FROM chain c
             JOIN Orders o ON o.quotation_id = c.quotation_id
             WHERE o.status <> 'CANCELLED'
             LIMIT 1`,
            [quotationId]
          );

          if (chainOrders.length > 0) {
            const activeOrder = chainOrders[0];
            await conn.execute(
              'UPDATE Orders SET quotation_id = ?, delivery_address = ? WHERE order_id = ?',
              [quotationId, deliveryAddress, activeOrder.order_id]
            );
            return Number(activeOrder.order_id);
          }

          // trg_orders_ai automatically logs CONFIRMED into OrderStatusHistory when triggers are active
          const [orderIns] = await conn.execute(
            `INSERT INTO Orders (quotation_id, status, delivery_address)
             VALUES (?, 'CONFIRMED', ?)`,
            [quotationId, deliveryAddress]
          );
          const newOrderId = Number(orderIns.insertId);
          if (!(await hasTrigger(conn, 'trg_orders_ai'))) {
            await conn.execute(
              `INSERT INTO OrderStatusHistory (order_id, from_status, to_status)
               VALUES (?, NULL, 'CONFIRMED')`,
              [newOrderId]
            );
          }
          const [[histRow]] = await conn.execute(
            'SELECT MAX(history_id) AS hid FROM OrderStatusHistory WHERE order_id = ?',
            [newOrderId]
          );
          if (histRow?.hid) {
            await conn.execute(
              `INSERT INTO OrderStatusHistoryMeta (history_id, changed_by_role, note)
               VALUES (?, 'CUSTOMER', ?)`,
              [histRow.hid, `Quotation #Q-${quotationId} accepted by customer.`]
            );
          }
          return newOrderId;
        });

        sendJson(res, 201, { ok: true, id: orderId });
        return;
      }

      // Customer: Pay Deposit or Balance (trg_payments_bi enforces rules)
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

        const result = await runTransaction(pool, async (conn) => {
          const [orderRows] = await conn.execute(
            `SELECT o.*, q.customer_id, q.accepted_at
             FROM Orders o
             JOIN Quotations q ON q.quotation_id = o.quotation_id
             WHERE o.order_id = ? FOR UPDATE`,
            [orderId]
          );
          const order = orderRows[0];
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
          if (Number(order.customer_id) !== custSession.accountId) {
            throw new HttpError(403, 'FORBIDDEN', 'You can only pay for your own orders.');
          }
          if (order.status === 'CANCELLED') {
            throw new HttpError(409, 'ORDER_CANCELLED', 'Cannot pay for a cancelled order.');
          }

          const [qRows] = await conn.execute(
            'SELECT * FROM Quotations WHERE quotation_id = ?',
            [order.quotation_id]
          );
          const quotation = qRows[0];
          if (!quotation) throw new HttpError(404, 'NOT_FOUND', 'Linked quotation not found.');

          const { pricing } = await getQuotationPricingFromDb(conn, quotation);
          const [allPayments] = await conn.execute('SELECT * FROM Payments WHERE order_id = ?', [
            orderId,
          ]);
          const mappedOrder = mapOrderRow(order);
          const financials = calculateOrderFinancials(mappedOrder, pricing, allPayments.map(mapPaymentRow));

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

          const [payIns] = await conn.execute(
            'INSERT INTO Payments (order_id, payment_type, amount) VALUES (?, ?, ?)',
            [orderId, paymentType, amount]
          );
          const paymentId = Number(payIns.insertId);
          await conn.execute(
            'INSERT INTO PaymentMeta (payment_id, reference_note) VALUES (?, ?)',
            [paymentId, referenceNote]
          );

          return { paymentId, amount };
        });

        sendJson(res, 201, { ok: true, id: result.paymentId, amount: result.amount });
        return;
      }

      // Customer / Staff: View Orders (BR-07)
      if (method === 'GET' && pathname === '/api/orders') {
        const auth = requireSession(session);
        const [orders] =
          auth.accountType === 'CUSTOMER'
            ? await pool.execute(
                `SELECT o.*, q.customer_id, q.accepted_at
                 FROM Orders o
                 JOIN Quotations q ON q.quotation_id = o.quotation_id
                 WHERE q.customer_id = ?
                 ORDER BY o.order_id DESC`,
                [auth.accountId]
              )
            : await pool.query(
                `SELECT o.*, q.customer_id, q.accepted_at
                 FROM Orders o
                 JOIN Quotations q ON q.quotation_id = o.quotation_id
                 ORDER BY o.order_id DESC`
              );
        sendJson(res, 200, { ok: true, orders: orders.map(mapOrderRow) });
        return;
      }

      // Customer: Cancel Order (trg_orders_bu enforces BR-08/BR-09, trg_orders_au logs history)
      const cancelMatch = pathname.match(/^\/api\/orders\/(\d+)\/cancel$/);
      if ((method === 'POST' || method === 'PATCH') && cancelMatch) {
        const custSession = requireCustomer(session);
        const orderId = parseIntParam(cancelMatch[1], 'order ID');

        await runTransaction(pool, async (conn) => {
          const [orderRows] = await conn.execute(
            `SELECT o.*, q.customer_id
             FROM Orders o
             JOIN Quotations q ON q.quotation_id = o.quotation_id
             WHERE o.order_id = ? FOR UPDATE`,
            [orderId]
          );
          const order = orderRows[0];
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
          if (Number(order.customer_id) !== custSession.accountId) {
            throw new HttpError(403, 'FORBIDDEN', 'You can only cancel your own orders.');
          }
          const [[optCountRow]] = await conn.execute(
            'SELECT COUNT(*) AS count FROM QuotationOptions WHERE quotation_id = ?',
            [order.quotation_id]
          );
          const check = canCancelOrder(order, Number(optCountRow.count));
          if (!check.allowed) {
            throw new HttpError(409, check.code, check.message);
          }

          await conn.execute("UPDATE Orders SET status = 'CANCELLED' WHERE order_id = ?", [orderId]);
          if (!(await hasTrigger(conn, 'trg_orders_au'))) {
            await conn.execute(
              `INSERT INTO OrderStatusHistory (order_id, from_status, to_status)
               VALUES (?, ?, 'CANCELLED')`,
              [orderId, order.status]
            );
          }
          const [[histRow]] = await conn.execute(
            'SELECT MAX(history_id) AS hid FROM OrderStatusHistory WHERE order_id = ?',
            [orderId]
          );
          if (histRow?.hid) {
            await conn.execute(
              `INSERT INTO OrderStatusHistoryMeta (history_id, changed_by_role, note)
               VALUES (?, 'CUSTOMER', ?)`,
              [histRow.hid, check.message]
            );
          }
        });

        sendJson(res, 200, { ok: true });
        return;
      }

      // Accountant / Admin: Create Design Revision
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

        const newQuotationId = await runTransaction(pool, async (conn) => {
          const [sRows] = await conn.execute(
            'SELECT * FROM Quotations WHERE quotation_id = ? FOR UPDATE',
            [sourceId]
          );
          const source = sRows[0];
          if (!source) throw new HttpError(404, 'NOT_FOUND', 'Source quotation not found.');
          if (source.status === 'SUPERSEDED') {
            throw new HttpError(
              409,
              'ALREADY_SUPERSEDED',
              'Cannot revise an already superseded quotation.'
            );
          }

          const [productOptRows] = await conn.execute(
            'SELECT option_id, extra_cost FROM CustomizationOptions WHERE product_id = ?',
            [source.product_id]
          );
          const optCostMap = new Map(productOptRows.map((o) => [Number(o.option_id), Number(o.extra_cost)]));
          const uniqueOptionIds = Array.from(
            new Set(rawOptionIds.map((x) => Number(x)).filter((x) => optCostMap.has(x)))
          );
          if (productOptRows.length > 0 && uniqueOptionIds.length === 0) {
            throw new HttpError(
              400,
              'INVALID_INPUT',
              'Revised quotation must include at least one customization option.'
            );
          }

          await conn.execute(
            "UPDATE Quotations SET status = 'SUPERSEDED' WHERE quotation_id = ?",
            [sourceId]
          );

          const [ins] = await conn.execute(
            `INSERT INTO Quotations
               (customer_id, product_id, revision_of, base_price_at_quote, delivery_fee, status, issued_at, valid_until, accepted_at)
             VALUES (?, ?, ?, ?, ?, 'ISSUED', NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), NULL)`,
            [
              source.customer_id,
              source.product_id,
              sourceId,
              source.base_price_at_quote,
              roundCurrency(deliveryFee),
              QUOTATION_VALIDITY_DAYS,
            ]
          );
          const qId = Number(ins.insertId);
          for (const optId of uniqueOptionIds) {
            await conn.execute(
              'INSERT INTO QuotationOptions (quotation_id, option_id, extra_cost_at_quote) VALUES (?, ?, ?)',
              [qId, optId, optCostMap.get(optId) ?? 0]
            );
          }
          return qId;
        });

        sendJson(res, 201, { ok: true, id: newQuotationId });
        return;
      }

      // Accountant / Admin: Issue Refund (trg_payments_bi enforces RefundPolicies)
      const refundMatch = pathname.match(/^\/api\/orders\/(\d+)\/refunds?$/);
      if (method === 'POST' && refundMatch) {
        requireStaffRoles(session, ['ADMIN', 'ACCOUNTANT']);
        const orderId = parseIntParam(refundMatch[1], 'order ID');
        const body = await readJsonBody(req);
        const amount = Number(body.amount);
        const note = String(body.note ?? '').trim() || 'Cancellation refund issued by Accountant';

        const paymentId = await runTransaction(pool, async (conn) => {
          const [orderRows] = await conn.execute(
            `SELECT o.*, q.customer_id, q.accepted_at
             FROM Orders o
             JOIN Quotations q ON q.quotation_id = o.quotation_id
             WHERE o.order_id = ? FOR UPDATE`,
            [orderId]
          );
          const order = orderRows[0];
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
          if (order.status !== 'CANCELLED') {
            throw new HttpError(
              409,
              'REFUND_REQUIRES_CANCELLED',
              'Refunds can only be issued for cancelled orders.'
            );
          }

          const [cancelHistRows] = await conn.execute(
            `SELECT from_status, changed_at
             FROM OrderStatusHistory
             WHERE order_id = ? AND to_status = 'CANCELLED'
             ORDER BY history_id DESC LIMIT 1`,
            [orderId]
          );
          const cancelHist = cancelHistRows[0];
          let refundPercent = 100;
          if (cancelHist?.from_status) {
            const [polRows] = await conn.execute(
              `SELECT refund_percent
               FROM RefundPolicies
               WHERE from_status = ? AND effective_from <= ?
               ORDER BY effective_from DESC LIMIT 1`,
              [cancelHist.from_status, cancelHist.changed_at]
            );
            if (polRows[0]) {
              refundPercent = Number(polRows[0].refund_percent);
            }
          }

          const [qRows] = await conn.execute(
            'SELECT * FROM Quotations WHERE quotation_id = ?',
            [order.quotation_id]
          );
          const { pricing } = await getQuotationPricingFromDb(conn, qRows[0]);
          const [orderPayments] = await conn.execute(
            'SELECT * FROM Payments WHERE order_id = ?',
            [orderId]
          );
          const financials = calculateOrderFinancials(
            mapOrderRow(order),
            pricing,
            orderPayments.map(mapPaymentRow)
          );
          const maxPolicyRefund = roundCurrency(
            Math.max(0, (financials.grossPaid * refundPercent) / 100 - financials.refundTotal)
          );

          const err = validateRefundAmount(amount, maxPolicyRefund);
          if (err) throw new HttpError(400, err.code, err.message);

          const [payIns] = await conn.execute(
            "INSERT INTO Payments (order_id, payment_type, amount) VALUES (?, 'REFUND', ?)",
            [orderId, roundCurrency(amount)]
          );
          const pId = Number(payIns.insertId);
          await conn.execute('INSERT INTO PaymentMeta (payment_id, reference_note) VALUES (?, ?)', [
            pId,
            note,
          ]);
          return pId;
        });

        sendJson(res, 201, { ok: true, id: paymentId });
        return;
      }

      // Production / QC / Admin: Order Status Transition (MySQL triggers enforce BR-04, BR-05 FIFO, BR-06, BR-10, BR-11, BR-12)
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

        await runTransaction(pool, async (conn) => {
          const [orderRows] = await conn.execute(
            'SELECT * FROM Orders WHERE order_id = ? FOR UPDATE',
            [orderId]
          );
          const order = orderRows[0];
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');

          if (staffSession.role === 'QUALITY_INSPECTOR') {
            if (!(order.status === 'QUALITY_CHECK' && targetStatus === 'READY_FOR_DELIVERY')) {
              throw new HttpError(
                403,
                'FORBIDDEN',
                'Quality Inspectors may only release QUALITY_CHECK orders to READY_FOR_DELIVERY.'
              );
            }
          }

          const triggerActive = await hasTrigger(conn, 'trg_orders_bu');
          if (!triggerActive) {
            const [qRows] = await conn.execute(
              'SELECT * FROM Quotations WHERE quotation_id = ?',
              [order.quotation_id]
            );
            const quotation = qRows[0];
            if (!quotation) throw new HttpError(404, 'NOT_FOUND', 'Linked quotation not found.');

            const { pricing } = await getQuotationPricingFromDb(conn, quotation);
            const [orderPayments] = await conn.execute(
              'SELECT * FROM Payments WHERE order_id = ?',
              [orderId]
            );
            const financials = calculateOrderFinancials(
              mapOrderRow({ ...order, customer_id: quotation.customer_id, accepted_at: quotation.accepted_at }),
              pricing,
              orderPayments.map(mapPaymentRow)
            );

            if (order.status === 'CONFIRMED' && targetStatus === 'IN_PRODUCTION') {
              const [bomRows] = await conn.execute(
                'SELECT * FROM ProductMaterials WHERE product_id = ? ORDER BY material_id',
                [quotation.product_id]
              );
              const [matRows] = await conn.execute('SELECT * FROM v_material_stock');
              const readiness = evaluateProductionReadiness(
                order,
                financials,
                bomRows,
                matRows.map(mapMaterialRow)
              );
              if (!readiness.canStart) {
                throw new HttpError(
                  409,
                  readiness.blockingCode || 'PRODUCTION_BLOCKED',
                  readiness.blockingReasons.join(' ')
                );
              }
              for (const bom of bomRows) {
                let toDeduct = Number(bom.qty_required);
                const [batches] = await conn.execute(
                  'SELECT shipment_id, qty_remaining FROM Shipments WHERE material_id = ? AND qty_remaining > 0 ORDER BY received_at ASC, shipment_id ASC FOR UPDATE',
                  [bom.material_id]
                );
                for (const batch of batches) {
                  if (toDeduct <= 0) break;
                  const avail = Number(batch.qty_remaining);
                  const take = Math.min(toDeduct, avail);
                  await conn.execute('UPDATE Shipments SET qty_remaining = ? WHERE shipment_id = ?', [
                    Math.round((avail - take) * 1000) / 1000,
                    batch.shipment_id,
                  ]);
                  toDeduct = Math.round((toDeduct - take) * 1000) / 1000;
                }
              }
            } else if (order.status === 'IN_PRODUCTION' && targetStatus === 'QUALITY_CHECK') {
              // valid
            } else if (order.status === 'QUALITY_CHECK' && targetStatus === 'READY_FOR_DELIVERY') {
              const [inspections] = await conn.execute(
                'SELECT * FROM QualityInspections WHERE order_id = ?',
                [orderId]
              );
              const [history] = await conn.execute(
                'SELECT * FROM OrderStatusHistory WHERE order_id = ?',
                [orderId]
              );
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
              // valid
            } else {
              throw new HttpError(
                409,
                'INVALID_TRANSITION',
                `Invalid order status transition: ${order.status} -> ${targetStatus}.`
              );
            }
          }

          await conn.execute('UPDATE Orders SET status = ? WHERE order_id = ?', [
            targetStatus,
            orderId,
          ]);

          if (!(await hasTrigger(conn, 'trg_orders_au'))) {
            await conn.execute(
              `INSERT INTO OrderStatusHistory (order_id, from_status, to_status)
               VALUES (?, ?, ?)`,
              [orderId, order.status, targetStatus]
            );
          }

          const [[histRow]] = await conn.execute(
            'SELECT MAX(history_id) AS hid FROM OrderStatusHistory WHERE order_id = ?',
            [orderId]
          );
          if (histRow?.hid) {
            await conn.execute(
              `INSERT INTO OrderStatusHistoryMeta (history_id, changed_by_role, note)
               VALUES (?, ?, ?)`,
              [histRow.hid, staffSession.role, note || `Order moved to ${targetStatus}.`]
            );
          }
        });

        sendJson(res, 200, { ok: true });
        return;
      }

      // Production / Accountant / Admin: Issue Gap-Free Invoice via sp_issue_invoice (or fallback)
      const invoiceMatch = pathname.match(/^\/api\/orders\/(\d+)\/invoice$/);
      if (method === 'POST' && invoiceMatch) {
        requireStaffRoles(session, ['ADMIN', 'ACCOUNTANT', 'PRODUCTION_MANAGER']);
        const orderId = parseIntParam(invoiceMatch[1], 'order ID');
        if (await hasProcedure(pool, 'sp_issue_invoice')) {
          const [resultSets] = await pool.query('CALL sp_issue_invoice(?)', [orderId]);
          const row = Array.isArray(resultSets?.[0]) ? resultSets[0][0] : null;
          sendJson(res, 201, {
            ok: true,
            doc_year: row?.doc_year,
            doc_number: row?.doc_number,
          });
        } else {
          const inv = await runTransaction(pool, async (conn) => {
            const [orders] = await conn.execute(
              "SELECT order_id FROM Orders WHERE order_id = ? AND status <> 'CANCELLED' FOR SHARE",
              [orderId]
            );
            if (orders.length === 0) {
              throw new HttpError(409, 'BUSINESS_RULE_VIOLATION', 'Order not found or cancelled');
            }
            const year = new Date().getUTCFullYear();
            await conn.execute(
              `INSERT INTO DocumentSequences (doc_type, doc_year, last_number)
               VALUES ('INVOICE', ?, 1)
               ON DUPLICATE KEY UPDATE last_number = last_number + 1`,
              [year]
            );
            const [[seq]] = await conn.execute(
              "SELECT last_number FROM DocumentSequences WHERE doc_type = 'INVOICE' AND doc_year = ? FOR UPDATE",
              [year]
            );
            const docNumber = Number(seq.last_number);
            await conn.execute(
              "INSERT INTO IssuedDocuments (doc_type, doc_year, doc_number, order_id) VALUES ('INVOICE', ?, ?, ?)",
              [year, docNumber, orderId]
            );
            return { doc_year: year, doc_number: docNumber };
          });
          sendJson(res, 201, { ok: true, ...inv });
        }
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

        const inspectionId = await runTransaction(pool, async (conn) => {
          const [orderRows] = await conn.execute(
            'SELECT * FROM Orders WHERE order_id = ? FOR UPDATE',
            [orderId]
          );
          const order = orderRows[0];
          if (!order) throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
          if (order.status !== 'QUALITY_CHECK') {
            throw new HttpError(
              409,
              'INVALID_STATUS',
              'Quality inspections can only be logged for orders in QUALITY_CHECK.'
            );
          }

          const [ins] = await conn.execute(
            'INSERT INTO QualityInspections (order_id, result) VALUES (?, ?)',
            [orderId, result]
          );
          const inspId = Number(ins.insertId);
          await conn.execute(
            'INSERT INTO QualityInspectionNotes (inspection_id, notes) VALUES (?, ?)',
            [inspId, notes]
          );

          if (result === 'FAIL') {
            await conn.execute("UPDATE Orders SET status = 'IN_PRODUCTION' WHERE order_id = ?", [
              orderId,
            ]);
            if (!(await hasTrigger(conn, 'trg_orders_au'))) {
              await conn.execute(
                `INSERT INTO OrderStatusHistory (order_id, from_status, to_status)
                 VALUES (?, 'QUALITY_CHECK', 'IN_PRODUCTION')`,
                [orderId]
              );
            }
            const [[histRow]] = await conn.execute(
              'SELECT MAX(history_id) AS hid FROM OrderStatusHistory WHERE order_id = ?',
              [orderId]
            );
            if (histRow?.hid) {
              await conn.execute(
                `INSERT INTO OrderStatusHistoryMeta (history_id, changed_by_role, note)
                 VALUES (?, 'QUALITY_INSPECTOR', ?)`,
                [histRow.hid, `QC FAIL — returned to production for rework: ${notes}`]
              );
            }
          }

          return inspId;
        });

        sendJson(res, 201, { ok: true, id: inspectionId });
        return;
      }

      // Warehouse / Admin: Create Material
      if (method === 'POST' && pathname === '/api/materials') {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const body = await readJsonBody(req);
        const name = String(body.name ?? '').trim();
        const unit = String(body.unit ?? '').trim().toUpperCase();
        const qtyOnHand = Number(body.qtyOnHand);
        const lowStockThreshold = Number(body.lowStockThreshold);

        if (!name || !unit) {
          throw new HttpError(400, 'INVALID_INPUT', 'Material name and unit are required.');
        }
        if (!MATERIAL_UNITS.includes(unit)) {
          throw new HttpError(
            400,
            'INVALID_INPUT',
            `Unit must be one of: ${MATERIAL_UNITS.join(', ')}.`
          );
        }
        const stockErr = validateMaterialStockInput(qtyOnHand);
        if (stockErr) throw new HttpError(400, stockErr.code, stockErr.message);
        if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
          throw new HttpError(400, 'INVALID_INPUT', 'Alert threshold must be 0 or greater.');
        }

        const materialId = await runTransaction(pool, async (conn) => {
          const [ins] = await conn.execute(
            'INSERT INTO Materials (name, unit, restock_qty, restock_date) VALUES (?, ?, NULL, NULL)',
            [name, unit]
          );
          const mId = Number(ins.insertId);
          await conn.execute(
            'INSERT INTO MaterialSettings (material_id, low_stock_threshold) VALUES (?, ?)',
            [mId, roundCurrency(lowStockThreshold)]
          );
          if (qtyOnHand > 0) {
            const [sIns] = await conn.execute(
              `INSERT INTO Shipments (material_id, qty_received, qty_remaining, unit_cost, received_at)
               VALUES (?, ?, ?, 10.00, NOW())`,
              [mId, qtyOnHand, qtyOnHand]
            );
            await conn.execute(
              'INSERT INTO ShipmentMeta (shipment_id, supplier_name) VALUES (?, ?)',
              [Number(sIns.insertId), 'Initial Warehouse Stock']
            );
          }
          return mId;
        });

        sendJson(res, 201, { ok: true, id: materialId });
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
        const unitCost = Number(body.unitCost);
        const qtyReceived = Number(body.qtyReceived);

        const err = validateShipmentInput({ materialId, unitCost, qtyReceived });
        if (err) throw new HttpError(400, err.code, err.message);

        const shipmentId = await runTransaction(pool, async (conn) => {
          const [matRows] = await conn.execute(
            'SELECT material_id FROM Materials WHERE material_id = ?',
            [materialId]
          );
          if (matRows.length === 0) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');

          const [ins] = await conn.execute(
            `INSERT INTO Shipments (material_id, qty_received, qty_remaining, unit_cost, received_at)
             VALUES (?, ?, ?, ?, NOW())`,
            [materialId, qtyReceived, qtyReceived, roundCurrency(unitCost)]
          );
          const sId = Number(ins.insertId);
          await conn.execute(
            'INSERT INTO ShipmentMeta (shipment_id, supplier_name) VALUES (?, ?)',
            [sId, supplierName]
          );
          return sId;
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

        await runTransaction(pool, async (conn) => {
          const [matRows] = await conn.execute(
            'SELECT * FROM Materials WHERE material_id = ? FOR UPDATE',
            [materialId]
          );
          const mat = matRows[0];
          if (!mat) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');

          const nextUnit =
            body.unit !== undefined ? String(body.unit).trim().toUpperCase() || mat.unit : mat.unit;
          if (!MATERIAL_UNITS.includes(nextUnit)) {
            throw new HttpError(
              400,
              'INVALID_INPUT',
              `Unit must be one of: ${MATERIAL_UNITS.join(', ')}.`
            );
          }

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

          if (nextRestockQty !== null || nextRestockDate !== null) {
            const err = validateRestockInput(nextRestockQty, nextRestockDate);
            if (err) throw new HttpError(400, err.code, err.message);
          }

          await conn.execute(
            'UPDATE Materials SET unit = ?, restock_qty = ?, restock_date = ? WHERE material_id = ?',
            [
              nextUnit,
              nextRestockQty,
              nextRestockDate ? String(nextRestockDate).slice(0, 10) : null,
              materialId,
            ]
          );
        });

        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Adjust Stock via Shipments (since stock comes from Shipments in Lab 3)
      const matStockMatch = pathname.match(/^\/api\/materials\/(\d+)\/stock$/);
      if (method === 'PATCH' && matStockMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const materialId = parseIntParam(matStockMatch[1], 'material ID');
        const body = await readJsonBody(req);
        const targetQty = Number(body.qtyOnHand);
        const err = validateMaterialStockInput(targetQty);
        if (err) throw new HttpError(400, err.code, err.message);

        await runTransaction(pool, async (conn) => {
          const [stockRows] = await conn.execute(
            'SELECT * FROM v_material_stock WHERE material_id = ?',
            [materialId]
          );
          if (stockRows.length === 0) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');
          const currentStock = Number(stockRows[0].stock_qty ?? 0);
          const diff = Math.round((targetQty - currentStock) * 1000) / 1000;

          if (diff > 0) {
            const [lastShip] = await conn.execute(
              'SELECT unit_cost FROM Shipments WHERE material_id = ? ORDER BY shipment_id DESC LIMIT 1',
              [materialId]
            );
            const unitCost = lastShip[0]?.unit_cost ? Number(lastShip[0].unit_cost) : 10.0;
            const [ins] = await conn.execute(
              `INSERT INTO Shipments (material_id, qty_received, qty_remaining, unit_cost, received_at)
               VALUES (?, ?, ?, ?, NOW())`,
              [materialId, diff, diff, unitCost]
            );
            await conn.execute(
              'INSERT INTO ShipmentMeta (shipment_id, supplier_name) VALUES (?, ?)',
              [Number(ins.insertId), 'Manual Stock Adjustment (+)']
            );
          } else if (diff < 0) {
            let toDeduct = Math.abs(diff);
            const [batches] = await conn.execute(
              `SELECT shipment_id, qty_remaining
               FROM Shipments
               WHERE material_id = ? AND qty_remaining > 0
               ORDER BY received_at ASC, shipment_id ASC
               FOR UPDATE`,
              [materialId]
            );
            for (const batch of batches) {
              if (toDeduct <= 0) break;
              const available = Number(batch.qty_remaining);
              const take = Math.min(toDeduct, available);
              const nextRem = Math.max(0, Math.round((available - take) * 1000) / 1000);
              await conn.execute('UPDATE Shipments SET qty_remaining = ? WHERE shipment_id = ?', [
                nextRem,
                batch.shipment_id,
              ]);
              toDeduct = Math.round((toDeduct - take) * 1000) / 1000;
            }
          }
        });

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

        const [resUpd] = await pool.execute(
          'UPDATE Materials SET restock_qty = ?, restock_date = ? WHERE material_id = ?',
          [restockQty, restockDate.slice(0, 10), materialId]
        );
        if (resUpd.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Receive Restock (creates a Shipments batch and clears restock fields)
      const matReceiveMatch = pathname.match(/^\/api\/materials\/(\d+)\/receive-restock$/);
      if (method === 'POST' && matReceiveMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const materialId = parseIntParam(matReceiveMatch[1], 'material ID');

        await runTransaction(pool, async (conn) => {
          const [matRows] = await conn.execute(
            'SELECT * FROM Materials WHERE material_id = ? FOR UPDATE',
            [materialId]
          );
          const mat = matRows[0];
          if (!mat) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');
          if (!mat.restock_qty || Number(mat.restock_qty) <= 0) {
            throw new HttpError(
              409,
              'NO_RESTOCK_SCHEDULED',
              'No scheduled replenishment delivery to receive.'
            );
          }

          const [lastShip] = await conn.execute(
            'SELECT unit_cost FROM Shipments WHERE material_id = ? ORDER BY shipment_id DESC LIMIT 1',
            [materialId]
          );
          const unitCost = lastShip[0]?.unit_cost ? Number(lastShip[0].unit_cost) : 15.0;

          const [sIns] = await conn.execute(
            `INSERT INTO Shipments (material_id, qty_received, qty_remaining, unit_cost, received_at)
             VALUES (?, ?, ?, ?, NOW())`,
            [materialId, mat.restock_qty, mat.restock_qty, unitCost]
          );
          await conn.execute(
            'INSERT INTO ShipmentMeta (shipment_id, supplier_name) VALUES (?, ?)',
            [Number(sIns.insertId), 'Scheduled Replenishment Delivery']
          );
          await conn.execute(
            'UPDATE Materials SET restock_qty = NULL, restock_date = NULL WHERE material_id = ?',
            [materialId]
          );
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

        const productId = await runTransaction(pool, async (conn) => {
          const [ins] = await conn.execute(
            'INSERT INTO Products (name, base_price) VALUES (?, ?)',
            [name, roundCurrency(basePrice)]
          );
          const pId = Number(ins.insertId);
          await conn.execute(
            `INSERT INTO ProductCatalogMeta
               (product_id, category, description, svg_type, default_delivery_fee, badge, is_new)
             VALUES (?, ?, ?, ?, ?, ?, 1)`,
            [pId, category, description, svgType, roundCurrency(defaultDeliveryFee), badge]
          );
          return pId;
        });

        sendJson(res, 201, { ok: true, id: productId });
        return;
      }

      // Warehouse / Admin: Update Product
      const prodPatchMatch = pathname.match(/^\/api\/products\/(\d+)$/);
      if (method === 'PATCH' && prodPatchMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const productId = parseIntParam(prodPatchMatch[1], 'product ID');
        const body = await readJsonBody(req);

        const [rows] = await pool.execute(
          `SELECT p.*, pm.description
           FROM Products p
           LEFT JOIN ProductCatalogMeta pm ON pm.product_id = p.product_id
           WHERE p.product_id = ?`,
          [productId]
        );
        const existing = rows[0];
        if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');

        const name = String(body.name ?? '').trim();
        const basePrice = Number(body.basePrice);
        const category = String(body.category ?? '').trim();
        const description =
          String(body.description ?? '').trim() ||
          existing.description ||
          `${name} — Made-to-order solid wood furniture.`;
        const defaultDeliveryFee = Number(body.defaultDeliveryFee);

        const err = validateProductInput({
          name,
          base_price: basePrice,
          default_delivery_fee: defaultDeliveryFee,
          category,
        });
        if (err) throw new HttpError(400, err.code, err.message);

        await runTransaction(pool, async (conn) => {
          await conn.execute('UPDATE Products SET name = ?, base_price = ? WHERE product_id = ?', [
            name,
            roundCurrency(basePrice),
            productId,
          ]);
          await conn.execute(
            `INSERT INTO ProductCatalogMeta
               (product_id, category, description, svg_type, default_delivery_fee, badge, is_new)
             VALUES (?, ?, ?, 'bespoke-console', ?, 'Custom Made', 0)
             ON DUPLICATE KEY UPDATE
               category = VALUES(category),
               description = VALUES(description),
               default_delivery_fee = VALUES(default_delivery_fee)`,
            [productId, category, description, roundCurrency(defaultDeliveryFee)]
          );
        });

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

        const [prodRows] = await pool.execute(
          'SELECT product_id FROM Products WHERE product_id = ?',
          [productId]
        );
        if (prodRows.length === 0) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');

        const err = validateCustomizationOptionInput({
          option_group: optionGroup,
          option_value: optionValue,
          extra_cost: extraCost,
        });
        if (err) throw new HttpError(400, err.code, err.message);

        const [ins] = await pool.execute(
          `INSERT INTO CustomizationOptions (product_id, option_group, option_value, extra_cost)
           VALUES (?, ?, ?, ?)`,
          [productId, optionGroup, optionValue, roundCurrency(extraCost)]
        );
        sendJson(res, 201, { ok: true, id: Number(ins.insertId) });
        return;
      }

      // Warehouse / Admin: Delete Customization Option
      const optDeleteMatch = pathname.match(/^\/api\/options\/(\d+)$/);
      if (method === 'DELETE' && optDeleteMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const optionId = parseIntParam(optDeleteMatch[1], 'option ID');

        const [[inUseRow]] = await pool.execute(
          'SELECT COUNT(*) AS count FROM QuotationOptions WHERE option_id = ?',
          [optionId]
        );
        if (Number(inUseRow.count) > 0) {
          throw new HttpError(
            409,
            'OPTION_IN_USE',
            'This option is referenced by existing quotations and cannot be removed.'
          );
        }

        const [delRes] = await pool.execute(
          'DELETE FROM CustomizationOptions WHERE option_id = ?',
          [optionId]
        );
        if (delRes.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Option not found.');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Update Customization Option
      const optPatchMatch = pathname.match(/^\/api\/options\/(\d+)$/);
      if (method === 'PATCH' && optPatchMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const optionId = parseIntParam(optPatchMatch[1], 'option ID');
        const body = await readJsonBody(req);
        const [rows] = await pool.execute(
          'SELECT * FROM CustomizationOptions WHERE option_id = ?',
          [optionId]
        );
        const existing = rows[0];
        if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Option not found.');

        const nextValue =
          body.optionValue !== undefined
            ? String(body.optionValue).trim() || existing.option_value
            : existing.option_value;
        const nextCost =
          body.extraCost !== undefined ? Number(body.extraCost) : Number(existing.extra_cost);
        if (!Number.isFinite(nextCost) || nextCost < 0) {
          throw new HttpError(400, 'INVALID_INPUT', 'Extra cost must be 0 or greater.');
        }

        await pool.execute(
          'UPDATE CustomizationOptions SET option_value = ?, extra_cost = ? WHERE option_id = ?',
          [nextValue, roundCurrency(nextCost), optionId]
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Delete Unused Product (ON DELETE RESTRICT)
      const prodDeleteMatch = pathname.match(/^\/api\/products\/(\d+)$/);
      if (method === 'DELETE' && prodDeleteMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const productId = parseIntParam(prodDeleteMatch[1], 'product ID');
        const [[inUseRow]] = await pool.execute(
          'SELECT COUNT(*) AS count FROM Quotations WHERE product_id = ?',
          [productId]
        );
        if (Number(inUseRow.count) > 0) {
          throw new HttpError(
            409,
            'PRODUCT_IN_USE',
            'This product has existing quotations and cannot be deleted (ON DELETE RESTRICT).'
          );
        }
        const [delRes] = await pool.execute('DELETE FROM Products WHERE product_id = ?', [
          productId,
        ]);
        if (delRes.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');
        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Delete Unused Material (ON DELETE RESTRICT)
      const matDeleteMatch = pathname.match(/^\/api\/materials\/(\d+)$/);
      if (method === 'DELETE' && matDeleteMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const materialId = parseIntParam(matDeleteMatch[1], 'material ID');
        const [[bomRow]] = await pool.execute(
          'SELECT COUNT(*) AS count FROM ProductMaterials WHERE material_id = ?',
          [materialId]
        );
        const [[shipRow]] = await pool.execute(
          'SELECT COUNT(*) AS count FROM Shipments WHERE material_id = ?',
          [materialId]
        );
        if (Number(bomRow.count) > 0 || Number(shipRow.count) > 0) {
          throw new HttpError(
            409,
            'MATERIAL_IN_USE',
            'This material is referenced by BOM or Shipments and cannot be deleted (ON DELETE RESTRICT).'
          );
        }
        const [delRes] = await pool.execute('DELETE FROM Materials WHERE material_id = ?', [
          materialId,
        ]);
        if (delRes.affectedRows === 0) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');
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

        const [prodRows] = await pool.execute(
          'SELECT product_id FROM Products WHERE product_id = ?',
          [productId]
        );
        if (prodRows.length === 0) throw new HttpError(404, 'NOT_FOUND', 'Product not found.');
        const [matRows] = await pool.execute(
          'SELECT material_id FROM Materials WHERE material_id = ?',
          [materialId]
        );
        if (matRows.length === 0) throw new HttpError(404, 'NOT_FOUND', 'Material not found.');

        await pool.execute(
          `INSERT INTO ProductMaterials (product_id, material_id, qty_required)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE qty_required = VALUES(qty_required)`,
          [productId, materialId, qtyRequired]
        );

        sendJson(res, 200, { ok: true });
        return;
      }

      // Warehouse / Admin: Delete BOM Row
      const bomDeleteMatch = pathname.match(/^\/api\/products\/(\d+)\/bom\/(\d+)$/);
      if (method === 'DELETE' && bomDeleteMatch) {
        requireStaffRoles(session, ['ADMIN', 'WAREHOUSE_OFFICER']);
        const productId = parseIntParam(bomDeleteMatch[1], 'product ID');
        const materialId = parseIntParam(bomDeleteMatch[2], 'material ID');

        await pool.execute(
          'DELETE FROM ProductMaterials WHERE product_id = ? AND material_id = ?',
          [productId, materialId]
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: 'API route not found.' });
    } catch (err) {
      const mapped = mapMysqlError(err);
      if (mapped) {
        sendJson(res, mapped.status, { ok: false, code: mapped.code, message: mapped.message });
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
    pool,
    close: () =>
      new Promise((resolve) => {
        server.close(async () => {
          try {
            await pool.end();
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
      : process.env.PORT || '3001';
  const port = Number(rawPort) || 3001;

  const host = process.env.HOST || '0.0.0.0';
  const { server } = await createAppServer();
  server.listen(port, host, () => {
    console.log(
      `Geppetto MySQL server running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`
    );
  });
}
