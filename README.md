# GEPPETTO — Custom-Made Wooden Furniture Ordering System

**Database Systems I (Fall 2026) — Lab 3 Final Project (Squad 15)**  
Live full-stack **MySQL 8.0 (`InnoDB`, `utf8mb4`)** database, **Node.js** REST API, and **React + TypeScript** web application.

### Contributors (Squad 15)

| Role | Name | GitHub |
| :--- | :--- | :--- |
| 👔 Business Owner (BO) | Ozan Özgül | [@OzanOzgul](https://github.com/OzanOzgul) |
| 📐 Database Designer (DD) | Serhat Arslan | [@serhatx1](https://github.com/serhatx1) |
| 💻 Client & Endpoint (CED) | Berk Cezik | [@BerkCpro](https://github.com/BerkCpro) |
| 🤖 AI Developer (AID) | Eylül Yaşar | [@eylwren](https://github.com/eylwren) |

---

## Repository Structure

```text
.
├── sql/
│   ├── 01_schema_ddl.sql            # MySQL 8.0 DDL (15 tables, 6 views, 19 triggers, sp_issue_invoice, event)
│   ├── 02_data_seed.sql             # Seed data (201 explicit rows + 20 trigger-generated status history rows)
│   ├── 03_business_queries.sql      # Q1–Q9 analytical queries + Q10 InnoDB FOR UPDATE transaction
│   ├── 04_concurrency_session_A.sql # Two-session row-locking demo (Session A)
│   ├── 04_concurrency_session_B.sql # Two-session row-locking demo (Session B)
│   └── 00_app_extensions.sql        # Optional web app tables (StaffUsers, Sessions, UI metadata)
├── app/
│   ├── src/                         # React + TypeScript frontend
│   ├── server/                      # Node.js API server & MySQL pool (mysql2)
│   ├── index.html                   # Vite entry HTML
│   ├── .env.example                 # Environment variable template
│   ├── package.json                 # Build, run, and test scripts
│   └── vite.config.ts               # Vite, Tailwind, PostCSS & TypeScript configs
├── Geppetto_Demo_Passwords.txt      # Plaintext demo credentials for seeded customers
└── README.md
```

---

## Key Features

- **Relational Schema & Business Rules:** 15 normalized InnoDB tables, M:N junctions (`ProductMaterials`, `QuotationOptions`), 19 triggers enforcing pricing immutability, FIFO stock deduction (`FOR UPDATE`), deposit/QC/dispatch gates, and gapless invoicing (`sp_issue_invoice`).
- **Dynamic Views & KVKK Masking:** Live views for totals (`v_quotation_totals`), balances (`v_order_balance`), FIFO stock (`v_material_stock`), overdue deposits (`v_overdue_deposits`), and masked PII (`v_customers_masked`, `v_orders_masked`).
- **Live CRUD & Error Handling:** Full Create/Read/Update/Delete workflows connected directly to MySQL, intercepting Error `1062` (Unique), `1451`/`1452` (Foreign Key), `3819` (`CHECK`), and trigger `SQLSTATE 45000` errors with user-friendly alerts.
- **Analytics Dashboard:** Real-time KPIs, charts, `Q1`–`Q9` SQL query views, and KVKK masked tables in the Workshop panel.

---

## Quick Setup

### Prerequisites
- **MySQL 8.0.16+**
- **Node.js 22+**

### 1. Load Database Scripts (in order)
Run in MySQL Workbench or PowerShell from the repository root:

```powershell
Get-Content sql/01_schema_ddl.sql -Raw -Encoding UTF8 | mysql --default-character-set=utf8mb4 -u root -p
Get-Content sql/02_data_seed.sql -Raw -Encoding UTF8 | mysql --default-character-set=utf8mb4 -u root -p
Get-Content sql/00_app_extensions.sql -Raw -Encoding UTF8 | mysql --default-character-set=utf8mb4 -u root -p
```

### 2. Configure Environment
Copy `app/.env.example` to `app/.env` and set your MySQL credentials:

```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=geppetto
MYSQL_SSL=false
PORT=3001
```

### 3. Install, Build & Run

```powershell
cd app
npm install
npm run build
npm start
```

Open **`http://localhost:3001`**.

---

## Tests & Demo Access

Run inside `app/`:

```powershell
cd app
npm test             # Frontend unit & render tests (Vitest)
npm run test:server  # Live MySQL 8.0 API integration tests
```

- **Customers:** Register a new account via the UI or sign in with any of the 20 seeded customers (see [`Geppetto_Demo_Passwords.txt`](Geppetto_Demo_Passwords.txt) — e.g. `alex.morgan01@example.test` / `c@a#Z08o5o1GP$HmY6@ZC$`).
- **Workshop Staff Portal:** Click **Staff Portal** and use access code **`geppetto2026`** (or quick role login) for `PRODUCTION_MANAGER`, `QUALITY_INSPECTOR`, `ACCOUNTANT`, and `WAREHOUSE_OFFICER`.
