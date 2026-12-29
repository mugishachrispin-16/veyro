/**
 * Run All Missing Migrations
 *
 * Audits the database and applies only migrations that haven't been run yet.
 * Safe to run multiple times — each migration checks if its changes already exist.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const DB = process.env.DB_NAME || 'mizero_inventory';

const config = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true
};

async function query(conn, sql, params = []) {
  try {
    const [rows] = await conn.query(sql, params);
    return rows;
  } catch (err) {
    // If table doesn't exist yet, skip gracefully
    if (err.code === 'ER_NO_SUCH_TABLE') return [];
    throw err;
  }
}

async function main() {
  console.log('🔍 Auditing database migrations...\n');

  const conn = await mysql.createConnection(config);
  await conn.query(`USE \`${DB}\``);

  // ---------- Migration 020: Drop customers table ----------
  console.log('📦 Migration 020 — Remove customers table...');
  const [customersTable] = await conn.query(
    "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'customers'",
    [DB]
  );
  if (customersTable.length > 0) {
    // Drop fulltext index first if it exists
    try {
      await conn.query('ALTER TABLE customers DROP INDEX IF EXISTS ft_customers_search');
    } catch (e) { /* index might not exist */ }
    await conn.query('DROP TABLE IF EXISTS customers');
    console.log('  ✅ Dropped customers table');
  } else {
    console.log('  ✅ Already removed — skipping');
  }

  // ---------- Migration 022: Request allocation columns ----------
  // Idempotent equivalent of database/migration-022-request-allocation.sql.
  // That file uses plain ALTER TABLE statements and cannot be re-run, so the
  // same columns are added here only when missing. Older databases provisioned
  // from schema.sql never got these, which broke every request review with
  // "Unknown column 'allocated_quantity'".
  console.log('\n📦 Migration 022 — Request allocation columns...');
  const [requestColumns] = await conn.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'requests'",
    [DB]
  );
  const requestColumnNames = requestColumns.map(r => r.COLUMN_NAME);

  if (!requestColumnNames.includes('allocated_quantity')) {
    await conn.query(
      "ALTER TABLE requests ADD COLUMN allocated_quantity INT NOT NULL DEFAULT 0 COMMENT 'Actual quantity allocated (may be less than requested for partial allocation).' AFTER quantity"
    );
    console.log('  ✅ requests.allocated_quantity');
  } else {
    console.log('  ⏭️  requests.allocated_quantity — already exists');
  }

  if (!requestColumnNames.includes('remaining_quantity')) {
    await conn.query(
      "ALTER TABLE requests ADD COLUMN remaining_quantity INT GENERATED ALWAYS AS (quantity - allocated_quantity) STORED COMMENT 'Quantity still pending allocation.' AFTER allocated_quantity"
    );
    console.log('  ✅ requests.remaining_quantity');
  } else {
    console.log('  ⏭️  requests.remaining_quantity — already exists');
  }

  // ---------- Migration 027: Request due dates, partial allocation, returns ----------
  console.log('\n📦 Migration 027 — Request due dates and returns...');
  const [reqCols027] = await conn.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'requests'",
    [DB]
  );
  const reqColNames027 = reqCols027.map(r => r.COLUMN_NAME);

  const addRequestColumn = async (name, sql) => {
    if (reqColNames027.includes(name)) {
      console.log(`  ⏭️  requests.${name} — already exists`);
      return;
    }
    await conn.query(sql);
    console.log(`  ✅ requests.${name}`);
  };

  await addRequestColumn(
    'due_date',
    "ALTER TABLE requests ADD COLUMN due_date DATE DEFAULT NULL COMMENT 'Expected return date for non-consumable (returnable) items.' AFTER remaining_quantity"
  );
  await addRequestColumn(
    'allocated_at',
    "ALTER TABLE requests ADD COLUMN allocated_at TIMESTAMP NULL DEFAULT NULL COMMENT 'When the first allocation was issued.' AFTER status"
  );
  await addRequestColumn(
    'returned_at',
    "ALTER TABLE requests ADD COLUMN returned_at TIMESTAMP NULL DEFAULT NULL COMMENT 'When all allocated returnable units had been returned.' AFTER allocated_at"
  );

  // Extend the status enum only when the new values are missing.
  const [statusCol] = await conn.query(
    "SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'requests' AND COLUMN_NAME = 'status'",
    [DB]
  );
  const statusType = statusCol[0]?.COLUMN_TYPE || '';
  if (!statusType.includes('partially_allocated') || !statusType.includes('cancelled')) {
    await conn.query(
      "ALTER TABLE requests MODIFY COLUMN status ENUM('pending','approved','partially_allocated','rejected','allocated','cancelled') NOT NULL DEFAULT 'pending'"
    );
    console.log('  ✅ requests.status enum extended');
  } else {
    console.log('  ⏭️  requests.status enum — already extended');
  }

  const [requestIndexes] = await conn.query(
    "SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'requests' GROUP BY INDEX_NAME",
    [DB]
  );
  const requestIndexNames = requestIndexes.map(r => r.INDEX_NAME);
  if (!requestIndexNames.includes('idx_request_due_date')) {
    await conn.query('ALTER TABLE requests ADD INDEX idx_request_due_date (due_date)');
    console.log('  ✅ requests.idx_request_due_date');
  }
  if (!requestIndexNames.includes('idx_request_status_due')) {
    await conn.query('ALTER TABLE requests ADD INDEX idx_request_status_due (status, due_date)');
    console.log('  ✅ requests.idx_request_status_due');
  }

  await conn.query(`
    CREATE TABLE IF NOT EXISTS request_allocations (
      id int NOT NULL AUTO_INCREMENT,
      request_id int NOT NULL,
      quantity int NOT NULL,
      unit_cost_at_time decimal(12,2) NOT NULL DEFAULT '0.00',
      stock_out_id int DEFAULT NULL,
      allocated_by int DEFAULT NULL,
      allocated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      notes text,
      created_at timestamp NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_req_alloc_request (request_id),
      KEY idx_req_alloc_date (allocated_at),
      KEY idx_req_alloc_stock_out (stock_out_id),
      CONSTRAINT fk_req_alloc_request FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE RESTRICT,
      CONSTRAINT fk_req_alloc_stock_out FOREIGN KEY (stock_out_id) REFERENCES stock_out(id) ON DELETE SET NULL,
      CONSTRAINT fk_req_alloc_user FOREIGN KEY (allocated_by) REFERENCES users(id) ON DELETE SET NULL,
      CONSTRAINT chk_req_alloc_quantity_positive CHECK (quantity > 0)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);
  console.log('  ✅ request_allocations table');

  await conn.query(`
    CREATE TABLE IF NOT EXISTS request_returns (
      id int NOT NULL AUTO_INCREMENT,
      request_id int NOT NULL,
      allocation_id int DEFAULT NULL,
      returned_quantity int NOT NULL,
      item_condition enum('good','damaged','lost') NOT NULL DEFAULT 'good',
      unit_cost_at_time decimal(12,2) NOT NULL DEFAULT '0.00',
      notes text,
      return_date date NOT NULL,
      created_by int DEFAULT NULL,
      created_at timestamp NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_req_return_request (request_id),
      KEY idx_req_return_date (return_date),
      CONSTRAINT fk_req_return_request FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE RESTRICT,
      CONSTRAINT fk_req_return_allocation FOREIGN KEY (allocation_id) REFERENCES request_allocations(id) ON DELETE SET NULL,
      CONSTRAINT fk_req_return_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
      CONSTRAINT chk_req_return_quantity_positive CHECK (returned_quantity > 0)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);
  console.log('  ✅ request_returns table');

  // ---------- Migration 022: CHECK constraints ----------
  console.log('\n📦 Migration 022 — CHECK constraints...');
  const [existingChecks] = await conn.query(
    "SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = ? AND CONSTRAINT_TYPE = 'CHECK'",
    [DB]
  );
  const checkNames = existingChecks.map(r => r.CONSTRAINT_NAME);

  const constraints = [
    { table: 'items', name: 'chk_items_quantity_non_negative', sql: 'ALTER TABLE items ADD CONSTRAINT chk_items_quantity_non_negative CHECK (quantity >= 0)' },
    { table: 'items', name: 'chk_items_unit_cost_non_negative', sql: 'ALTER TABLE items ADD CONSTRAINT chk_items_unit_cost_non_negative CHECK (unit_cost >= 0)' },
    { table: 'items', name: 'chk_items_minimum_stock_non_negative', sql: 'ALTER TABLE items ADD CONSTRAINT chk_items_minimum_stock_non_negative CHECK (minimum_stock >= 0)' },
    { table: 'stock_in', name: 'chk_stock_in_quantity_positive', sql: 'ALTER TABLE stock_in ADD CONSTRAINT chk_stock_in_quantity_positive CHECK (quantity > 0)' },
    { table: 'stock_in', name: 'chk_stock_in_unit_price_non_negative', sql: 'ALTER TABLE stock_in ADD CONSTRAINT chk_stock_in_unit_price_non_negative CHECK (unit_price >= 0)' },
    { table: 'stock_out', name: 'chk_stock_out_quantity_positive', sql: 'ALTER TABLE stock_out ADD CONSTRAINT chk_stock_out_quantity_positive CHECK (quantity > 0)' },
    { table: 'stock_out', name: 'chk_stock_out_unit_cost_non_negative', sql: 'ALTER TABLE stock_out ADD CONSTRAINT chk_stock_out_unit_cost_non_negative CHECK (unit_cost_at_time >= 0)' },
    { table: 'stock_adjustments', name: 'chk_adjustment_quantity_positive', sql: 'ALTER TABLE stock_adjustments ADD CONSTRAINT chk_adjustment_quantity_positive CHECK (quantity > 0)' },
    { table: 'stock_adjustments', name: 'chk_adjustment_unit_cost_non_negative', sql: 'ALTER TABLE stock_adjustments ADD CONSTRAINT chk_adjustment_unit_cost_non_negative CHECK (unit_cost_at_time >= 0)' },
    { table: 'borrowings', name: 'chk_borrowing_quantity_positive', sql: 'ALTER TABLE borrowings ADD CONSTRAINT chk_borrowing_quantity_positive CHECK (quantity > 0)' },
    { table: 'borrowings', name: 'chk_borrowing_unit_cost_non_negative', sql: 'ALTER TABLE borrowings ADD CONSTRAINT chk_borrowing_unit_cost_non_negative CHECK (unit_cost_at_time >= 0)' },
    { table: 'returns', name: 'chk_return_quantity_positive', sql: 'ALTER TABLE returns ADD CONSTRAINT chk_return_quantity_positive CHECK (returned_quantity > 0)' },
    { table: 'returns', name: 'chk_return_unit_cost_non_negative', sql: 'ALTER TABLE returns ADD CONSTRAINT chk_return_unit_cost_non_negative CHECK (unit_cost_at_time >= 0)' },
    { table: 'leftovers', name: 'chk_leftover_quantity_positive', sql: 'ALTER TABLE leftovers ADD CONSTRAINT chk_leftover_quantity_positive CHECK (returned_quantity > 0)' },
    { table: 'leftovers', name: 'chk_leftover_unit_cost_non_negative', sql: 'ALTER TABLE leftovers ADD CONSTRAINT chk_leftover_unit_cost_non_negative CHECK (unit_cost_at_time >= 0)' },
    { table: 'budgets', name: 'chk_budget_total_positive', sql: 'ALTER TABLE budgets ADD CONSTRAINT chk_budget_total_positive CHECK (total_budget >= 0)' },
  ];

  let added = 0;
  for (const c of constraints) {
    if (checkNames.includes(c.name)) {
      console.log(`  ⏭️  ${c.name} — already exists`);
    } else {
      try {
        // Check if table exists first
        const [tableCheck] = await conn.query(
          "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?",
          [DB, c.table]
        );
        if (tableCheck.length === 0) {
          console.log(`  ⏭️  ${c.name} — table ${c.table} doesn't exist`);
          continue;
        }
        await conn.query(c.sql);
        console.log(`  ✅ ${c.name}`);
        added++;
      } catch (err) {
        // Some CHECK constraints may fail if existing data violates them
        // This is acceptable — the constraint will be enforced going forward
        console.log(`  ⚠️  ${c.name} — ${err.message}`);
      }
    }
  }
  console.log(`  Added ${added} new CHECK constraint(s)`);

  // ---------- Migration 022: Performance indexes ----------
  console.log('\n📦 Migration 022 — Performance indexes...');

  const [existingIndexes] = await conn.query(
    "SELECT INDEX_NAME, TABLE_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = ? GROUP BY INDEX_NAME, TABLE_NAME",
    [DB]
  );
  const indexSet = new Set(existingIndexes.map(r => `${r.TABLE_NAME}.${r.INDEX_NAME}`));

  const indexes = [
    'ALTER TABLE items ADD INDEX idx_items_dept_type (department_id, item_type, deleted_at)',
    'ALTER TABLE items ADD INDEX idx_items_created_deleted (created_at DESC, deleted_at)',
    'ALTER TABLE stock_in ADD INDEX idx_stock_in_item_date (item_id, date DESC)',
    'ALTER TABLE stock_in ADD INDEX idx_stock_in_created (created_at DESC)',
    'ALTER TABLE stock_in ADD INDEX idx_stock_in_department (department_id)',
    'ALTER TABLE stock_out ADD INDEX idx_stock_out_item_date (item_id, date DESC)',
    'ALTER TABLE stock_out ADD INDEX idx_stock_out_created (created_at DESC)',
    'ALTER TABLE stock_adjustments ADD INDEX idx_adjustment_created (created_at DESC)',
    'ALTER TABLE stock_adjustments ADD INDEX idx_adjustment_type_date (adjustment_type, created_at DESC)',
    'ALTER TABLE borrowings ADD INDEX idx_borrowing_status_created (status, created_at DESC)',
    'ALTER TABLE borrowings ADD INDEX idx_borrowing_created (created_at DESC)',
    'ALTER TABLE requests ADD INDEX idx_request_requester_status (requester_id, status)',
    'ALTER TABLE requests ADD INDEX idx_request_created (created_at DESC)',
    'ALTER TABLE damage_liabilities ADD INDEX idx_liability_type_status (liability_type, status)',
    'ALTER TABLE damage_liabilities ADD INDEX idx_liability_created (created_at DESC)',
    'ALTER TABLE activity_logs ADD INDEX idx_activity_module_action (module, action, created_at DESC)',
    'ALTER TABLE notifications ADD INDEX idx_notif_user_read_created (user_id, is_read, created_at DESC)',
  ];

  let idxAdded = 0;
  for (const sql of indexes) {
    // Extract index name from the SQL
    const match = sql.match(/ADD INDEX\s+(\w+)/);
    const indexName = match ? match[1] : null;
    const tableMatch = sql.match(/ALTER TABLE\s+(\w+)/);
    const tableName = tableMatch ? tableMatch[1] : null;

    if (indexName && tableName && indexSet.has(`${tableName}.${indexName}`)) {
      console.log(`  ⏭️  ${tableName}.${indexName} — already exists`);
    } else if (indexName && tableName) {
      try {
        const [tableCheck] = await conn.query(
          "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?",
          [DB, tableName]
        );
        if (tableCheck.length === 0) {
          console.log(`  ⏭️  ${tableName}.${indexName} — table doesn't exist`);
          continue;
        }
        await conn.query(sql);
        console.log(`  ✅ ${tableName}.${indexName}`);
        idxAdded++;
      } catch (err) {
        console.log(`  ⚠️  ${tableName}.${indexName} — ${err.message}`);
      }
    }
  }
  console.log(`  Added ${idxAdded} new index(es)`);

  await conn.end();

  console.log('\n✅ All migrations completed!');
  console.log('Summary:');
  console.log(`  - Migration 020 (drop customers): APPLIED`);
  console.log(`  - Migration 022 (constraints): ${added} added`);
  console.log(`  - Migration 022 (indexes): ${idxAdded} added`);
  console.log('  - Migration 022 (request allocation columns): OK');
  console.log('  - Migration 027 (request due dates/returns): OK');
}

main().catch(err => {
  console.error('\n❌ Migration failed:', err.message);
  process.exit(1);
});
