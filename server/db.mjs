import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DB_PATH = path.resolve(__dirname, 'geppetto.db');

const OAK_PALETTE = {
  main: '#C49A6C',
  light: '#D9B58C',
  dark: '#9C7449',
  grain: '#8C643B',
};

const WALNUT_PALETTE = {
  main: '#6E4A30',
  light: '#8A6042',
  dark: '#4D321F',
  grain: '#3E2616',
};

const BIRCH_PALETTE = {
  main: '#E3CFAF',
  light: '#F0E2CA',
  dark: '#C4AD89',
  grain: '#B59B74',
};

const CHARCOAL_PALETTE = {
  main: '#2E2F31',
  light: '#45474A',
  dark: '#1C1D1E',
  grain: '#141516',
};

const ANTHRACITE_PALETTE = {
  main: '#4B5057',
  light: '#646A73',
  dark: '#35393E',
  grain: '#2C3034',
};

export function initDatabase(dbPath = DEFAULT_DB_PATH) {
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS customers (
      customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      phone TEXT,
      default_address TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_users (
      staff_id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN','ACCOUNTANT','PRODUCTION_MANAGER','QUALITY_INSPECTOR','WAREHOUSE_OFFICER')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      account_type TEXT NOT NULL CHECK(account_type IN ('CUSTOMER','STAFF')),
      account_id INTEGER NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      product_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      base_price REAL NOT NULL CHECK(base_price > 0),
      category TEXT NOT NULL CHECK(category IN ('Dining Room','Study Room','Bedroom','Living Room')),
      description TEXT NOT NULL,
      svg_type TEXT NOT NULL,
      default_delivery_fee REAL NOT NULL CHECK(default_delivery_fee >= 0),
      badge TEXT NOT NULL,
      is_new INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS customization_options (
      option_id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
      option_group TEXT NOT NULL CHECK(option_group IN ('MATERIAL','COLOR','FINISH','OTHER')),
      option_value TEXT NOT NULL,
      extra_cost REAL NOT NULL CHECK(extra_cost >= 0),
      swatch_bg TEXT,
      wood_palette_json TEXT,
      svg_feature TEXT
    );

    CREATE TABLE IF NOT EXISTS materials (
      material_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      qty_on_hand REAL NOT NULL CHECK(qty_on_hand >= 0),
      restock_qty REAL CHECK(restock_qty IS NULL OR restock_qty > 0),
      restock_date TEXT,
      low_stock_threshold REAL NOT NULL DEFAULT 10 CHECK(low_stock_threshold >= 0)
    );

    CREATE TABLE IF NOT EXISTS shipments (
      shipment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      material_id INTEGER NOT NULL REFERENCES materials(material_id) ON DELETE RESTRICT,
      supplier_name TEXT NOT NULL DEFAULT 'Anatolian Timber & Hardware',
      unit_cost REAL NOT NULL DEFAULT 0 CHECK(unit_cost >= 0),
      qty_received REAL NOT NULL CHECK(qty_received > 0),
      qty_remaining REAL NOT NULL CHECK(qty_remaining >= 0),
      received_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_materials (
      product_id INTEGER NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
      material_id INTEGER NOT NULL REFERENCES materials(material_id) ON DELETE RESTRICT,
      qty_required REAL NOT NULL CHECK(qty_required > 0),
      PRIMARY KEY(product_id, material_id)
    );

    CREATE TABLE IF NOT EXISTS quotations (
      quotation_id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id) ON DELETE RESTRICT,
      product_id INTEGER NOT NULL REFERENCES products(product_id) ON DELETE RESTRICT,
      revision_of INTEGER REFERENCES quotations(quotation_id) ON DELETE RESTRICT,
      delivery_fee REAL NOT NULL CHECK(delivery_fee >= 0),
      material_cost_snapshot REAL,
      status TEXT NOT NULL CHECK(status IN ('ISSUED','ACCEPTED','SUPERSEDED')),
      issued_at TEXT NOT NULL,
      valid_until TEXT NOT NULL,
      accepted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS quotation_options (
      quotation_id INTEGER NOT NULL REFERENCES quotations(quotation_id) ON DELETE CASCADE,
      option_id INTEGER NOT NULL REFERENCES customization_options(option_id) ON DELETE RESTRICT,
      PRIMARY KEY(quotation_id, option_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      order_id INTEGER PRIMARY KEY AUTOINCREMENT,
      quotation_id INTEGER NOT NULL UNIQUE REFERENCES quotations(quotation_id) ON DELETE RESTRICT,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id) ON DELETE RESTRICT,
      delivery_address TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('CONFIRMED','IN_PRODUCTION','QUALITY_CHECK','READY_FOR_DELIVERY','DISPATCHED','DELIVERED','CANCELLED')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      history_id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      changed_at TEXT NOT NULL,
      changed_by_role TEXT NOT NULL,
      note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(order_id) ON DELETE RESTRICT,
      payment_type TEXT NOT NULL CHECK(payment_type IN ('DEPOSIT','BALANCE','REFUND')),
      amount REAL NOT NULL CHECK(amount > 0),
      paid_at TEXT NOT NULL,
      reference_note TEXT
    );

    CREATE TABLE IF NOT EXISTS quality_inspections (
      inspection_id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
      inspected_at TEXT NOT NULL,
      result TEXT NOT NULL CHECK(result IN ('PASS','FAIL')),
      notes TEXT NOT NULL
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM products').get();
  if (countRow.count === 0) {
    seedStoreCatalogAndInventory(db);
  }

  // Safe migration for existing DBs: add material_cost_snapshot to quotations if missing
  const quoteCols = db.prepare('PRAGMA table_info(quotations)').all();
  if (!quoteCols.some((c) => c.name === 'material_cost_snapshot')) {
    db.exec('ALTER TABLE quotations ADD COLUMN material_cost_snapshot REAL');
  }

  // Ensure shipments table is seeded for existing materials (FIFO inventory batches)
  const shipCount = db.prepare('SELECT COUNT(*) AS count FROM shipments').get();
  if (shipCount.count === 0) {
    seedInitialShipmentsFromMaterials(db);
  }

  return db;
}

function seedInitialShipmentsFromMaterials(db) {
  const mats = db.prepare('SELECT material_id, qty_on_hand FROM materials WHERE qty_on_hand > 0').all();
  const ins = db.prepare(`
    INSERT INTO shipments (material_id, supplier_name, unit_cost, qty_received, qty_remaining, received_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const baseTime = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  for (const m of mats) {
    const unitCost = m.material_id <= 3 ? 450 : 180;
    ins.run(m.material_id, 'Anatolian Timber & Hardware', unitCost, m.qty_on_hand, m.qty_on_hand, baseTime);
  }
}

function seedStoreCatalogAndInventory(db) {
  const products = [
    [1, 'Natural Oak Dining Table', 31250.0, 'Dining Room', 'Handcrafted solid timber tabletop with tapered joinery legs. Ideal for warm, architectural dining spaces.', 'dining-table', 1000.0, 'Customizable', 1],
    [2, 'Modular Open Bookshelf', 17000.0, 'Study Room', 'Airy architectural shelving frame with cross-braced joinery and optional enclosed lower cabinet.', 'bookshelf', 1000.0, 'Modular Shelving', 0],
    [3, 'Multi-Purpose Wardrobe', 47250.0, 'Bedroom', 'Generous three-bay bespoke wardrobe crafted from kiln-dried hardwood with silent hardware upgrades.', 'wardrobe', 1000.0, 'Bay & Mirror Spec', 1],
    [4, 'Retro Slatted TV Unit', 22250.0, 'Living Room', 'Scandinavian low-profile media console featuring warm timber doors, open centerpiece bay, and concealed routing.', 'tv-unit', 1000.0, 'Timber & Finish', 0],
    [5, 'Minimalist Study Desk', 19000.0, 'Study Room', 'Ergonomic solid-surface studio desk with integrated pencil tray and optional under-mount drawer pedestal.', 'study-desk', 1000.0, 'Workspace Spec', 1],
    [6, 'Modular Wooden-Base Sofa', 61250.0, 'Living Room', 'Deep upholstered cushions resting on an exposed solid timber plinth with custom leg and chaise configurations.', 'modular-sofa', 1000.0, 'Plinth & Fabric', 0],
  ];

  const options = [
    // Product 1
    [101, 1, 'MATERIAL', 'European White Oak', 0.0, 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', OAK_PALETTE, null],
    [102, 1, 'MATERIAL', 'American Black Walnut', 280.0, 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)', WALNUT_PALETTE, null],
    [103, 1, 'COLOR', 'Natural Honey Stain', 0.0, '#C49A6C', null, null],
    [104, 1, 'COLOR', 'Smoked Espresso Tint', 95.0, '#4D321F', WALNUT_PALETTE, null],
    [105, 1, 'FINISH', 'Raw Matte Wax', 0.0, null, null, null],
    [106, 1, 'FINISH', 'Waterproof Natural Oil Seal', 110.0, null, null, 'natural-oil'],
    [107, 1, 'OTHER', 'Butterfly Extension Leaf (+40 cm)', 320.0, null, null, 'extension'],
    [108, 1, 'OTHER', 'Matte Black Steel Legs', 185.0, null, null, 'metal-legs'],
    // Product 2
    [201, 2, 'MATERIAL', 'Baltic Birch & Oak Veneer', 0.0, 'linear-gradient(135deg, #F0E2CA 0%, #E3CFAF 55%, #C4AD89 100%)', BIRCH_PALETTE, null],
    [202, 2, 'MATERIAL', 'Solid European Oak', 210.0, 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', OAK_PALETTE, null],
    [203, 2, 'COLOR', 'Warm Sand Tone', 0.0, '#E3CFAF', null, null],
    [204, 2, 'COLOR', 'Anthracite Matte Lacquer', 130.0, '#4B5057', ANTHRACITE_PALETTE, null],
    [205, 2, 'FINISH', 'Satin Beeswax', 0.0, null, null, null],
    [206, 2, 'FINISH', 'UV Satin Varnish', 75.0, null, null, 'natural-oil'],
    [207, 2, 'OTHER', 'Extra Solid Timber Shelf (+1 Tier)', 95.0, null, null, 'extra-shelf'],
    [208, 2, 'OTHER', 'Lower Double-Door Cabinet Module', 240.0, null, null, 'bottom-cabinet'],
    // Product 3
    [301, 3, 'MATERIAL', 'European White Oak', 0.0, 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', OAK_PALETTE, null],
    [302, 3, 'MATERIAL', 'American Black Walnut', 420.0, 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)', WALNUT_PALETTE, null],
    [303, 3, 'COLOR', 'Clear Natural Grain', 0.0, '#C49A6C', null, null],
    [304, 3, 'COLOR', 'Charcoal Ebonized Ash', 190.0, '#2E2F31', CHARCOAL_PALETTE, null],
    [305, 3, 'FINISH', 'Hand-Rubbed Matte Oil', 0.0, null, null, null],
    [306, 3, 'FINISH', 'High-Durability Silk Lacquer', 150.0, null, null, 'natural-oil'],
    [307, 3, 'OTHER', 'Center Full-Height Beveled Mirror', 260.0, null, null, 'mirror-door'],
    [308, 3, 'OTHER', 'Soft-Close Hinge & 3-Drawer Bay', 310.0, null, null, 'extra-drawer'],
    // Product 4
    [401, 4, 'MATERIAL', 'European White Oak', 0.0, 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', OAK_PALETTE, null],
    [402, 4, 'MATERIAL', 'American Black Walnut', 220.0, 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)', WALNUT_PALETTE, null],
    [403, 4, 'COLOR', 'Golden Natural Tone', 0.0, '#C49A6C', null, null],
    [404, 4, 'COLOR', 'Nordic Pale Birch Wash', 65.0, '#E3CFAF', BIRCH_PALETTE, null],
    [405, 4, 'FINISH', 'Matte Hardwax Oil', 0.0, null, null, null],
    [406, 4, 'FINISH', 'Semi-Gloss Danish Oil', 80.0, null, null, 'natural-oil'],
    [407, 4, 'OTHER', 'Concealed Cable Routing & Grommet', 65.0, null, null, 'cable-channel'],
    [408, 4, 'OTHER', 'Matte Black Steel Hairpin Frame', 140.0, null, null, 'metal-legs'],
    // Product 5
    [501, 5, 'MATERIAL', 'European White Oak', 0.0, 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', OAK_PALETTE, null],
    [502, 5, 'MATERIAL', 'Light Scandinavian Birch', 85.0, 'linear-gradient(135deg, #F0E2CA 0%, #E3CFAF 55%, #C4AD89 100%)', BIRCH_PALETTE, null],
    [503, 5, 'COLOR', 'Natural Clear Oil', 0.0, '#C49A6C', null, null],
    [504, 5, 'COLOR', 'Matte Black Ash Stain', 110.0, '#2E2F31', CHARCOAL_PALETTE, null],
    [505, 5, 'FINISH', 'Velvet Matte Seal', 0.0, null, null, null],
    [506, 5, 'FINISH', 'Scratch-Resistant Polyurethane', 90.0, null, null, 'natural-oil'],
    [507, 5, 'OTHER', '2-Drawer Suspended Pedestal', 215.0, null, null, 'extra-drawer'],
    [508, 5, 'OTHER', 'Integrated Power & Cable Tray', 95.0, null, null, 'cable-channel'],
    // Product 6
    [601, 6, 'MATERIAL', 'European White Oak Plinth', 0.0, 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', OAK_PALETTE, null],
    [602, 6, 'MATERIAL', 'American Black Walnut Plinth', 340.0, 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)', WALNUT_PALETTE, null],
    [603, 6, 'COLOR', 'Warm Oatmeal Boucle', 0.0, '#F4F1EA', null, null],
    [604, 6, 'COLOR', 'Organic Sand Belgian Linen', 240.0, '#E6DEC8', null, 'linen-fabric'],
    [605, 6, 'FINISH', 'Natural Beeswax Base Polish', 0.0, null, null, null],
    [606, 6, 'FINISH', 'Moisture-Shield Timber Oil', 120.0, null, null, 'natural-oil'],
    [607, 6, 'OTHER', 'Chaise Lounge Ottoman Module', 480.0, null, null, 'ottoman-module'],
    [608, 6, 'OTHER', 'Matte Black Architectural Legs', 165.0, null, null, 'metal-legs'],
  ];

  const materials = [
    [1, 'European White Oak Plank', 'board-ft', 140, null, null, 30],
    [2, 'American Black Walnut Timber', 'board-ft', 60, null, null, 20],
    [3, 'Baltic Birch Plywood', 'sheet', 40, null, null, 12],
    [4, 'Natural Linseed Wood Oil', 'liter', 35, null, null, 10],
    [5, 'Matte Black Steel Hardware Kit', 'set', 25, null, null, 8],
    [6, 'Soft-Close Concealed Hinge Pack', 'set', 45, null, null, 10],
    [7, 'Beveled Mirror Glass Panel', 'panel', 20, null, null, 10],
    [8, 'Natural Linen Upholstery Fabric', 'meter', 60, null, null, 15],
  ];

  const productMaterials = [
    [1, 1, 24],
    [1, 4, 2],
    [1, 5, 1],
    [2, 3, 8],
    [2, 4, 1],
    [3, 2, 18],
    [3, 6, 6],
    [3, 4, 3],
    [4, 1, 14],
    [4, 6, 2],
    [5, 1, 12],
    [5, 4, 1],
    [6, 1, 16],
    [6, 8, 12],
  ];

  db.exec('BEGIN');
  try {
    const insProd = db.prepare(`
      INSERT INTO products (product_id, name, base_price, category, description, svg_type, default_delivery_fee, badge, is_new)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of products) insProd.run(...p);

    const insOpt = db.prepare(`
      INSERT INTO customization_options (option_id, product_id, option_group, option_value, extra_cost, swatch_bg, wood_palette_json, svg_feature)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of options) {
      insOpt.run(
        o[0],
        o[1],
        o[2],
        o[3],
        o[4],
        o[5],
        o[6] ? JSON.stringify(o[6]) : null,
        o[7]
      );
    }

    const insMat = db.prepare(`
      INSERT INTO materials (material_id, name, unit, qty_on_hand, restock_qty, restock_date, low_stock_threshold)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of materials) insMat.run(...m);

    const insBom = db.prepare(`
      INSERT INTO product_materials (product_id, material_id, qty_required)
      VALUES (?, ?, ?)
    `);
    for (const pm of productMaterials) insBom.run(...pm);

    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
}

export function mapProductRow(row) {
  return {
    product_id: row.product_id,
    name: row.name,
    base_price: row.base_price,
    category: row.category,
    description: row.description,
    svgType: row.svg_type,
    default_delivery_fee: row.default_delivery_fee,
    badge: row.badge,
    isNew: Boolean(row.is_new),
  };
}

export function mapOptionRow(row) {
  let woodPalette;
  if (row.wood_palette_json) {
    try {
      woodPalette = JSON.parse(row.wood_palette_json);
    } catch {
      woodPalette = undefined;
    }
  }
  return {
    option_id: row.option_id,
    product_id: row.product_id,
    option_group: row.option_group,
    option_value: row.option_value,
    extra_cost: row.extra_cost,
    ...(row.swatch_bg ? { swatchBg: row.swatch_bg } : {}),
    ...(woodPalette ? { woodPalette } : {}),
    ...(row.svg_feature ? { svgFeature: row.svg_feature } : {}),
  };
}

export function mapCustomerRow(row) {
  return {
    customer_id: row.customer_id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone ?? null,
    default_address: row.default_address ?? null,
    created_at: row.created_at,
  };
}

export function mapStaffRow(row) {
  return {
    staff_id: row.staff_id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    created_at: row.created_at,
  };
}
