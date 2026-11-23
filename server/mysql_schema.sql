-- Geppetto Custom Furniture Workshop — MySQL 8.0 Schema (12 Entities + BR Triggers)
CREATE DATABASE IF NOT EXISTS geppetto_workshop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE geppetto_workshop;

CREATE TABLE IF NOT EXISTS customers (
  customer_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(40),
  default_address TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  product_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  base_price DECIMAL(12,2) NOT NULL CHECK (base_price > 0),
  category ENUM('Dining Room','Study Room','Bedroom','Living Room') NOT NULL,
  description TEXT NOT NULL,
  svg_type VARCHAR(60) NOT NULL DEFAULT 'dining-table',
  default_delivery_fee DECIMAL(12,2) NOT NULL DEFAULT 1000.00 CHECK (default_delivery_fee >= 0),
  badge VARCHAR(80) NOT NULL DEFAULT 'Custom Made',
  is_new TINYINT(1) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS customization_options (
  option_id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  option_group ENUM('MATERIAL','COLOR','FINISH','OTHER') NOT NULL,
  option_value VARCHAR(150) NOT NULL,
  extra_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (extra_cost >= 0),
  swatch_bg VARCHAR(255),
  wood_palette_json JSON,
  svg_feature VARCHAR(80),
  CONSTRAINT fk_opt_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS materials (
  material_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  unit VARCHAR(30) NOT NULL,
  qty_on_hand DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (qty_on_hand >= 0),
  restock_qty DECIMAL(12,2) CHECK (restock_qty IS NULL OR restock_qty > 0),
  restock_date DATE,
  low_stock_threshold DECIMAL(12,2) NOT NULL DEFAULT 10.00 CHECK (low_stock_threshold >= 0)
);

CREATE TABLE IF NOT EXISTS shipments (
  shipment_id INT AUTO_INCREMENT PRIMARY KEY,
  material_id INT NOT NULL,
  supplier_name VARCHAR(150) NOT NULL,
  unit_cost DECIMAL(12,2) NOT NULL CHECK (unit_cost >= 0),
  qty_received DECIMAL(12,2) NOT NULL CHECK (qty_received > 0),
  qty_remaining DECIMAL(12,2) NOT NULL CHECK (qty_remaining >= 0),
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ship_material FOREIGN KEY (material_id) REFERENCES materials(material_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS product_materials (
  product_id INT NOT NULL,
  material_id INT NOT NULL,
  qty_required DECIMAL(12,2) NOT NULL CHECK (qty_required > 0),
  PRIMARY KEY (product_id, material_id),
  CONSTRAINT fk_bom_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
  CONSTRAINT fk_bom_material FOREIGN KEY (material_id) REFERENCES materials(material_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS quotations (
  quotation_id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  product_id INT NOT NULL,
  revision_of INT NULL,
  delivery_fee DECIMAL(12,2) NOT NULL CHECK (delivery_fee >= 0),
  material_cost_snapshot DECIMAL(12,2) NULL,
  status ENUM('ISSUED','ACCEPTED','SUPERSEDED') NOT NULL DEFAULT 'ISSUED',
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  valid_until DATETIME NOT NULL,
  accepted_at DATETIME NULL,
  CONSTRAINT fk_quote_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE RESTRICT,
  CONSTRAINT fk_quote_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT,
  CONSTRAINT fk_quote_revision FOREIGN KEY (revision_of) REFERENCES quotations(quotation_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS quotation_options (
  quotation_id INT NOT NULL,
  option_id INT NOT NULL,
  PRIMARY KEY (quotation_id, option_id),
  CONSTRAINT fk_qo_quotation FOREIGN KEY (quotation_id) REFERENCES quotations(quotation_id) ON DELETE CASCADE,
  CONSTRAINT fk_qo_option FOREIGN KEY (option_id) REFERENCES customization_options(option_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS orders (
  order_id INT AUTO_INCREMENT PRIMARY KEY,
  quotation_id INT NOT NULL UNIQUE,
  customer_id INT NOT NULL,
  delivery_address TEXT NOT NULL,
  status ENUM('CONFIRMED','IN_PRODUCTION','QUALITY_CHECK','READY_FOR_DELIVERY','DISPATCHED','DELIVERED','CANCELLED') NOT NULL DEFAULT 'CONFIRMED',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_quote FOREIGN KEY (quotation_id) REFERENCES quotations(quotation_id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS order_status_history (
  history_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  status VARCHAR(40) NOT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  changed_by_role VARCHAR(40) NOT NULL,
  note TEXT NOT NULL,
  CONSTRAINT fk_osh_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  payment_type ENUM('DEPOSIT','BALANCE','REFUND') NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reference_note TEXT,
  CONSTRAINT fk_pay_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS quality_inspections (
  inspection_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  inspected_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  result ENUM('PASS','FAIL') NOT NULL,
  notes TEXT NOT NULL,
  CONSTRAINT fk_qc_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT
);

DELIMITER //
CREATE TRIGGER trg_orders_after_insert
AFTER INSERT ON orders
FOR EACH ROW
BEGIN
  INSERT INTO order_status_history (order_id, status, changed_at, changed_by_role, note)
  VALUES (NEW.order_id, NEW.status, NOW(), 'CUSTOMER', 'Order confirmed from accepted quotation.');
END//
DELIMITER ;
