# GEPPETTO — Custom-Made Wooden Furniture Ordering System

**Database Systems I (Fall 2026) — Lab 3 Final Project (Squad 15)**  
End-to-end **MySQL 8.0 (`InnoDB`, `utf8mb4`)** relational database + live **Node.js API** + **React / TypeScript** storefront & workshop operations portal.

---

## 📁 Repository Structure

> **Note on Application Directory Layout:** To preserve full compatibility with Vite (`vite.config.ts`) and Render production deployment (`package.json`), the application source code is organized across **`src/`** (React/TypeScript frontend) and **`server/`** (Node.js MySQL API backend) at the repository root, while all canonical database scripts live under **`/sql/`**.

```text
.
├── sql/
│   ├── 01_schema_ddl.sql              # Master MySQL 8.0 DDL (15 tables, 6 views, 19 triggers, SP, event)
│   ├── 02_data_seed.sql               # 201 explicit seed rows (+25 OrderStatusHistory rows via triggers)
│   ├── 03_business_queries.sql        # 9 analytical queries (JOINs, CTEs, Window Functions) + Q10 FOR UPDATE tx
│   ├── 04_concurrency_session_A.sql   # Two-session InnoDB row-lock demonstration (Session A)
│   ├── 04_concurrency_session_B.sql   # Two-session InnoDB row-lock demonstration (Session B)
│   └── 00_app_extensions.sql          # Non-invasive web app tables (StaffUsers, Sessions, UI metadata)
├── src/                               # React 19 + TypeScript + Tailwind frontend (CED)
│   ├── api/client.ts                  # Typed HTTP client for /api/*
│   ├── components/                    # Furniture SVGs, Auth modals, Layout, AnalyticsPanel (KPIs, Charts, KVKK)
│   ├── screens/                       # Customer & Workshop RBAC screens (Catalog, Cart/Orders, Accountant, QC, Warehouse)
│   ├── store/GeppettoContext.tsx      # Live bootstrap & API state synchronization
│   ├── utils/businessRules.ts         # Shared domain validators & financial helpers
│   └── __tests__/                     # Vitest frontend unit & SSR tests
├── server/                            # Node.js HTTP server & MySQL 8.0 data layer
│   ├── db.mjs                         # mysql2/promise connection pool + View/Table row mappers
│   ├── auth.mjs                       # PBKDF2-HMAC-SHA256 (600,000 iter) & scrypt auth + HttpOnly sessions
│   ├── env.mjs                        # Zero-dependency .env loader
│   ├── rules.mjs                      # Server-side validation & financial helpers
│   ├── index.mjs                      # REST API (/api/*) + static dist/ serving + MySQL error mapping
│   └── __tests__/api.test.mjs         # Live MySQL 8.0 full-stack integration test suite
├── .env.example                       # Environment variable template
└── package.json                       # Scripts: dev, build, start, test, test:server
```

---

## 🗄️ Architecture & Database Highlights

- **Relational Integrity (`InnoDB`, `utf8mb4`):**
  - Explicit **M:N Junction Tables**: `ProductMaterials` (`Products ↔ Materials`) and `QuotationOptions` (`Quotations ↔ CustomizationOptions` with frozen `extra_cost_at_quote`).
  - Strict `CHECK`, `UNIQUE`, `ENUM`, and `ON DELETE RESTRICT` / `CASCADE` rules.
- **Steve Conger Dynamic Views (No Static Calculated Columns):**
  - `v_quotation_totals` — dynamically calculates `base_price_at_quote + delivery_fee + SUM(extra_cost_at_quote)`.
  - `v_order_balance` — aggregates `Payments` (`DEPOSIT`, `BALANCE`, `REFUND`) and computes `outstanding_balance`.
  - `v_material_stock` — dynamically sums `Shipments.qty_remaining` (never stored statically in `Materials`).
  - `v_overdue_deposits` — identifies `CONFIRMED` orders past their 5-day 30% deposit window.
- **Database Triggers & Stored Procedures (`BR-01` – `BR-12`):**
  - Price immutability (`trg_quotationoptions_bi/bu/bd`, `trg_quotations_bi/bu`), 1:1 quotation-to-order validation (`trg_orders_bi`), FIFO shipment stock deduction + deposit/QC/dispatch gates (`trg_orders_bu`), automatic audit trail (`trg_orders_ai`, `trg_orders_au`), payment & refund policy enforcement (`trg_payments_bi`), and gapless sequential invoice numbering (`sp_issue_invoice` using `DocumentSequences` + `IssuedDocuments`).
- **Concurrency Control (`InnoDB FOR UPDATE`):**
  - Transactional row locking (`SELECT ... FOR UPDATE`) in FIFO material consumption (`trg_orders_bu`), customer payments, order status transitions, stock adjustments, and gapless invoice generation (`Q10` in `sql/03_business_queries.sql` and `sql/04_concurrency_session_A/B.sql`).
- **KVKK / GDPR Compliance:**
  - `v_customers_masked` and `v_orders_masked` database views exposed in the Workshop **SQL Analytics** dashboard alongside masked payment references (`**** 4242`).
- **MySQL Error Interception (`server/index.mjs`):**
  - Translates MySQL Error `1062` (Duplicate entry), Error `1451` (`ON DELETE RESTRICT` parent in use), Error `1452` (Missing FK reference), Error `3819` (`CHECK` violation), and `SQLSTATE 45000` trigger errors into user-friendly toast/alert messages in Turkish & English.

---

## 🚀 Setup Instructions

### Prerequisites
- **MySQL 8.0.16+** (local `MySQL80` / MySQL Workbench or cloud MySQL 8.x)
- **Node.js 22+** (`node:test` and `npm` included)

### Step 1 — Load the Database in MySQL Workbench (or CLI)
Execute the SQL scripts in `/sql/` **in order**:

1. **`sql/01_schema_ddl.sql`** — Drops & recreates `geppetto` with all 15 tables, 6 views, 19 triggers, `sp_issue_invoice`, and `ev_cancel_overdue_deposits`.
2. **`sql/02_data_seed.sql`** — Inserts **201 seed rows** across 11 tables (20 customers, 6 products, 12 materials, 18 options, 12 BOM rows, 24 FIFO shipments, 20 quotations, 40 quotation options, 20 orders, 25 payments, 4 refund policies) plus 25 trigger-generated `OrderStatusHistory` rows (**226 total rows**).
3. **`sql/00_app_extensions.sql`** — Adds web application support tables (`StaffUsers`, `Sessions`, `CustomerProfiles`, `ProductCatalogMeta`, `MaterialSettings`, `ShipmentMeta`, `PaymentMeta`, `QualityInspectionNotes`, `OrderStatusHistoryMeta`) without modifying any Lab 3 table or trigger.
4. *(Optional Verification)* **`sql/03_business_queries.sql`** — Executes analytical queries `Q1`–`Q9` plus the `Q10` `START TRANSACTION; SELECT ... FOR UPDATE; ... COMMIT;` locking check.

> **CLI alternative (PowerShell):**
> ```powershell
> Get-Content sql/01_schema_ddl.sql -Raw -Encoding UTF8 | mysql --default-character-set=utf8mb4 -u root -p
> Get-Content sql/02_data_seed.sql -Raw -Encoding UTF8 | mysql --default-character-set=utf8mb4 -u root -p
> Get-Content sql/00_app_extensions.sql -Raw -Encoding UTF8 | mysql --default-character-set=utf8mb4 -u root -p
> ```

*(Note for hosted MySQL providers with `log_bin_trust_function_creators = OFF` and restricted `CREATE DATABASE`: load into your assigned database such as `defaultdb`. The Node API automatically detects whether DB triggers/procedures are installed and enforces the exact same transactional logic if trigger creation is restricted by the host.)*

---

### Step 2 — Configure Environment Variables
Copy `.env.example` to `.env` and fill in your MySQL credentials:

```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=geppetto
MYSQL_SSL=false
PORT=3001
```

*(Set `MYSQL_SSL=true` when connecting to a TLS-enabled cloud MySQL instance such as Raff Technologies or Aiven.)*

---

### Step 3 — Install, Build, and Run

```powershell
# 1. Install dependencies
npm install

# 2. Build the React frontend into dist/
npm run build

# 3. Start the full-stack MySQL server (serves API + built UI)
npm start
```
Open **`http://localhost:3001`** in your browser.

**Development Mode (Hot Reload):**
- Terminal 1: `npm run server:dev` (API on `http://localhost:3001`)
- Terminal 2: `npm run dev` (Vite dev server on `http://localhost:5173`, proxies `/api` to `3001`)

---

## 🧪 Running Tests

```powershell
# Frontend unit & SSR smoke tests (Vitest)
npm test

# Full-stack MySQL 8.0 API integration tests (creates & cleans up temporary `geppetto_test` DB)
npm run test:server
```

---

## 🔑 Demo Credentials & Workshop Access

- **Customers:** Seeded accounts (`alex.morgan01@example.test` … `sage.turner20@example.test`) use salted **PBKDF2-HMAC-SHA256 (600,000 iterations)** hashes; plaintext demo passwords are stored offline in `Geppetto_Demo_Passwords.txt` (excluded from git), or you can register a new customer directly in the **Sign In / Create Account** screen.
- **Workshop Staff Portal:** Click **Staff Portal / Personel Girişi** and use access code **`geppetto2026`** (or quick role sign-in) for `PRODUCTION_MANAGER`, `QUALITY_INSPECTOR`, `ACCOUNTANT`, and `WAREHOUSE_OFFICER`, or configure an `ADMIN` account on first run.
