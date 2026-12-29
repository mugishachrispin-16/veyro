/**
 * Smart Seed Script - Rwandan demo data
 *
 * Cleans leftover test records from the database, then populates it with a
 * realistic Rwandan dataset (Kigali suppliers, Rwandan staff, RWF prices).
 * Safe to re-run: every insert is idempotent (INSERT ... ON DUPLICATE KEY
 * UPDATE) and transactional tables are reset first.
 *
 * Usage: node scripts/seed-data.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');

const DB = process.env.DB_NAME || 'mizero_inventory';
const config = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true
};

const PASSWORD_HASH = '$2a$12$cpRzUxtYqwC6s1pFJ/zXOuJQgl35veyz6ZNIna9auydN7.J3dL3Im'; // password123

// Suppliers that older migrations/seed runs created with placeholder contacts.
const LEGACY_SUPPLIERS = [
  'Rwanda Revenue Authority (RRA) Supplies',
  'Rwanda Social Security Board (RSSB)',
  'MINEDEC Supply Chain',
  'Horizon Logistics',
  'BK TecHouse'
];

const DEPARTMENTS = [
  ['General Store', 'Central store for office supplies and furniture - Kigali head office (Nyarugenge)'],
  ['IT Department', 'Information and communication technology equipment and support'],
  ['Human Resources', 'Human resources and administration supplies'],
  ['Finance', 'Finance and accounting department'],
  ['Operations', 'Operations, logistics and facilities management']
];

// Older databases used shortened department names; rename them in place so we
// do not end up with duplicate departments.
const LEGACY_DEPARTMENTS = [
  ['General', 'General Store'],
  ['IT', 'IT Department'],
  ['Logistics', 'Operations']
];

// Items from earlier placeholder seed data. Their SKUs never matched the new
// Rwandan catalogue, so upserting left them behind as duplicates.
const LEGACY_ITEMS = [
  'Office Paper A4',
  'Ballpoint Pens Blue',
  'Dell Latitude Laptop',
  'Book'
];

const USERS = [
  ['Mugisha Chrispin', 'admin@mizero.com', 1, null],
  ['Jean-Baptiste Nshimiyimana', 'john@mizero.com', 3, 'IT Department'],
  ['Aline Uwase', 'stock@mizero.com', 3, 'General Store'],
  ['Claudine Mukamana', 'staff@mizero.com', 4, 'Human Resources']
];

const USER_DEPARTMENTS = [
  ['john@mizero.com', 'IT Department'],
  ['stock@mizero.com', 'General Store'],
  ['stock@mizero.com', 'Operations'],
  ['staff@mizero.com', 'Human Resources']
];

const SUPPLIERS = [
  ['Kigali Stationers Ltd', 'Josiane Umutoni', 'sales@kigalistationers.rw', '+250 788 301 442', 'KN 3 Rd, Nyarugenge', 'Kigali', 'vendor', '102345678', 'Net 30'],
  ['Zam Zam Stationery', 'Hassan Mohamed', 'orders@zamzamstationery.rw', '+250 788 415 209', 'Nyabugogo Market, Nyarugenge', 'Kigali', 'vendor', '103456789', 'Cash on delivery'],
  ['BK TecHouse Ltd', 'Patrick Mugisha', 'procurement@bktecHouse.rw', '+250 788 762 118', 'KG 7 Ave, Kacyiru', 'Kigali', 'vendor', '104567890', 'Net 30'],
  ['Sulfo Rwanda Industries', 'Clementine Uwera', 'sales@sulforwanda.rw', '+250 788 220 431', 'KK 15 Rd, Kicukiro', 'Kigali', 'vendor', '105678901', 'Net 15'],
  ['Akagera Business Group', 'Jean-Baptiste Habimana', 'info@akagerabusiness.rw', '+250 788 904 663', 'KN 5 Rd, Nyarugenge', 'Kigali', 'vendor', '106789012', 'Net 30'],
  ['Rwanda Biomedical Center (RBC)', 'Logistics Office', 'logistics@rbc.gov.rw', '+250 788 500 112', 'KG 17 Ave, Kacyiru', 'Kigali', 'donor', null, 'Grant funded'],
  ['MINEDUC School Supplies', 'Francois Nkurunziza', 'supplies@mineduc.gov.rw', '+250 788 630 087', 'Kacyiru, Gasabo', 'Kigali', 'school_garden', null, 'Government contract']
];

// [sku, name, description, category, unit, quantity, minimum_stock, unit_cost,
//  item_type, department, created_by_email]
// Quantities are the final on-hand balances after the stock movements below.
const ITEMS = [
  ['INV-A001-0001', 'A4 Copy Paper 80gsm (Double A)', 'Standard A4 copy paper, 500 sheets per ream', 'Office Supplies', 'ream', 260, 40, 4800, 'consumable', 'Human Resources', 'admin@mizero.com'],
  ['INV-A001-0002', 'BIC Ballpoint Pens Blue (Box of 50)', 'Blue ink ballpoint pens, box of 50', 'Office Supplies', 'box', 80, 15, 10500, 'consumable', 'Human Resources', 'admin@mizero.com'],
  ['INV-A001-0003', 'Whiteboard Markers (Pack of 12)', 'Assorted colours, pack of 12 markers', 'Office Supplies', 'pack', 40, 10, 9000, 'consumable', 'Human Resources', 'admin@mizero.com'],
  ['INV-B002-0001', 'Dell Latitude 3420 Laptop', '14-inch business laptop, 8GB RAM, 256GB SSD', 'Electronics', 'pcs', 24, 5, 780000, 'non-consumable', 'IT Department', 'admin@mizero.com'],
  ['INV-B002-0002', 'HP LaserJet Pro M404dn Printer', 'Monochrome laser printer, duplex, network ready', 'Electronics', 'pcs', 9, 2, 420000, 'non-consumable', 'IT Department', 'admin@mizero.com'],
  ['INV-B002-0003', 'APC Back-UPS 650VA', 'Uninterruptible power supply, 650VA', 'Electronics', 'pcs', 15, 3, 145000, 'non-consumable', 'IT Department', 'admin@mizero.com'],
  ['INV-C003-0001', 'Sulfo Multi-Purpose Detergent 5L', 'Multi-surface liquid detergent, 5 litres', 'Cleaning', 'bottle', 55, 12, 11500, 'consumable', 'Operations', 'admin@mizero.com'],
  ['INV-C003-0002', 'Toilet Paper (Pack of 10 Rolls)', '2-ply toilet tissue, pack of 10 rolls', 'Cleaning', 'pack', 160, 30, 4500, 'consumable', 'Operations', 'admin@mizero.com'],
  ['INV-D004-0001', 'Executive Office Chair', 'Ergonomic high-back office chair', 'Furniture', 'pcs', 20, 5, 95000, 'non-consumable', 'General Store', 'admin@mizero.com'],
  ['INV-D004-0002', 'Magnetic Whiteboard 120x90cm', 'Wall-mounted magnetic whiteboard with marker tray', 'Furniture', 'pcs', 11, 3, 65000, 'non-consumable', 'General Store', 'admin@mizero.com']
];

// [sku, quantity, unit_price, supplier, department, reference, notes, date]
const STOCK_IN = [
  ['INV-A001-0001', 300, 4800, 'Kigali Stationers Ltd', 'Human Resources', 'PO-2026-014', 'Quarterly office supplies order', '2026-07-06'],
  ['INV-A001-0002', 100, 10500, 'Kigali Stationers Ltd', 'Human Resources', 'PO-2026-014', 'Quarterly office supplies order', '2026-07-06'],
  ['INV-A001-0003', 40, 9000, 'Zam Zam Stationery', 'Human Resources', 'PO-2026-015', 'Whiteboard markers for training rooms', '2026-07-08'],
  ['INV-B002-0001', 30, 780000, 'BK TecHouse Ltd', 'IT Department', 'PO-2026-021', 'ICT equipment for new staff onboarding', '2026-07-13'],
  ['INV-B002-0002', 10, 420000, 'BK TecHouse Ltd', 'IT Department', 'PO-2026-021', 'Replacement printers for IT support', '2026-07-13'],
  ['INV-B002-0003', 15, 145000, 'BK TecHouse Ltd', 'IT Department', 'PO-2026-021', 'UPS units for workstations', '2026-07-13'],
  ['INV-C003-0001', 80, 11500, 'Sulfo Rwanda Industries', 'Operations', 'PO-2026-030', 'Monthly cleaning supplies', '2026-08-03'],
  ['INV-C003-0002', 200, 4500, 'Sulfo Rwanda Industries', 'Operations', 'PO-2026-030', 'Monthly cleaning supplies', '2026-08-03'],
  ['INV-D004-0001', 25, 95000, 'Akagera Business Group', 'General Store', 'PO-2026-036', 'Furnishing the new office wing', '2026-08-18'],
  ['INV-D004-0002', 12, 65000, 'Akagera Business Group', 'General Store', 'PO-2026-036', 'Whiteboards for meeting rooms', '2026-08-18']
];

// [sku, quantity, recipient, department, reason, date, issued_by_email]
const STOCK_OUT = [
  ['INV-A001-0001', 40, 'Human Resources', 'Human Resources', 'Monthly office supplies for HR', '2026-09-01', 'stock@mizero.com'],
  ['INV-A001-0002', 20, 'Finance', 'Finance', 'Office supplies for finance team', '2026-09-01', 'stock@mizero.com'],
  ['INV-B002-0001', 5, 'IT Department', 'IT Department', 'Laptops for new staff onboarding', '2026-09-07', 'stock@mizero.com'],
  ['INV-C003-0001', 25, 'Operations', 'Operations', 'Monthly office cleaning', '2026-09-15', 'stock@mizero.com'],
  ['INV-C003-0002', 40, 'Operations', 'Operations', 'Washroom supplies for head office', '2026-09-15', 'stock@mizero.com'],
  ['INV-D004-0001', 5, 'General Store', 'General Store', 'Replacement of worn office chairs', '2026-10-02', 'stock@mizero.com']
];

// [sku, borrower_name, borrower_phone, quantity, borrow_date, due_date, status,
//  issued_by_email, return_date, return_condition, return_notes]
const BORROWINGS = [
  ['INV-D004-0002', 'Josiane Umutoni', '+250 733 204 517', 1, '2026-10-05', '2026-11-04', 'overdue', 'stock@mizero.com', null, null, null],
  ['INV-B002-0001', 'Diane Ingabire', '+250 788 456 213', 1, '2026-10-20', '2026-11-19', 'borrowed', 'stock@mizero.com', null, null, null],
  ['INV-B002-0002', 'Eric Nshimiyimana', '+250 722 118 904', 1, '2026-10-27', '2026-11-26', 'borrowed', 'stock@mizero.com', null, null, null],
  ['INV-B002-0001', 'Patrick Habimana', '+250 788 331 670', 1, '2026-09-28', '2026-10-12', 'returned', 'stock@mizero.com', '2026-10-09', 'good', 'Returned in good condition after field assignment']
];

// [requester_email, sku, quantity, justification, status, reviewer_email,
//  reviewed_at, created_at, due_date]
const REQUESTS = [
  ['staff@mizero.com', 'INV-A001-0001', 10, 'Paper for monthly HR reports and printing', 'pending', null, null, '2026-11-03 09:15:00', null],
  ['staff@mizero.com', 'INV-A001-0002', 5, 'Pens running low in the HR office', 'approved', 'stock@mizero.com', '2026-10-28 10:40:00', '2026-10-27 14:20:00', null],
  ['staff@mizero.com', 'INV-B002-0001', 1, 'Laptop for the new HR officer joining in December', 'pending', null, null, '2026-11-06 11:05:00', '2026-12-15']
];

const ACTIVITY_LOGS = [
  ['admin@mizero.com', 'login', 'auth', 'Mugisha Chrispin logged in'],
  ['admin@mizero.com', 'create', 'inventory', 'Seeded the Rwandan inventory catalogue (10 items)'],
  ['stock@mizero.com', 'stock_in', 'inventory', 'Stock in: 30 laptops from BK TecHouse Ltd (PO-2026-021)'],
  ['stock@mizero.com', 'stock_out', 'inventory', 'Stock out: 40 reams of A4 paper to Human Resources'],
  ['stock@mizero.com', 'borrow', 'borrowings', 'Laptop issued to Diane Ingabire (due 2026-11-19)']
];

let conn;

async function hasTable(name) {
  const [rows] = await conn.query(
    'SELECT 1 FROM information_schema.tables WHERE table_schema = ? AND table_name = ?',
    [DB, name]
  );
  return rows.length > 0;
}

async function hasColumn(table, column) {
  const [rows] = await conn.query(
    'SELECT 1 FROM information_schema.columns WHERE table_schema = ? AND table_name = ? AND column_name = ?',
    [DB, table, column]
  );
  return rows.length > 0;
}

async function main() {
  conn = await mysql.createConnection(config);
  await conn.query(`USE \`${DB}\``);
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');

  const seedLog = [];

  // ---- 1. Reset transactional data ----
  console.log('🧹 Clearing old transactional data...');
  const transactionalTables = [
    'leftovers', 'request_returns', 'request_allocations', 'damage_payments',
    'damage_liabilities', 'returns', 'stock_adjustments', 'stock_out',
    'stock_in', 'borrowings', 'requests', 'notifications', 'budgets'
  ];
  for (const table of transactionalTables) {
    if (await hasTable(table)) {
      await conn.query(`DELETE FROM \`${table}\``);
    }
  }
  console.log('  ✅ Transactional tables reset');
  seedLog.push('Transactional tables reset');

  // ---- 2. Reconcile legacy department names ----
  console.log('\n🧹 Normalising department names...');
  for (const [oldName, newName] of LEGACY_DEPARTMENTS) {
    const [oldRows] = await conn.query('SELECT id FROM departments WHERE name = ?', [oldName]);
    const [newRows] = await conn.query('SELECT id FROM departments WHERE name = ?', [newName]);
    if (oldRows.length === 0) continue;

    const oldId = oldRows[0].id;
    if (newRows.length > 0) {
      const newId = newRows[0].id;
      await conn.query('UPDATE users SET department_id = ? WHERE department_id = ?', [newId, oldId]);
      await conn.query('UPDATE items SET department_id = ? WHERE department_id = ?', [newId, oldId]);
      if (await hasTable('stock_in')) {
        await conn.query('UPDATE stock_in SET department_id = ? WHERE department_id = ?', [newId, oldId]);
      }
      if (await hasTable('budgets')) {
        await conn.query('DELETE FROM budgets WHERE department_id = ?', [oldId]);
      }
      if (await hasTable('user_departments')) {
        await conn.query('DELETE FROM user_departments WHERE department_id = ?', [oldId]);
      }
      await conn.query('DELETE FROM departments WHERE id = ?', [oldId]);
      console.log(`  ↺ Merged department "${oldName}" into "${newName}"`);
    } else {
      await conn.query('UPDATE departments SET name = ? WHERE id = ?', [newName, oldId]);
      console.log(`  ↺ Renamed department "${oldName}" → "${newName}"`);
    }
  }

  // ---- 3. Remove leftover test records ----
  console.log('\n🧹 Removing test records...');
  const [testDepts] = await conn.query(
    "SELECT id FROM departments WHERE name LIKE 'CSRF-Test%' OR name LIKE 'Test %' OR name LIKE 'TEST %' OR name LIKE 'ReqTest%'"
  );
  for (const d of testDepts) {
    if (await hasTable('user_departments')) {
      await conn.query('DELETE FROM user_departments WHERE department_id = ?', [d.id]);
    }
    await conn.query('UPDATE users SET department_id = NULL WHERE department_id = ?', [d.id]);
    await conn.query('UPDATE items SET department_id = NULL WHERE department_id = ?', [d.id]);
    await conn.query('DELETE FROM departments WHERE id = ?', [d.id]);
  }
  if (testDepts.length) console.log(`  ✗ Removed ${testDepts.length} test department(s)`);

  const [testItems] = await conn.query(
    `DELETE FROM items WHERE sku LIKE 'TST-%' OR sku LIKE 'TEST-%' OR sku LIKE 'REQ-T-%' OR sku LIKE 'PAP-%'
       OR name LIKE 'Test %' OR name LIKE '%Test Item%' OR name LIKE 'CSV Import Test%'
       OR name LIKE '%[stale run]%' OR name IN (?)`,
    [LEGACY_ITEMS]
  );
  if (testItems.affectedRows) console.log(`  ✗ Removed ${testItems.affectedRows} test item(s)`);

  const [testUsers] = await conn.query(
    "DELETE FROM users WHERE email LIKE '%@test.com' OR email LIKE '%@test.local' OR email LIKE 'test%@%' OR full_name LIKE 'Test %' OR full_name LIKE 'Request Staff%' OR full_name LIKE 'Request Manager%'"
  );
  if (testUsers.affectedRows) console.log(`  ✗ Removed ${testUsers.affectedRows} test user(s)`);
  seedLog.push(`Cleaned ${testDepts.length} test dept(s), ${testItems.affectedRows} test item(s), ${testUsers.affectedRows} test user(s)`);

  if (await hasTable('suppliers')) {
    const [legacySupplierRows] = await conn.query(
      'SELECT id FROM suppliers WHERE name IN (?)',
      [LEGACY_SUPPLIERS]
    );
    for (const s of legacySupplierRows) {
      if (await hasColumn('stock_in', 'supplier_id')) {
        await conn.query('UPDATE stock_in SET supplier_id = NULL WHERE supplier_id = ?', [s.id]);
      }
      await conn.query('DELETE FROM suppliers WHERE id = ?', [s.id]);
    }
    if (legacySupplierRows.length) console.log(`  ✗ Removed ${legacySupplierRows.length} placeholder supplier(s)`);
  }

  // ---- 4. Departments ----
  console.log('\n📦 Seeding departments...');
  for (const [name, description] of DEPARTMENTS) {
    await conn.query(
      `INSERT INTO departments (name, description)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE description = VALUES(description)`,
      [name, description]
    );
  }
  const [deptRows] = await conn.query('SELECT id, name FROM departments');
  const deptMap = {};
  deptRows.forEach(d => { deptMap[d.name] = d.id; });
  console.log(`  ✅ ${DEPARTMENTS.length} departments upserted`);
  seedLog.push(`${DEPARTMENTS.length} Rwandan departments`);

  // ---- 5. Users ----
  console.log('\n👤 Seeding users...');
  const userCols = ['full_name', 'email', 'password', 'role_id', 'department_id', 'status'];
  const userUpdates = ['full_name = VALUES(full_name)', 'role_id = VALUES(role_id)',
    'department_id = VALUES(department_id)', "status = 'active'"];
  if (await hasColumn('users', 'must_change_password')) {
    userCols.push('must_change_password');
    userUpdates.push('must_change_password = 0');
  }
  const userPlaceholder = `(${userCols.map(() => '?').join(', ')})`;
  for (const [fullName, email, roleId, deptName] of USERS) {
    const values = [fullName, email, PASSWORD_HASH, roleId, deptName ? deptMap[deptName] : null, 'active'];
    if (userCols.includes('must_change_password')) values.push(0);
    await conn.query(
      `INSERT INTO users (${userCols.join(', ')}) VALUES ${userPlaceholder}
       ON DUPLICATE KEY UPDATE ${userUpdates.join(', ')}`,
      values
    );
  }
  const [userRows] = await conn.query('SELECT id, email FROM users WHERE email IN (?)', [USERS.map(u => u[1])]);
  const userMap = {};
  userRows.forEach(u => { userMap[u.email] = u.id; });
  console.log(`  ✅ ${USERS.length} users upserted`);
  seedLog.push(`${USERS.length} Rwandan users`);

  // ---- 6. Department managers and cross-department access ----
  await conn.query('UPDATE departments SET manager_id = ? WHERE id = ?', [userMap['john@mizero.com'], deptMap['IT Department']]);
  await conn.query('UPDATE departments SET manager_id = ? WHERE id = ?', [userMap['stock@mizero.com'], deptMap['General Store']]);
  if (await hasTable('user_departments')) {
    for (const [email, deptName] of USER_DEPARTMENTS) {
      await conn.query(
        'INSERT IGNORE INTO user_departments (user_id, department_id) VALUES (?, ?)',
        [userMap[email], deptMap[deptName]]
      );
    }
  }
  console.log('  ✅ Department managers and memberships assigned');

  // ---- 7. Suppliers ----
  console.log('\n🚚 Seeding suppliers...');
  const supplierCols = ['name', 'contact_person', 'email', 'phone', 'address', 'city', 'supplier_type', 'tax_id', 'payment_terms', 'status', 'created_by'];
  if (await hasTable('suppliers')) {
    for (const s of SUPPLIERS) {
      const [name, contact, email, phone, address, city, type, taxId, terms] = s;
      const [existing] = await conn.query('SELECT id FROM suppliers WHERE name = ?', [name]);
      const values = [name, contact, email, phone, address, city, type, taxId, terms, 'active', userMap['admin@mizero.com']];
      if (existing.length) {
        await conn.query(
          `UPDATE suppliers SET ${supplierCols.slice(1).map(c => `${c} = ?`).join(', ')} WHERE id = ?`,
          [...values.slice(1), existing[0].id]
        );
      } else {
        await conn.query(
          `INSERT INTO suppliers (${supplierCols.join(', ')}) VALUES (${supplierCols.map(() => '?').join(', ')})`,
          values
        );
      }
    }
    console.log(`  ✅ ${SUPPLIERS.length} Rwandan suppliers upserted`);
    seedLog.push(`${SUPPLIERS.length} Rwandan suppliers`);
  }

  // ---- 8. Items ----
  console.log('\n📦 Seeding items...');
  for (const [sku, name, desc, category, unit, qty, minStock, cost, type, deptName, createdBy] of ITEMS) {
    await conn.query(
      `INSERT INTO items (sku, name, description, category, unit, quantity, minimum_stock, unit_cost, currency, item_type, department_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'RWF', ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description),
                               category = VALUES(category), unit = VALUES(unit),
                               quantity = VALUES(quantity), minimum_stock = VALUES(minimum_stock),
                               unit_cost = VALUES(unit_cost), item_type = VALUES(item_type),
                               department_id = VALUES(department_id), deleted_at = NULL`,
      [sku, name, desc, category, unit, qty, minStock, cost, type, deptMap[deptName], userMap[createdBy]]
    );
  }
  const [itemRows] = await conn.query('SELECT id, sku FROM items WHERE sku IN (?)', [ITEMS.map(i => i[0])]);
  const itemMap = {};
  itemRows.forEach(i => { itemMap[i.sku] = i.id; });
  console.log(`  ✅ ${ITEMS.length} items upserted`);
  seedLog.push(`${ITEMS.length} inventory items`);

  const [costRows] = await conn.query('SELECT sku, unit_cost FROM items');
  const costMap = {};
  costRows.forEach(r => { costMap[r.sku] = Number(r.unit_cost); });

  // ---- 9. Stock in ----
  console.log('\n📥 Seeding stock_in records...');
  const stockInCols = ['item_id', 'quantity', 'unit_price', 'supplier', 'supplier_type', 'supplier_id',
    'department_id', 'reference_number', 'notes', 'date', 'created_by'];
  const stockInAvailable = [];
  for (const col of stockInCols) {
    if (col === 'supplier_type' || col === 'supplier_id' || col === 'department_id') {
      if (await hasColumn('stock_in', col)) stockInAvailable.push(col);
    } else {
      stockInAvailable.push(col);
    }
  }
  const supplierIdMap = {};
  if (await hasTable('suppliers')) {
    const [supplierRows] = await conn.query('SELECT id, name FROM suppliers');
    supplierRows.forEach(s => { supplierIdMap[s.name] = s.id; });
  }
  for (const [sku, qty, price, supplier, deptName, ref, notes, date] of STOCK_IN) {
    const row = {
      item_id: itemMap[sku], quantity: qty, unit_price: price, supplier,
      supplier_type: SUPPLIERS.find(s => s[0] === supplier)?.[6] || 'vendor',
      supplier_id: supplierIdMap[supplier] || null,
      department_id: deptMap[deptName], reference_number: ref, notes,
      date, created_by: userMap['admin@mizero.com']
    };
    await conn.query(
      `INSERT INTO stock_in (${stockInAvailable.join(', ')})
       VALUES (${stockInAvailable.map(() => '?').join(', ')})`,
      stockInAvailable.map(c => row[c])
    );
  }
  console.log(`  ✅ ${STOCK_IN.length} stock_in records inserted`);
  seedLog.push(`${STOCK_IN.length} stock-in records`);

  // ---- 10. Stock out ----
  console.log('\n📤 Seeding stock_out records...');
  for (const [sku, qty, recipient, deptName, reason, date, issuedBy] of STOCK_OUT) {
    const unitCost = costMap[sku] || 0;
    await conn.query(
      `INSERT INTO stock_out (item_id, quantity, unit_cost_at_time, recipient, department, reason, date, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [itemMap[sku], qty, unitCost, recipient, deptName, reason, date, userMap[issuedBy]]
    );
  }
  console.log(`  ✅ ${STOCK_OUT.length} stock_out records inserted`);
  seedLog.push(`${STOCK_OUT.length} stock-out records`);

  // ---- 11. Borrowings and returns ----
  console.log('\n🔁 Seeding borrowings...');
  for (const [sku, borrower, phone, qty, borrowDate, dueDate, status, issuedBy, returnDate, condition, returnNotes] of BORROWINGS) {
    const unitCost = costMap[sku] || 0;
    const [result] = await conn.query(
      `INSERT INTO borrowings (item_id, borrower_name, borrower_phone, quantity, unit_cost_at_time,
                               borrow_date, due_date, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [itemMap[sku], borrower, phone, qty, unitCost, borrowDate, dueDate, status, userMap[issuedBy]]
    );
    if (returnDate) {
      await conn.query(
        `INSERT INTO returns (borrowing_id, returned_quantity, unit_cost_at_time, item_condition, notes, return_date, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [result.insertId, qty, unitCost, condition, returnNotes, returnDate, userMap[issuedBy]]
      );
    }
  }
  console.log(`  ✅ ${BORROWINGS.length} borrowings inserted`);
  seedLog.push(`${BORROWINGS.length} borrowings (1 overdue, 1 returned)`);

  // ---- 12. Requests ----
  console.log('\n📝 Seeding requests...');
  const requestHasDueDate = await hasColumn('requests', 'due_date');
  const requestCols = ['requester_id', 'item_id', 'quantity', 'justification', 'status',
    'reviewed_by', 'reviewed_at', 'created_at'];
  if (requestHasDueDate) requestCols.push('due_date');
  for (const [requester, sku, qty, justification, status, reviewer, reviewedAt, createdAt, dueDate] of REQUESTS) {
    const row = {
      requester_id: userMap[requester], item_id: itemMap[sku], quantity: qty, justification, status,
      reviewed_by: reviewer ? userMap[reviewer] : null, reviewed_at: reviewedAt, created_at: createdAt,
      due_date: dueDate
    };
    await conn.query(
      `INSERT INTO requests (${requestCols.join(', ')})
       VALUES (${requestCols.map(() => '?').join(', ')})`,
      requestCols.map(c => row[c])
    );
  }
  const [firstRequest] = await conn.query('SELECT id FROM requests ORDER BY id LIMIT 1');
  const requestRefId = firstRequest.length ? firstRequest[0].id : null;
  console.log(`  ✅ ${REQUESTS.length} requests inserted`);
  seedLog.push(`${REQUESTS.length} staff requests`);

  // ---- 13. Notifications ----
  console.log('\n🔔 Seeding notifications...');
  const notifications = [
    [userMap['admin@mizero.com'], 'Welcome to Mizero TSS Inventory Hub', 'Your inventory management system is ready to use.', 'system', null],
    [userMap['john@mizero.com'], 'New stock received', '30 Dell Latitude 3420 laptops were received from BK TecHouse Ltd under PO-2026-021.', 'inventory', itemMap['INV-B002-0001']],
    [userMap['stock@mizero.com'], 'Overdue borrowing', 'Magnetic Whiteboard 120x90cm borrowed by Josiane Umutoni is overdue (due 2026-11-04).', 'borrowings', null],
    [userMap['stock@mizero.com'], 'New request', 'Claudine Mukamana requested 10 reams of A4 Copy Paper 80gsm.', 'requests', requestRefId]
  ];
  for (const [userId, title, msg, module, refId] of notifications) {
    await conn.query(
      'INSERT INTO notifications (user_id, title, message, module, reference_id) VALUES (?, ?, ?, ?, ?)',
      [userId, title, msg, module, refId]
    );
  }
  console.log(`  ✅ ${notifications.length} notifications inserted`);
  seedLog.push(`${notifications.length} notifications`);

  // ---- 14. Activity logs ----
  console.log('\n📋 Seeding activity logs...');
  await conn.query('DELETE FROM activity_logs');
  for (const [email, action, module, description] of ACTIVITY_LOGS) {
    await conn.query(
      'INSERT INTO activity_logs (user_id, action, module, description) VALUES (?, ?, ?, ?)',
      [userMap[email], action, module, description]
    );
  }
  console.log(`  ✅ ${ACTIVITY_LOGS.length} activity logs inserted`);
  seedLog.push(`${ACTIVITY_LOGS.length} activity logs`);

  await conn.query('SET FOREIGN_KEY_CHECKS = 1');

  console.log('\n═══════════════════════════════════════');
  console.log('✅ Seed complete! (Rwandan demo data)');
  console.log('───────────────────────────────────────');
  seedLog.forEach(s => console.log(`  • ${s}`));
  console.log('  • Default password: password123');
  console.log('═══════════════════════════════════════');

  await conn.end();
}

main().catch(async err => {
  console.error('\n❌ Seed failed:', err.message);
  if (conn) {
    try {
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
      await conn.end();
    } catch (_) { /* connection already closed */ }
  }
  process.exit(1);
});
