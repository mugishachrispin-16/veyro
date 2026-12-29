-- ============================================
-- Migration 017: Supplier Management Module
-- ============================================
-- Adds a suppliers table for tracking vendors
-- and links stock_in records to suppliers.
-- ============================================

USE mizero_inventory;

-- ============================================
-- 1. SUPPLIERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS suppliers (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(200) NOT NULL,
  contact_person VARCHAR(100),
  email VARCHAR(100),
  phone VARCHAR(50),
  address TEXT,
  city VARCHAR(100),
  supplier_type ENUM('vendor', 'donor', 'school_garden', 'consignment', 'other') DEFAULT 'vendor',
  tax_id VARCHAR(50),
  payment_terms VARCHAR(100),
  notes TEXT,
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_suppliers_name (name),
  INDEX idx_suppliers_type (supplier_type),
  INDEX idx_suppliers_status (status),
  INDEX idx_suppliers_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 2. ADD supplier_id FK to stock_in table
-- ============================================
ALTER TABLE stock_in
  ADD COLUMN supplier_id INT DEFAULT NULL AFTER supplier_type,
  ADD FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
  ADD INDEX idx_stock_in_supplier_id (supplier_id);

-- ============================================
-- 3. DEFAULT SUPPLIERS (Rwandan context)
-- ============================================
INSERT INTO suppliers
  (name, contact_person, email, phone, address, city, supplier_type, tax_id, payment_terms, status) VALUES
  ('Kigali Stationers Ltd', 'Josiane Umutoni', 'sales@kigalistationers.rw', '+250 788 301 442', 'KN 3 Rd, Nyarugenge', 'Kigali', 'vendor', '102345678', 'Net 30', 'active'),
  ('Zam Zam Stationery', 'Hassan Mohamed', 'orders@zamzamstationery.rw', '+250 788 415 209', 'Nyabugogo Market, Nyarugenge', 'Kigali', 'vendor', '103456789', 'Cash on delivery', 'active'),
  ('BK TecHouse Ltd', 'Patrick Mugisha', 'procurement@bktecHouse.rw', '+250 788 762 118', 'KG 7 Ave, Kacyiru', 'Kigali', 'vendor', '104567890', 'Net 30', 'active'),
  ('Sulfo Rwanda Industries', 'Clementine Uwera', 'sales@sulforwanda.rw', '+250 788 220 431', 'KK 15 Rd, Kicukiro', 'Kigali', 'vendor', '105678901', 'Net 15', 'active'),
  ('Akagera Business Group', 'Jean-Baptiste Habimana', 'info@akagerabusiness.rw', '+250 788 904 663', 'KN 5 Rd, Nyarugenge', 'Kigali', 'vendor', '106789012', 'Net 30', 'active'),
  ('Rwanda Biomedical Center (RBC)', 'Logistics Office', 'logistics@rbc.gov.rw', '+250 788 500 112', 'KG 17 Ave, Kacyiru', 'Kigali', 'donor', NULL, 'Grant funded', 'active'),
  ('MINEDUC School Supplies', 'Francois Nkurunziza', 'supplies@mineduc.gov.rw', '+250 788 630 087', 'Kacyiru, Gasabo', 'Kigali', 'school_garden', NULL, 'Government contract', 'active');
