-- ============================================
-- Mizero TSS Inventory Hub - Seed Data (Rwanda)
-- ============================================
-- Demo data for a Kigali-based organisation.
-- All monetary values are in Rwandan Francs (RWF).
-- Dates follow the 2026 financial year.
--
-- Password for all seeded users: password123
--
-- Fresh install:  schema-full.sql, then this file.
-- Existing DB:    node scripts/seed-data.js (cleans test data, then reseeds)
-- ============================================

USE mizero_inventory;

-- ============================================
-- Departments
-- ============================================
INSERT INTO departments (name, description) VALUES
('General Store', 'Central store for office supplies and furniture - Kigali head office (Nyarugenge)'),
('IT Department', 'Information and communication technology equipment and support'),
('Human Resources', 'Human resources and administration supplies'),
('Finance', 'Finance and accounting department'),
('Operations', 'Operations, logistics and facilities management');

-- ============================================
-- Users (password: password123)
-- Role ids: 1 = super_admin, 2 = admin, 3 = stock_manager, 4 = staff
-- ============================================
INSERT INTO users (id, full_name, email, password, role_id, department_id, status) VALUES
(1, 'Mugisha Chrispin', 'admin@mizero.com', '$2a$12$cpRzUxtYqwC6s1pFJ/zXOuJQgl35veyz6ZNIna9auydN7.J3dL3Im', 1, NULL, 'active'),
(2, 'Jean-Baptiste Nshimiyimana', 'john@mizero.com', '$2a$12$cpRzUxtYqwC6s1pFJ/zXOuJQgl35veyz6ZNIna9auydN7.J3dL3Im', 3, 2, 'active'),
(3, 'Aline Uwase', 'stock@mizero.com', '$2a$12$cpRzUxtYqwC6s1pFJ/zXOuJQgl35veyz6ZNIna9auydN7.J3dL3Im', 3, 1, 'active'),
(4, 'Claudine Mukamana', 'staff@mizero.com', '$2a$12$cpRzUxtYqwC6s1pFJ/zXOuJQgl35veyz6ZNIna9auydN7.J3dL3Im', 4, 3, 'active');

-- Department managers
UPDATE departments SET manager_id = (SELECT id FROM users WHERE email = 'john@mizero.com') WHERE name = 'IT Department';
UPDATE departments SET manager_id = (SELECT id FROM users WHERE email = 'stock@mizero.com') WHERE name = 'General Store';

-- Users who can operate across departments
INSERT INTO user_departments (user_id, department_id) VALUES
(2, 2),
(3, 1),
(3, 5),
(4, 3);

-- ============================================
-- Suppliers (Rwandan businesses and institutions)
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

-- ============================================
-- Items (prices reflect typical Kigali market rates)
-- ============================================
INSERT INTO items
  (sku, name, description, category, unit, quantity, minimum_stock, unit_cost, currency, item_type, department_id, created_by) VALUES
('INV-A001-0001', 'A4 Copy Paper 80gsm (Double A)', 'Standard A4 copy paper, 500 sheets per ream', 'Office Supplies', 'ream', 260, 40, 4800.00, 'RWF', 'consumable', 3, 1),
('INV-A001-0002', 'BIC Ballpoint Pens Blue (Box of 50)', 'Blue ink ballpoint pens, box of 50', 'Office Supplies', 'box', 80, 15, 10500.00, 'RWF', 'consumable', 3, 1),
('INV-A001-0003', 'Whiteboard Markers (Pack of 12)', 'Assorted colours, pack of 12 markers', 'Office Supplies', 'pack', 40, 10, 9000.00, 'RWF', 'consumable', 3, 1),
('INV-B002-0001', 'Dell Latitude 3420 Laptop', '14-inch business laptop, 8GB RAM, 256GB SSD', 'Electronics', 'pcs', 24, 5, 780000.00, 'RWF', 'non-consumable', 2, 1),
('INV-B002-0002', 'HP LaserJet Pro M404dn Printer', 'Monochrome laser printer, duplex, network ready', 'Electronics', 'pcs', 9, 2, 420000.00, 'RWF', 'non-consumable', 2, 1),
('INV-B002-0003', 'APC Back-UPS 650VA', 'Uninterruptible power supply, 650VA', 'Electronics', 'pcs', 15, 3, 145000.00, 'RWF', 'non-consumable', 2, 1),
('INV-C003-0001', 'Sulfo Multi-Purpose Detergent 5L', 'Multi-surface liquid detergent, 5 litres', 'Cleaning', 'bottle', 55, 12, 11500.00, 'RWF', 'consumable', 5, 1),
('INV-C003-0002', 'Toilet Paper (Pack of 10 Rolls)', '2-ply toilet tissue, pack of 10 rolls', 'Cleaning', 'pack', 160, 30, 4500.00, 'RWF', 'consumable', 5, 1),
('INV-D004-0001', 'Executive Office Chair', 'Ergonomic high-back office chair', 'Furniture', 'pcs', 20, 5, 95000.00, 'RWF', 'non-consumable', 1, 1),
('INV-D004-0002', 'Magnetic Whiteboard 120x90cm', 'Wall-mounted magnetic whiteboard with marker tray', 'Furniture', 'pcs', 11, 3, 65000.00, 'RWF', 'non-consumable', 1, 1);

-- ============================================
-- Stock in (purchases / deliveries)
-- ============================================
INSERT INTO stock_in
  (item_id, quantity, unit_price, supplier, supplier_type, department_id, reference_number, notes, date, created_by) VALUES
(1, 300, 4800.00,  'Kigali Stationers Ltd',     'vendor', 3, 'PO-2026-014', 'Quarterly office supplies order', '2026-07-06', 1),
(2, 100, 10500.00, 'Kigali Stationers Ltd',     'vendor', 3, 'PO-2026-014', 'Quarterly office supplies order', '2026-07-06', 1),
(3, 40,  9000.00,  'Zam Zam Stationery',        'vendor', 3, 'PO-2026-015', 'Whiteboard markers for training rooms', '2026-07-08', 1),
(4, 30,  780000.00,'BK TecHouse Ltd',           'vendor', 2, 'PO-2026-021', 'ICT equipment for new staff onboarding', '2026-07-13', 1),
(5, 10,  420000.00,'BK TecHouse Ltd',           'vendor', 2, 'PO-2026-021', 'Replacement printers for IT support', '2026-07-13', 1),
(6, 15,  145000.00,'BK TecHouse Ltd',           'vendor', 2, 'PO-2026-021', 'UPS units for workstations', '2026-07-13', 1),
(7, 80,  11500.00, 'Sulfo Rwanda Industries',   'vendor', 5, 'PO-2026-030', 'Monthly cleaning supplies', '2026-08-03', 1),
(8, 200, 4500.00,  'Sulfo Rwanda Industries',   'vendor', 5, 'PO-2026-030', 'Monthly cleaning supplies', '2026-08-03', 1),
(9, 25,  95000.00, 'Akagera Business Group',    'vendor', 1, 'PO-2026-036', 'Furnishing the new office wing', '2026-08-18', 1),
(10, 12, 65000.00, 'Akagera Business Group',    'vendor', 1, 'PO-2026-036', 'Whiteboards for meeting rooms', '2026-08-18', 1);

UPDATE stock_in si
JOIN suppliers s ON s.name = si.supplier
SET si.supplier_id = s.id;

-- ============================================
-- Stock out (issues to departments)
-- ============================================
INSERT INTO stock_out
  (item_id, quantity, unit_cost_at_time, recipient, department, reason, date, created_by) VALUES
(1, 40, 4800.00,  'Human Resources', 'Human Resources', 'Monthly office supplies for HR', '2026-09-01', 3),
(2, 20, 10500.00, 'Finance',         'Finance',         'Office supplies for finance team', '2026-09-01', 3),
(4, 5,  780000.00,'IT Department',   'IT Department',   'Laptops for new staff onboarding', '2026-09-07', 3),
(7, 25, 11500.00, 'Operations',      'Operations',      'Monthly office cleaning', '2026-09-15', 3),
(8, 40, 4500.00,  'Operations',      'Operations',      'Washroom supplies for head office', '2026-09-15', 3),
(9, 5,  95000.00, 'General Store',   'General Store',   'Replacement of worn office chairs', '2026-10-02', 3);

-- ============================================
-- Borrowings (non-consumable assets)
-- ============================================
INSERT INTO borrowings
  (item_id, borrower_name, borrower_phone, quantity, unit_cost_at_time, borrow_date, due_date, status, created_by) VALUES
(10, 'Josiane Umutoni',     '+250 733 204 517', 1, 65000.00,  '2026-10-05', '2026-11-04', 'overdue',  3),
(4,  'Diane Ingabire',      '+250 788 456 213', 1, 780000.00, '2026-10-20', '2026-11-19', 'borrowed', 3),
(5,  'Eric Nshimiyimana',   '+250 722 118 904', 1, 420000.00, '2026-10-27', '2026-11-26', 'borrowed', 3),
(4,  'Patrick Habimana',    '+250 788 331 670', 1, 780000.00, '2026-09-28', '2026-10-12', 'returned', 3);

-- Return of the laptop borrowed by Patrick Habimana
INSERT INTO returns (borrowing_id, returned_quantity, unit_cost_at_time, item_condition, notes, return_date, created_by)
VALUES (4, 1, 780000.00, 'good', 'Returned in good condition after field assignment', '2026-10-09', 3);

-- ============================================
-- Requests (staff supply requests)
-- ============================================
INSERT INTO requests
  (requester_id, item_id, quantity, justification, status, reviewed_by, reviewed_at, created_at, due_date) VALUES
(4, 1, 10, 'Paper for monthly HR reports and printing', 'pending', NULL, NULL, '2026-11-03 09:15:00', NULL),
(4, 2, 5,  'Pens running low in the HR office', 'approved', 3, '2026-10-28 10:40:00', '2026-10-27 14:20:00', NULL),
(4, 4, 1,  'Laptop for the new HR officer joining in December', 'pending', NULL, NULL, '2026-11-06 11:05:00', '2026-12-15');

-- ============================================
-- Notifications
-- ============================================
INSERT INTO notifications (user_id, title, message, module, reference_id, is_read) VALUES
(1, 'Welcome to Mizero TSS Inventory Hub', 'Your inventory management system is ready to use.', 'system', NULL, 0),
(2, 'New stock received', '30 Dell Latitude 3420 laptops were received from BK TecHouse Ltd under PO-2026-021.', 'inventory', 4, 0),
(3, 'Overdue borrowing', 'Magnetic Whiteboard 120x90cm borrowed by Josiane Umutoni is overdue (due 2026-11-04).', 'borrowings', 1, 0),
(3, 'New request', 'Claudine Mukamana requested 10 reams of A4 Copy Paper 80gsm.', 'requests', 1, 0);

-- ============================================
-- Activity logs
-- ============================================
INSERT INTO activity_logs (user_id, action, module, description) VALUES
(1, 'login',     'auth',      'Mugisha Chrispin logged in'),
(1, 'create',    'inventory', 'Seeded the Rwandan inventory catalogue (10 items)'),
(3, 'stock_in',  'inventory', 'Stock in: 30 laptops from BK TecHouse Ltd (PO-2026-021)'),
(3, 'stock_out', 'inventory', 'Stock out: 40 reams of A4 paper to Human Resources'),
(3, 'borrow',    'borrowings','Laptop issued to Diane Ingabire (due 2026-11-19)');

-- ============================================
-- Default password for all seeded users: password123
-- ============================================
