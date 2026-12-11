import mysql from 'mysql2/promise';
import { loadEnvFile } from './env.mjs';

loadEnvFile();

const PALETTES = {
  oak: {
    main: '#C49A6C',
    light: '#D9B58C',
    dark: '#9C7449',
    grain: '#8C643B',
  },
  walnut: {
    main: '#6E4A30',
    light: '#8A6042',
    dark: '#4D321F',
    grain: '#3E2616',
  },
  beech: {
    main: '#E3CFAF',
    light: '#F0E2CA',
    dark: '#C4AD89',
    grain: '#B59B74',
  },
  pine: {
    main: '#DFBA88',
    light: '#EDD1A8',
    dark: '#B8915E',
    grain: '#A47D4A',
  },
  mdf: {
    main: '#D2B592',
    light: '#E3CCB0',
    dark: '#AE8E6A',
    grain: '#997A57',
  },
  plywood: {
    main: '#D8BD97',
    light: '#E8D3B3',
    dark: '#B29671',
    grain: '#9C805C',
  },
  black: {
    main: '#2E2F31',
    light: '#45474A',
    dark: '#1C1D1E',
    grain: '#141516',
  },
  grey: {
    main: '#6B7280',
    light: '#9CA3AF',
    dark: '#4B5563',
    grain: '#374151',
  },
  white: {
    main: '#F3EFE6',
    light: '#FAF8F3',
    dark: '#DDD5C7',
    grain: '#C7BDAE',
  },
};

export function getMysqlConfig(overrides = {}) {
  const useSsl =
    overrides.ssl !== undefined
      ? overrides.ssl
      : String(process.env.MYSQL_SSL ?? '').toLowerCase() === 'true';

  return {
    host: overrides.host ?? process.env.MYSQL_HOST ?? '127.0.0.1',
    port: Number(overrides.port ?? process.env.MYSQL_PORT ?? 3306),
    user: overrides.user ?? process.env.MYSQL_USER ?? 'root',
    password: overrides.password ?? process.env.MYSQL_PASSWORD ?? '',
    database: overrides.database ?? process.env.MYSQL_DATABASE ?? 'geppetto',
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    decimalNumbers: true,
    charset: 'utf8mb4',
  };
}

export async function initDatabase(overrides = {}) {
  const cfg = getMysqlConfig(overrides);
  const pool = mysql.createPool(cfg);

  // Verify connectivity and ensure web app extension tables exist
  await pool.query('SELECT 1');
  await ensureExtensionTables(pool);
  return pool;
}

async function ensureExtensionTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS StaffUsers (
      staff_id      INT          NOT NULL AUTO_INCREMENT,
      full_name     VARCHAR(100) NOT NULL,
      email         VARCHAR(100) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role          ENUM('ADMIN','ACCOUNTANT','PRODUCTION_MANAGER','QUALITY_INSPECTOR','WAREHOUSE_OFFICER') NOT NULL,
      created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (staff_id),
      CONSTRAINT uq_staff_email UNIQUE (email)
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Sessions (
      token        VARCHAR(128) NOT NULL,
      account_type ENUM('CUSTOMER','STAFF') NOT NULL,
      account_id   INT          NOT NULL,
      role         VARCHAR(40)  NOT NULL,
      created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expires_at   DATETIME     NOT NULL,
      PRIMARY KEY (token),
      INDEX ix_sessions_account (account_type, account_id)
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS CustomerProfiles (
      customer_id     INT          NOT NULL,
      phone           VARCHAR(40)  NULL,
      default_address VARCHAR(255) NULL,
      created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (customer_id),
      CONSTRAINT fk_custprofiles_customer FOREIGN KEY (customer_id)
        REFERENCES Customers (customer_id) ON DELETE CASCADE
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ProductCatalogMeta (
      product_id           INT           NOT NULL,
      category             ENUM('Dining Room','Study Room','Bedroom','Living Room') NOT NULL DEFAULT 'Living Room',
      description          TEXT          NOT NULL,
      svg_type             VARCHAR(60)   NOT NULL DEFAULT 'bespoke-console',
      default_delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 175.00,
      badge                VARCHAR(80)   NOT NULL DEFAULT 'Custom Made',
      is_new               TINYINT(1)    NOT NULL DEFAULT 0,
      PRIMARY KEY (product_id),
      CONSTRAINT fk_prodmeta_product FOREIGN KEY (product_id)
        REFERENCES Products (product_id) ON DELETE CASCADE
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS MaterialSettings (
      material_id         INT           NOT NULL,
      low_stock_threshold DECIMAL(12,3) NOT NULL DEFAULT 50.000,
      PRIMARY KEY (material_id),
      CONSTRAINT fk_matsettings_material FOREIGN KEY (material_id)
        REFERENCES Materials (material_id) ON DELETE CASCADE
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ShipmentMeta (
      shipment_id   INT          NOT NULL,
      supplier_name VARCHAR(150) NOT NULL DEFAULT 'Anatolian Timber & Hardware',
      PRIMARY KEY (shipment_id),
      CONSTRAINT fk_shipmeta_shipment FOREIGN KEY (shipment_id)
        REFERENCES Shipments (shipment_id) ON DELETE CASCADE
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS PaymentMeta (
      payment_id     INT  NOT NULL,
      reference_note TEXT NULL,
      PRIMARY KEY (payment_id),
      CONSTRAINT fk_paymeta_payment FOREIGN KEY (payment_id)
        REFERENCES Payments (payment_id) ON DELETE CASCADE
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS QualityInspectionNotes (
      inspection_id INT  NOT NULL,
      notes         TEXT NOT NULL,
      PRIMARY KEY (inspection_id),
      CONSTRAINT fk_qcnotes_inspection FOREIGN KEY (inspection_id)
        REFERENCES QualityInspections (inspection_id) ON DELETE CASCADE
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS OrderStatusHistoryMeta (
      history_id      BIGINT      NOT NULL,
      changed_by_role VARCHAR(40) NOT NULL DEFAULT 'SYSTEM',
      note            TEXT        NOT NULL,
      PRIMARY KEY (history_id),
      CONSTRAINT fk_oshmeta_history FOREIGN KEY (history_id)
        REFERENCES OrderStatusHistory (history_id) ON DELETE CASCADE
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4
  `);
}

export function toIso(val) {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const parsed = new Date(val);
  return Number.isNaN(parsed.getTime()) ? String(val) : parsed.toISOString();
}

export function toDateOnly(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const s = String(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(val);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

export function toMysqlDatetime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function inferProductDefaults(name) {
  const lower = String(name || '').toLowerCase();
  if (lower.includes('dining')) {
    return { category: 'Dining Room', svgType: 'dining-table', delivery: 175, badge: 'Solid Oak' };
  }
  if (lower.includes('coffee')) {
    return { category: 'Living Room', svgType: 'coffee-table', delivery: 200, badge: 'Living Room' };
  }
  if (lower.includes('bookshelf') || lower.includes('shelf')) {
    return { category: 'Study Room', svgType: 'bookshelf', delivery: 150, badge: 'Modular Shelving' };
  }
  if (lower.includes('bed')) {
    return { category: 'Bedroom', svgType: 'bed-frame', delivery: 175, badge: 'Bedroom Frame' };
  }
  if (lower.includes('wardrobe')) {
    return { category: 'Bedroom', svgType: 'wardrobe', delivery: 200, badge: 'Custom Storage' };
  }
  if (lower.includes('desk')) {
    return { category: 'Study Room', svgType: 'study-desk', delivery: 150, badge: 'Workspace Spec' };
  }
  return { category: 'Living Room', svgType: 'bespoke-console', delivery: 175, badge: 'Custom Made' };
}

function inferOptionVisuals(optionGroup, optionValue) {
  const val = String(optionValue || '').toLowerCase();
  let woodPalette;
  let swatchBg;
  let svgFeature;

  if (val.includes('walnut') || val.includes('dark brown')) {
    woodPalette = PALETTES.walnut;
    swatchBg = optionGroup === 'MATERIAL'
      ? 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)'
      : '#4D321F';
  } else if (val.includes('oak') || val.includes('natural') || val.includes('honey')) {
    woodPalette = PALETTES.oak;
    swatchBg = optionGroup === 'MATERIAL'
      ? 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)'
      : '#C49A6C';
  } else if (val.includes('beech')) {
    woodPalette = PALETTES.beech;
    swatchBg = 'linear-gradient(135deg, #F0E2CA 0%, #E3CFAF 55%, #C4AD89 100%)';
  } else if (val.includes('pine')) {
    woodPalette = PALETTES.pine;
    swatchBg = 'linear-gradient(135deg, #EDD1A8 0%, #DFBA88 55%, #B8915E 100%)';
  } else if (val.includes('mdf')) {
    woodPalette = PALETTES.mdf;
    swatchBg = 'linear-gradient(135deg, #E3CCB0 0%, #D2B592 55%, #AE8E6A 100%)';
  } else if (val.includes('plywood')) {
    woodPalette = PALETTES.plywood;
    swatchBg = 'linear-gradient(135deg, #E8D3B3 0%, #D8BD97 55%, #B29671 100%)';
  } else if (val.includes('black')) {
    woodPalette = PALETTES.black;
    swatchBg = '#2E2F31';
  } else if (val.includes('grey') || val.includes('gray')) {
    woodPalette = PALETTES.grey;
    swatchBg = '#6B7280';
  } else if (val.includes('white')) {
    woodPalette = PALETTES.white;
    swatchBg = '#F3EFE6';
  }

  if (optionGroup === 'FINISH') {
    if (val.includes('gloss') || val.includes('lacquer') || val.includes('oil') || val.includes('satin')) {
      svgFeature = 'natural-oil';
    }
  }

  return { swatchBg, woodPalette, svgFeature };
}

export function mapProductRow(row) {
  const defaults = inferProductDefaults(row.name);
  return {
    product_id: Number(row.product_id),
    name: row.name,
    base_price: Number(row.base_price),
    category: row.category ?? defaults.category,
    description: row.description ?? `${row.name} — Handcrafted made-to-order solid wood furniture.`,
    svgType: row.svg_type ?? defaults.svgType,
    default_delivery_fee:
      row.default_delivery_fee !== undefined && row.default_delivery_fee !== null
        ? Number(row.default_delivery_fee)
        : defaults.delivery,
    badge: row.badge ?? defaults.badge,
    isNew: row.is_new !== undefined && row.is_new !== null ? Boolean(row.is_new) : false,
  };
}

export function mapOptionRow(row) {
  const visuals = inferOptionVisuals(row.option_group, row.option_value);
  return {
    option_id: Number(row.option_id),
    product_id: Number(row.product_id),
    option_group: row.option_group,
    option_value: row.option_value,
    extra_cost: Number(row.extra_cost),
    ...(visuals.swatchBg ? { swatchBg: visuals.swatchBg } : {}),
    ...(visuals.woodPalette ? { woodPalette: visuals.woodPalette } : {}),
    ...(visuals.svgFeature ? { svgFeature: visuals.svgFeature } : {}),
  };
}

export function mapCustomerRow(row) {
  return {
    customer_id: Number(row.customer_id),
    full_name: row.full_name,
    email: row.email,
    phone: row.phone ?? null,
    default_address: row.default_address ?? null,
    created_at: row.created_at ? toIso(row.created_at) : new Date().toISOString(),
  };
}

export function mapStaffRow(row) {
  return {
    staff_id: Number(row.staff_id),
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    created_at: row.created_at ? toIso(row.created_at) : new Date().toISOString(),
  };
}

export function mapMaterialRow(row) {
  return {
    material_id: Number(row.material_id),
    name: row.name,
    unit: row.unit,
    qty_on_hand: Number(row.stock_qty ?? row.qty_on_hand ?? 0),
    restock_qty: row.restock_qty !== null && row.restock_qty !== undefined ? Number(row.restock_qty) : null,
    restock_date: row.restock_date ? toDateOnly(row.restock_date) : null,
    low_stock_threshold:
      row.low_stock_threshold !== null && row.low_stock_threshold !== undefined
        ? Number(row.low_stock_threshold)
        : 50,
  };
}

export function mapShipmentRow(row) {
  return {
    shipment_id: Number(row.shipment_id),
    material_id: Number(row.material_id),
    supplier_name: row.supplier_name ?? 'Anatolian Timber & Hardware',
    unit_cost: Number(row.unit_cost),
    qty_received: Number(row.qty_received),
    qty_remaining: Number(row.qty_remaining),
    received_at: toIso(row.received_at),
  };
}

export function mapQuotationRow(row) {
  return {
    quotation_id: Number(row.quotation_id),
    customer_id: Number(row.customer_id),
    product_id: Number(row.product_id),
    revision_of: row.revision_of !== null && row.revision_of !== undefined ? Number(row.revision_of) : null,
    base_price_at_quote: Number(row.base_price_at_quote),
    delivery_fee: Number(row.delivery_fee),
    status: row.status,
    issued_at: toIso(row.issued_at),
    valid_until: toIso(row.valid_until),
    accepted_at: row.accepted_at ? toIso(row.accepted_at) : null,
  };
}

export function mapQuotationOptionRow(row) {
  return {
    quotation_id: Number(row.quotation_id),
    option_id: Number(row.option_id),
    extra_cost_at_quote: Number(row.extra_cost_at_quote),
  };
}

export function mapOrderRow(row) {
  return {
    order_id: Number(row.order_id),
    quotation_id: Number(row.quotation_id),
    customer_id: Number(row.customer_id),
    delivery_address: row.delivery_address,
    status: row.status,
    created_at: toIso(row.accepted_at ?? row.created_at),
  };
}

export function mapOrderHistoryRow(row) {
  const defaultRole = row.from_status === null ? 'CUSTOMER' : 'PRODUCTION_MANAGER';
  const defaultNote =
    row.from_status === null
      ? 'Order confirmed from accepted quotation.'
      : `Status transitioned from ${row.from_status} to ${row.to_status}.`;

  return {
    history_id: Number(row.history_id),
    order_id: Number(row.order_id),
    from_status: row.from_status ?? null,
    to_status: row.to_status,
    status: row.to_status,
    changed_at: toIso(row.changed_at),
    changed_by_role: row.changed_by_role ?? defaultRole,
    note: row.note ?? defaultNote,
  };
}

export function mapPaymentRow(row) {
  return {
    payment_id: Number(row.payment_id),
    order_id: Number(row.order_id),
    payment_type: row.payment_type,
    amount: Number(row.amount),
    paid_at: toIso(row.paid_at),
    ...(row.reference_note ? { reference_note: row.reference_note } : {}),
  };
}

export function mapInspectionRow(row) {
  return {
    inspection_id: Number(row.inspection_id),
    order_id: Number(row.order_id),
    inspected_at: toIso(row.inspected_at),
    result: row.result,
    notes:
      row.notes ??
      (row.result === 'PASS' ? 'Quality inspection passed.' : 'Quality inspection failed.'),
  };
}

export function mapRefundPolicyRow(row) {
  return {
    policy_id: Number(row.policy_id),
    from_status: row.from_status,
    refund_percent: Number(row.refund_percent),
    effective_from: toIso(row.effective_from),
  };
}

export function mapIssuedDocumentRow(row) {
  return {
    document_id: Number(row.document_id),
    doc_type: row.doc_type,
    doc_year: Number(row.doc_year),
    doc_number: Number(row.doc_number),
    order_id: Number(row.order_id),
    issued_at: toIso(row.issued_at),
  };
}
