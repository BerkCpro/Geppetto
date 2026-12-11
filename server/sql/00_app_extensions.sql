-- Geppetto Web App Extension Tables (non-invasive to Lab 3 schema, triggers, and views)
USE geppetto;

CREATE TABLE IF NOT EXISTS StaffUsers (
    staff_id      INT          NOT NULL AUTO_INCREMENT,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('ADMIN','ACCOUNTANT','PRODUCTION_MANAGER','QUALITY_INSPECTOR','WAREHOUSE_OFFICER') NOT NULL,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (staff_id),
    CONSTRAINT uq_staff_email UNIQUE (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS Sessions (
    token        VARCHAR(128) NOT NULL,
    account_type ENUM('CUSTOMER','STAFF') NOT NULL,
    account_id   INT          NOT NULL,
    role         VARCHAR(40)  NOT NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at   DATETIME     NOT NULL,
    PRIMARY KEY (token),
    INDEX ix_sessions_account (account_type, account_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS CustomerProfiles (
    customer_id     INT          NOT NULL,
    phone           VARCHAR(40)  NULL,
    default_address VARCHAR(255) NULL,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (customer_id),
    CONSTRAINT fk_custprofiles_customer FOREIGN KEY (customer_id)
        REFERENCES Customers (customer_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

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
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS MaterialSettings (
    material_id         INT           NOT NULL,
    low_stock_threshold DECIMAL(12,3) NOT NULL DEFAULT 20.000,
    PRIMARY KEY (material_id),
    CONSTRAINT fk_matsettings_material FOREIGN KEY (material_id)
        REFERENCES Materials (material_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS ShipmentMeta (
    shipment_id   INT          NOT NULL,
    supplier_name VARCHAR(150) NOT NULL DEFAULT 'Anatolian Timber & Hardware',
    PRIMARY KEY (shipment_id),
    CONSTRAINT fk_shipmeta_shipment FOREIGN KEY (shipment_id)
        REFERENCES Shipments (shipment_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS PaymentMeta (
    payment_id     INT  NOT NULL,
    reference_note TEXT NULL,
    PRIMARY KEY (payment_id),
    CONSTRAINT fk_paymeta_payment FOREIGN KEY (payment_id)
        REFERENCES Payments (payment_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS QualityInspectionNotes (
    inspection_id INT  NOT NULL,
    notes         TEXT NOT NULL,
    PRIMARY KEY (inspection_id),
    CONSTRAINT fk_qcnotes_inspection FOREIGN KEY (inspection_id)
        REFERENCES QualityInspections (inspection_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS OrderStatusHistoryMeta (
    history_id      BIGINT      NOT NULL,
    changed_by_role VARCHAR(40) NOT NULL DEFAULT 'SYSTEM',
    note            TEXT        NOT NULL,
    PRIMARY KEY (history_id),
    CONSTRAINT fk_oshmeta_history FOREIGN KEY (history_id)
        REFERENCES OrderStatusHistory (history_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Seed UI metadata for the 6 Lab 3 Products
INSERT INTO ProductCatalogMeta (product_id, category, description, svg_type, default_delivery_fee, badge, is_new) VALUES
(1, 'Dining Room', 'Handcrafted solid oak dining table with tapered joinery legs and natural grain finish.', 'dining-table', 175.00, 'Solid Oak', 1),
(2, 'Living Room', 'Rich American walnut coffee table with sculpted edges and satin protective finish.', 'coffee-table', 200.00, 'Living Room', 1),
(3, 'Study Room', 'Architectural modern bookshelf crafted from solid beech with adjustable display bays.', 'bookshelf', 150.00, 'Modular Shelving', 0),
(4, 'Bedroom', 'Minimalist solid pine wooden bed frame engineered for quiet structural support.', 'bed-frame', 175.00, 'Bedroom Frame', 0),
(5, 'Bedroom', 'Bespoke three-bay wardrobe with brass handles and lacquer finish options.', 'wardrobe', 200.00, 'Custom Storage', 1),
(6, 'Study Room', 'Executive studio office desk with durable plywood core and precision steel fittings.', 'study-desk', 150.00, 'Workspace Spec', 0)
ON DUPLICATE KEY UPDATE
  category = VALUES(category),
  description = VALUES(description),
  svg_type = VALUES(svg_type),
  default_delivery_fee = VALUES(default_delivery_fee),
  badge = VALUES(badge),
  is_new = VALUES(is_new);

-- Seed low-stock thresholds for the 12 Lab 3 Materials
INSERT INTO MaterialSettings (material_id, low_stock_threshold) VALUES
(1, 50.000),
(2, 50.000),
(3, 50.000),
(4, 50.000),
(5, 50.000),
(6, 50.000),
(7, 40.000),
(8, 40.000),
(9, 40.000),
(10, 40.000),
(11, 50.000),
(12, 40.000)
ON DUPLICATE KEY UPDATE
  low_stock_threshold = VALUES(low_stock_threshold);
