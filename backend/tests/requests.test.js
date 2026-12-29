const { getApp, loginAs, authRequest } = require('./helpers');
const pool = require('../config/db');
const { runRequestDueReminders } = require('../cron/requestDueReminders');

const PASSWORD = 'password123';
// Same bcrypt hash used by seed.sql — password123
const HASH = '$2a$12$cpRzUxtYqwC6s1pFJ/zXOuJQgl35veyz6ZNIna9auydN7.J3dL3Im';

let app;
let adminAuth;
let staffAAuth;
let staffBAuth;
let managerAAuth;
let managerBAuth;

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

let deptA;
let deptB;
let consumableA;
let consumableB;
let returnableA;
let returnableLowStock;
let returnableDeleted;

const testUserIds = [];

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (n) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

async function createDepartment(name) {
  const [res] = await pool.query('INSERT INTO departments (name, description) VALUES (?, ?)', [name, 'requests test']);
  return res.insertId;
}

async function createUser({ email, full_name, role_id, department_id }) {
  const [res] = await pool.query(
    'INSERT INTO users (full_name, email, password, role_id, department_id, status) VALUES (?, ?, ?, ?, ?, ?)',
    [full_name, email, HASH, role_id, department_id || null, 'active']
  );
  testUserIds.push(res.insertId);
  if (department_id) {
    await pool.query('INSERT INTO user_departments (user_id, department_id) VALUES (?, ?)', [res.insertId, department_id]);
  }
  return res.insertId;
}

async function createItem({ sku, name, type, department_id, quantity = 100, unit_cost = 0 }) {
  const [res] = await pool.query(
    `INSERT INTO items (sku, name, category, unit, quantity, minimum_stock, unit_cost, item_type, department_id, created_by)
     VALUES (?, ?, 'Test', 'pcs', ?, 0, ?, ?, ?, 1)`,
    [sku, name, quantity, unit_cost, type, department_id]
  );
  return res.insertId;
}

async function itemQuantity(itemId) {
  const [rows] = await pool.query('SELECT quantity FROM items WHERE id = ?', [itemId]);
  return Number(rows[0].quantity);
}

async function makeRequest(auth, body) {
  return authRequest('post', '/api/requests', auth).send(body);
}

async function allocate(auth, requestId, body = {}) {
  return authRequest('put', `/api/requests/${requestId}/review`, auth).send({ status: 'allocated', ...body });
}

async function getRequestRow(requestId) {
  const [rows] = await pool.query('SELECT * FROM requests WHERE id = ?', [requestId]);
  return rows[0];
}

async function countNotifications(userId, title, requestId) {
  const [rows] = await pool.query(
    `SELECT COUNT(*) as count FROM notifications
     WHERE user_id = ? AND title = ? AND reference_id = ? AND module = 'requests'`,
    [userId, title, requestId]
  );
  return Number(rows[0].count);
}

beforeAll(async () => {
  app = getApp();
  adminAuth = await loginAs('admin@mizero.com', PASSWORD);

  deptA = await createDepartment(`ReqTest A ${suffix}`);
  deptB = await createDepartment(`ReqTest B ${suffix}`);

  await createUser({
    email: `reqstaffa_${suffix}@test.local`,
    full_name: 'Request Staff A',
    role_id: 4,
    department_id: deptA
  });
  await createUser({
    email: `reqstaffb_${suffix}@test.local`,
    full_name: 'Request Staff B',
    role_id: 4,
    department_id: deptB
  });
  await createUser({
    email: `reqmgra_${suffix}@test.local`,
    full_name: 'Request Manager A',
    role_id: 3,
    department_id: deptA
  });
  await createUser({
    email: `reqmgrb_${suffix}@test.local`,
    full_name: 'Request Manager B',
    role_id: 3,
    department_id: deptB
  });

  staffAAuth = await loginAs(`reqstaffa_${suffix}@test.local`, PASSWORD);
  staffBAuth = await loginAs(`reqstaffb_${suffix}@test.local`, PASSWORD);
  managerAAuth = await loginAs(`reqmgra_${suffix}@test.local`, PASSWORD);
  managerBAuth = await loginAs(`reqmgrb_${suffix}@test.local`, PASSWORD);

  consumableA = await createItem({
    sku: `REQ-T-CON-${suffix}`,
    name: 'Test Consumable A',
    type: 'consumable',
    department_id: deptA,
    quantity: 100,
    unit_cost: 1200
  });
  consumableB = await createItem({
    sku: `REQ-T-CONB-${suffix}`,
    name: 'Test Consumable B',
    type: 'consumable',
    department_id: deptB,
    quantity: 50,
    unit_cost: 300
  });
  returnableA = await createItem({
    sku: `REQ-T-RET-${suffix}`,
    name: 'Test Laptop A',
    type: 'non-consumable',
    department_id: deptA,
    quantity: 100,
    unit_cost: 850000
  });
  returnableLowStock = await createItem({
    sku: `REQ-T-LOW-${suffix}`,
    name: 'Test Projector A',
    type: 'non-consumable',
    department_id: deptA,
    quantity: 3,
    unit_cost: 300000
  });
  returnableDeleted = await createItem({
    sku: `REQ-T-DEL-${suffix}`,
    name: 'Test Deleted Item',
    type: 'non-consumable',
    department_id: deptA,
    quantity: 5
  });
  await pool.query('UPDATE items SET deleted_at = NOW() WHERE id = ?', [returnableDeleted]);
});

afterAll(async () => {
  try {
    const [reqRows] = await pool.query('SELECT id FROM requests WHERE requester_id IN (?)', [testUserIds]);
    const ids = reqRows.map(r => r.id);
    if (ids.length) {
      await pool.query('DELETE FROM request_returns WHERE request_id IN (?)', [ids]);
      await pool.query('DELETE FROM request_allocations WHERE request_id IN (?)', [ids]);
      await pool.query('DELETE FROM requests WHERE id IN (?)', [ids]);
    }
    const itemIds = [consumableA, consumableB, returnableA, returnableLowStock, returnableDeleted];
    await pool.query('DELETE FROM stock_out WHERE item_id IN (?)', [itemIds]);
    await pool.query('DELETE FROM notifications WHERE user_id IN (?)', [testUserIds]);
    await pool.query('DELETE FROM activity_logs WHERE user_id IN (?)', [testUserIds]);
    await pool.query('DELETE FROM user_departments WHERE user_id IN (?)', [testUserIds]);
    await pool.query('DELETE FROM users WHERE id IN (?)', [testUserIds]);
    await pool.query('DELETE FROM items WHERE id IN (?)', [itemIds]);
    await pool.query('DELETE FROM departments WHERE id IN (?)', [deptA, deptB]);
  } catch (err) {
    console.error('requests test cleanup failed:', err.message);
  }
});

// ============================================================================
// 1. CREATION & VALIDATION
// ============================================================================

describe('📝 Request creation and validation', () => {
  test('creates a consumable request without a due date', async () => {
    const res = await makeRequest(staffAAuth, {
      item_id: consumableA,
      quantity: 2,
      justification: 'Test consumable'
    });

    expect(res.status).toBe(201);
    const row = await getRequestRow(res.body.id);
    expect(row.status).toBe('pending');
    expect(row.quantity).toBe(2);
    expect(row.due_date).toBeNull();
  });

  test('requires a due date for returnable items', async () => {
    const res = await makeRequest(staffAAuth, { item_id: returnableA, quantity: 1, due_date: addDays(7) });
    expect(res.status).toBe(201);

    const missing = await makeRequest(staffAAuth, { item_id: returnableA, quantity: 1 });
    expect(missing.status).toBe(400);
    expect(missing.body.message).toMatch(/due date/i);
  });

  test('rejects a past due date', async () => {
    const res = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 1,
      due_date: '2020-01-01'
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/future/i);
  });

  test('rejects invalid and excessive quantities', async () => {
    const zero = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 0 });
    expect(zero.status).toBe(400);

    const excessive = await makeRequest(staffAAuth, { item_id: returnableLowStock, quantity: 999 });
    expect(excessive.status).toBe(400);
    expect(excessive.body.message).toMatch(/exceeds available stock/i);
  });

  test('rejects requests for soft-deleted items', async () => {
    const res = await makeRequest(staffAAuth, {
      item_id: returnableDeleted,
      quantity: 1,
      due_date: addDays(5)
    });
    expect(res.status).toBe(404);
  });

  test('rejects requests outside the requester department', async () => {
    const res = await makeRequest(staffBAuth, {
      item_id: consumableA,
      quantity: 1
    });
    expect(res.status).toBe(403);
  });

  test('validates pagination parameters', async () => {
    const badLimit = await authRequest('get', '/api/requests?limit=500', staffAAuth);
    expect(badLimit.status).toBe(400);

    const badPage = await authRequest('get', '/api/requests?page=0', staffAAuth);
    expect(badPage.status).toBe(400);

    const badSort = await authRequest('get', '/api/requests?sortBy=requester_id', staffAAuth);
    expect(badSort.status).toBe(400);

    const ok = await authRequest('get', '/api/requests?limit=5&page=1', staffAAuth);
    expect(ok.status).toBe(200);
    expect(ok.body.pagination.limit).toBe(5);
  });
});

// ============================================================================
// 2. APPROVAL / REJECTION
// ============================================================================

describe('✅ Approval and rejection', () => {
  let pending;
  let toReject;

  beforeAll(async () => {
    const a = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 });
    pending = a.body.id;
    const b = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 });
    toReject = b.body.id;
  });

  test('approves a pending request and notifies the requester', async () => {
    const res = await authRequest('put', `/api/requests/${pending}/review`, managerAAuth)
      .send({ status: 'approved' });

    expect(res.status).toBe(200);
    const row = await getRequestRow(pending);
    expect(row.status).toBe('approved');
    expect(row.reviewed_by).toBeTruthy();
    expect(await countNotifications(staffAAuth.user.id, 'Request Approved', pending)).toBeGreaterThan(0);
  });

  test('rejects a pending request', async () => {
    const res = await authRequest('put', `/api/requests/${toReject}/review`, managerAAuth)
      .send({ status: 'rejected' });

    expect(res.status).toBe(200);
    const row = await getRequestRow(toReject);
    expect(row.status).toBe('rejected');
    expect(await countNotifications(staffAAuth.user.id, 'Request Rejected', toReject)).toBeGreaterThan(0);
  });

  test('enforces the state machine (rejected is terminal)', async () => {
    const res = await authRequest('put', `/api/requests/${toReject}/review`, managerAAuth)
      .send({ status: 'approved' });

    expect(res.status).toBe(400);
    expect(res.body.current_status).toBe('rejected');
  });

  test('staff cannot review requests', async () => {
    const res = await authRequest('put', `/api/requests/${pending}/review`, staffAAuth)
      .send({ status: 'allocated', allocated_quantity: 1 });

    expect(res.status).toBe(403);
  });

  test('managers outside the department cannot review', async () => {
    const res = await authRequest('put', `/api/requests/${pending}/review`, managerBAuth)
      .send({ status: 'approved' });

    expect(res.status).toBe(403);
  });
});

// ============================================================================
// 3. ALLOCATION
// ============================================================================

describe('📦 Allocation', () => {
  test('fully allocates stock with cost and department attribution', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 3,
      due_date: addDays(10)
    });
    const requestId = created.body.id;
    const stockBefore = await itemQuantity(returnableA);

    const res = await allocate(managerAAuth, requestId);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('allocated');
    expect(res.body.unit_cost_at_time).toBe(850000);
    expect(await itemQuantity(returnableA)).toBe(stockBefore - 3);

    const row = await getRequestRow(requestId);
    expect(row.status).toBe('allocated');
    expect(row.allocated_quantity).toBe(3);
    expect(row.due_date).toBeTruthy();
    expect(row.allocated_at).toBeTruthy();

    const [allocations] = await pool.query('SELECT * FROM request_allocations WHERE request_id = ?', [requestId]);
    expect(allocations).toHaveLength(1);
    expect(allocations[0].quantity).toBe(3);
    expect(Number(allocations[0].unit_cost_at_time)).toBe(850000);

    const [stockOut] = await pool.query('SELECT * FROM stock_out WHERE id = ?', [allocations[0].stock_out_id]);
    expect(stockOut).toHaveLength(1);
    expect(Number(stockOut[0].unit_cost_at_time)).toBe(850000);
    expect(stockOut[0].department).toMatch(/ReqTest A/);
    expect(Number(stockOut[0].quantity)).toBe(3);

    // Financial reporting sees the COGS of this allocation
    const [cogs] = await pool.query(
      'SELECT COALESCE(SUM(quantity * unit_cost_at_time), 0) as total FROM stock_out WHERE id = ?',
      [allocations[0].stock_out_id]
    );
    expect(Number(cogs[0].total)).toBe(3 * 850000);

    expect(await countNotifications(staffAAuth.user.id, 'Request Allocated', requestId)).toBe(1);
  });

  test('supports partial allocation then completes the remainder', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 10,
      due_date: addDays(14)
    });
    const requestId = created.body.id;
    const stockBefore = await itemQuantity(returnableA);

    const first = await allocate(managerAAuth, requestId, { allocated_quantity: 4 });
    expect(first.status).toBe(200);
    expect(first.body.status).toBe('partially_allocated');
    expect(first.body.remaining_quantity).toBe(6);

    let row = await getRequestRow(requestId);
    expect(row.status).toBe('partially_allocated');
    expect(row.allocated_quantity).toBe(4);

    const over = await allocate(managerAAuth, requestId, { allocated_quantity: 7 });
    expect(over.status).toBe(400);
    expect(over.body.remaining).toBe(6);

    const second = await allocate(managerAAuth, requestId, { allocated_quantity: 6 });
    expect(second.status).toBe(200);
    expect(second.body.status).toBe('allocated');

    row = await getRequestRow(requestId);
    expect(row.allocated_quantity).toBe(10);
    expect(row.status).toBe('allocated');
    expect(await itemQuantity(returnableA)).toBe(stockBefore - 10);

    const [allocations] = await pool.query(
      'SELECT * FROM request_allocations WHERE request_id = ? ORDER BY id',
      [requestId]
    );
    expect(allocations.map(a => a.quantity)).toEqual([4, 6]);
  });

  test('rejects allocation when stock is insufficient without side effects', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableLowStock,
      quantity: 3,
      due_date: addDays(5)
    });
    const requestId = created.body.id;

    // Simulate stock disappearing after the request was created
    await pool.query('UPDATE items SET quantity = 1 WHERE id = ?', [returnableLowStock]);
    const before = await itemQuantity(returnableLowStock);

    const res = await allocate(managerAAuth, requestId);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/insufficient/i);

    expect(await itemQuantity(returnableLowStock)).toBe(before);
    const row = await getRequestRow(requestId);
    expect(row.status).toBe('pending');
    expect(row.allocated_quantity).toBe(0);
    const [allocations] = await pool.query('SELECT * FROM request_allocations WHERE request_id = ?', [requestId]);
    expect(allocations).toHaveLength(0);
  });

  test('prevents duplicate allocation after the request is fulfilled', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 2,
      due_date: addDays(5)
    });
    const requestId = created.body.id;

    expect((await allocate(managerAAuth, requestId)).status).toBe(200);
    const stockAfter = await itemQuantity(returnableA);

    const duplicate = await allocate(managerAAuth, requestId);
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.message).toMatch(/already been fully allocated/i);
    expect(await itemQuantity(returnableA)).toBe(stockAfter);

    const [allocations] = await pool.query('SELECT * FROM request_allocations WHERE request_id = ?', [requestId]);
    expect(allocations).toHaveLength(1);
  });

  test('concurrent allocation attempts issue stock only once', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 5,
      due_date: addDays(9)
    });
    const requestId = created.body.id;
    const stockBefore = await itemQuantity(returnableA);

    // Two managers race on the same request. Both request the full quantity.
    const [first, second] = await Promise.all([
      allocate(managerAAuth, requestId),
      allocate(adminAuth, requestId)
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 400]);

    const row = await getRequestRow(requestId);
    expect(row.allocated_quantity).toBe(5);
    expect(row.status).toBe('allocated');
    expect(await itemQuantity(returnableA)).toBe(stockBefore - 5);

    const [allocations] = await pool.query('SELECT * FROM request_allocations WHERE request_id = ?', [requestId]);
    expect(allocations).toHaveLength(1);
    expect(Number(allocations[0].quantity)).toBe(5);
  });

  test('requires a valid due date before allocating legacy returnable requests', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 1,
      due_date: addDays(3)
    });
    const requestId = created.body.id;

    // Simulate a pre-migration row with no due date
    await pool.query('UPDATE requests SET due_date = NULL WHERE id = ?', [requestId]);

    const noDate = await allocate(managerAAuth, requestId);
    expect(noDate.status).toBe(400);
    expect(noDate.body.message).toMatch(/due date/i);

    const withDate = await allocate(managerAAuth, requestId, { due_date: addDays(2) });
    expect(withDate.status).toBe(200);
    expect((await getRequestRow(requestId)).due_date).toBeTruthy();
  });
});

// ============================================================================
// 4. DEPARTMENT AUTHORIZATION & RECEIPT SECURITY
// ============================================================================

describe('🔐 Department authorization and receipt security', () => {
  let deptARequest;

  beforeAll(async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 1,
      due_date: addDays(4)
    });
    deptARequest = created.body.id;
  });

  test('manager lists only show their own departments', async () => {
    const managerAList = await authRequest('get', '/api/requests?limit=100', managerAAuth);
    expect(managerAList.status).toBe(200);
    expect(managerAList.body.records.some(r => r.id === deptARequest)).toBe(true);
    // every row belongs to department A
    for (const record of managerAList.body.records) {
      expect(record.item_department_id).toBe(deptA);
    }

    const managerBList = await authRequest('get', '/api/requests?limit=100', managerBAuth);
    expect(managerBList.status).toBe(200);
    expect(managerBList.body.records.some(r => r.id === deptARequest)).toBe(false);
  });

  test('staff see only their own requests', async () => {
    const res = await authRequest('get', '/api/requests?limit=100', staffBAuth);
    expect(res.status).toBe(200);
    expect(res.body.records.some(r => r.id === deptARequest)).toBe(false);
  });

  test('receipt endpoint blocks IDOR attempts', async () => {
    const own = await authRequest('get', `/api/requests/${deptARequest}/receipt`, staffAAuth);
    expect(own.status).toBe(200);

    const otherStaff = await authRequest('get', `/api/requests/${deptARequest}/receipt`, staffBAuth);
    expect(otherStaff.status).toBe(403);

    const otherManager = await authRequest('get', `/api/requests/${deptARequest}/receipt`, managerBAuth);
    expect(otherManager.status).toBe(403);

    const admin = await authRequest('get', `/api/requests/${deptARequest}/receipt`, adminAuth);
    expect(admin.status).toBe(200);
  });

  test('history endpoint is scoped too', async () => {
    const own = await authRequest('get', `/api/requests/${deptARequest}/history`, managerAAuth);
    expect(own.status).toBe(200);
    expect(Array.isArray(own.body.allocations)).toBe(true);
    expect(Array.isArray(own.body.returns)).toBe(true);

    const other = await authRequest('get', `/api/requests/${deptARequest}/history`, managerBAuth);
    expect(other.status).toBe(403);
  });

  test('managers outside the department cannot allocate', async () => {
    const res = await allocate(managerBAuth, deptARequest);
    expect(res.status).toBe(403);
    expect((await getRequestRow(deptARequest)).status).toBe('pending');
  });
});

// ============================================================================
// 5. CANCELLATION
// ============================================================================

describe('🚫 Cancellation', () => {
  test('requester can cancel a pending request', async () => {
    const created = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 });
    const requestId = created.body.id;

    const res = await authRequest('put', `/api/requests/${requestId}/cancel`, staffAAuth);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');

    const row = await getRequestRow(requestId);
    expect(row.status).toBe('cancelled');
  });

  test('manager cancellation is distinct from rejection and notifies the requester', async () => {
    const created = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 });
    const requestId = created.body.id;

    const res = await authRequest('put', `/api/requests/${requestId}/cancel`, managerAAuth);
    expect(res.status).toBe(200);

    const row = await getRequestRow(requestId);
    expect(row.status).toBe('cancelled');
    expect(await countNotifications(staffAAuth.user.id, 'Request Cancelled', requestId)).toBe(1);
    expect(await countNotifications(staffAAuth.user.id, 'Request Rejected', requestId)).toBe(0);
  });

  test('allocated requests cannot be cancelled', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 1,
      due_date: addDays(6)
    });
    const requestId = created.body.id;
    expect((await allocate(managerAAuth, requestId)).status).toBe(200);

    const res = await authRequest('put', `/api/requests/${requestId}/cancel`, staffAAuth);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/return/i);
  });

  test('other staff cannot cancel someone else\'s request', async () => {
    const requestB = await makeRequest(staffBAuth, { item_id: consumableB, quantity: 1 });
    expect(requestB.status).toBe(201);

    const res = await authRequest('put', `/api/requests/${requestB.body.id}/cancel`, staffAAuth);
    expect(res.status).toBe(403);
    expect((await getRequestRow(requestB.body.id)).status).toBe('pending');
  });
});

// ============================================================================
// 6. RETURNS
// ============================================================================

describe('↩️ Return management', () => {
  test('good returns restore inventory exactly once', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 3,
      due_date: addDays(8)
    });
    const requestId = created.body.id;
    const stockBeforeAllocation = await itemQuantity(returnableA);

    expect((await allocate(managerAAuth, requestId)).status).toBe(200);
    expect(await itemQuantity(returnableA)).toBe(stockBeforeAllocation - 3);

    const res = await authRequest('post', `/api/requests/${requestId}/returns`, managerAAuth)
      .send({ returned_quantity: 1, condition: 'good', notes: 'First unit back' });

    expect(res.status).toBe(201);
    expect(res.body.outstanding_quantity).toBe(2);
    expect(res.body.fully_returned).toBe(false);
    expect(await itemQuantity(returnableA)).toBe(stockBeforeAllocation - 2);

    // +1 only (never twice)
    await authRequest('post', `/api/requests/${requestId}/returns`, managerAAuth)
      .send({ returned_quantity: 1, condition: 'good' });
    expect(await itemQuantity(returnableA)).toBe(stockBeforeAllocation - 1);

    // damaged unit does NOT restore stock
    const damaged = await authRequest('post', `/api/requests/${requestId}/returns`, managerAAuth)
      .send({ returned_quantity: 1, condition: 'damaged' });
    expect(damaged.status).toBe(201);
    expect(await itemQuantity(returnableA)).toBe(stockBeforeAllocation - 1);
    expect(damaged.body.fully_returned).toBe(true);

    const row = await getRequestRow(requestId);
    expect(row.returned_at).toBeTruthy();

    const [returns] = await pool.query('SELECT * FROM request_returns WHERE request_id = ? ORDER BY id', [requestId]);
    expect(returns.map(r => r.item_condition)).toEqual(['good', 'good', 'damaged']);
    expect(await countNotifications(staffAAuth.user.id, 'Return Recorded', requestId)).toBe(3);
  });

  test('prevents returning more than the outstanding quantity', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 2,
      due_date: addDays(8)
    });
    const requestId = created.body.id;
    expect((await allocate(managerAAuth, requestId)).status).toBe(200);

    const res = await authRequest('post', `/api/requests/${requestId}/returns`, managerAAuth)
      .send({ returned_quantity: 3, condition: 'good' });

    expect(res.status).toBe(400);
    expect(res.body.outstanding).toBe(2);
    const [returns] = await pool.query('SELECT * FROM request_returns WHERE request_id = ?', [requestId]);
    expect(returns).toHaveLength(0);
  });

  test('consumables cannot enter the return workflow', async () => {
    const created = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 });
    const requestId = created.body.id;
    expect((await allocate(managerAAuth, requestId)).status).toBe(200);

    const res = await authRequest('post', `/api/requests/${requestId}/returns`, managerAAuth)
      .send({ returned_quantity: 1, condition: 'good' });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/consumable/i);
  });

  test('staff cannot record returns', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 1,
      due_date: addDays(8)
    });
    const requestId = created.body.id;
    expect((await allocate(managerAAuth, requestId)).status).toBe(200);

    const res = await authRequest('post', `/api/requests/${requestId}/returns`, staffAAuth)
      .send({ returned_quantity: 1, condition: 'good' });

    expect(res.status).toBe(403);
  });

  test('reference and outstanding fields appear on the list endpoint', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 4,
      due_date: addDays(8)
    });
    const requestId = created.body.id;
    expect((await allocate(managerAAuth, requestId, { allocated_quantity: 2 })).status).toBe(200);
    expect((await authRequest('post', `/api/requests/${requestId}/returns`, managerAAuth)
      .send({ returned_quantity: 1, condition: 'good' })).status).toBe(201);

    const list = await authRequest('get', `/api/requests?search=Test%20Laptop%20A&limit=100`, managerAAuth);
    const record = list.body.records.find(r => r.id === requestId);
    expect(record).toBeTruthy();
    expect(record.allocated_quantity).toBe(2);
    expect(record.returned_quantity).toBe(1);
    expect(record.outstanding_quantity).toBe(1);
    expect(record.return_status).toBe('outstanding');
    expect(record.due_date).toBeTruthy();
    expect(record.item_type).toBe('non-consumable');
  });
});

// ============================================================================
// 7. DUE-DATE REMINDERS
// ============================================================================

describe('🔔 Due-date notifications', () => {
  test('sends an upcoming reminder once and not again', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 2,
      due_date: addDays(2)
    });
    const requestId = created.body.id;
    expect((await allocate(managerAAuth, requestId)).status).toBe(200);

    const first = await runRequestDueReminders();
    expect(first.sent).toBeGreaterThan(0);
    const countAfterFirst = await countNotifications(staffAAuth.user.id, 'Return Due Soon', requestId);
    expect(countAfterFirst).toBe(1);

    await runRequestDueReminders();
    expect(await countNotifications(staffAAuth.user.id, 'Return Due Soon', requestId)).toBe(1);
  });

  test('sends a due-today reminder once per day', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 1,
      due_date: addDays(5)
    });
    const requestId = created.body.id;
    expect((await allocate(managerAAuth, requestId, { due_date: addDays(0) })).status).toBe(200);

    await runRequestDueReminders();
    expect(await countNotifications(staffAAuth.user.id, 'Return Due Today', requestId)).toBe(1);

    await runRequestDueReminders();
    expect(await countNotifications(staffAAuth.user.id, 'Return Due Today', requestId)).toBe(1);
  });

  test('sends overdue reminders and stops once everything is returned', async () => {
    const created = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 1,
      due_date: addDays(6)
    });
    const requestId = created.body.id;
    expect((await allocate(managerAAuth, requestId)).status).toBe(200);
    await pool.query('UPDATE requests SET due_date = DATE_SUB(CURDATE(), INTERVAL 2 DAY) WHERE id = ?', [requestId]);

    await runRequestDueReminders();
    expect(await countNotifications(staffAAuth.user.id, 'Overdue Return', requestId)).toBe(1);
    await runRequestDueReminders();
    expect(await countNotifications(staffAAuth.user.id, 'Overdue Return', requestId)).toBe(1);

    const returned = await authRequest('post', `/api/requests/${requestId}/returns`, managerAAuth)
      .send({ returned_quantity: 1, condition: 'good' });
    expect(returned.status).toBe(201);
    expect(returned.body.fully_returned).toBe(true);

    const before = await countNotifications(staffAAuth.user.id, 'Overdue Return', requestId);
    await runRequestDueReminders();
    expect(await countNotifications(staffAAuth.user.id, 'Overdue Return', requestId)).toBe(before);
  });
});

// ============================================================================
// 8. DASHBOARD INTEGRATION
// ============================================================================

describe('📊 Dashboard due-date visibility', () => {
  test('staff dashboard exposes outstanding returns without financial data', async () => {
    const res = await authRequest('get', '/api/dashboard', staffAAuth);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('my_returns');
    expect(Array.isArray(res.body.my_returns)).toBe(true);
    expect(res.body).toHaveProperty('my_outstanding_returns_count');
    expect(res.body).toHaveProperty('my_overdue_returns_count');
    expect(res.body.total_inventory_value).toBe(0);
  });

  test('manager dashboard exposes allocation and return workload', async () => {
    const res = await authRequest('get', '/api/dashboard', adminAuth);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('requests_awaiting_allocation');
    expect(res.body).toHaveProperty('requests_awaiting_return');
    expect(res.body).toHaveProperty('returns_overdue');
    expect(Array.isArray(res.body.returns_due)).toBe(true);
  });

  test('requests report distinguishes cancellations and partial allocations', async () => {
    const res = await authRequest('get', '/api/reports/requests', adminAuth);
    expect(res.status).toBe(200);
    expect(res.body.summary).toHaveProperty('cancelled');
    expect(res.body.summary).toHaveProperty('partially_allocated');
    // The cancellation tests above created at least one cancelled request.
    expect(Number(res.body.summary.cancelled)).toBeGreaterThanOrEqual(1);
  });
});

// ============================================================================
// 9. STAFF "MY REQUESTS" COUNTERS
// ============================================================================

describe('📊 Staff "My Requests" counters', () => {
  // Expected values straight from the table — the API must agree with these.
  const dbStatusCounts = async (userId) => {
    const [rows] = await pool.query(
      `SELECT
         COUNT(*) as total,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
         SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
         SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
         SUM(CASE WHEN status = 'allocated' THEN 1 ELSE 0 END) as allocated,
         SUM(CASE WHEN status = 'partially_allocated' THEN 1 ELSE 0 END) as partially_allocated,
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled
       FROM requests WHERE requester_id = ?`,
      [userId]
    );
    const row = rows[0] || {};
    return {
      total: Number(row.total) || 0,
      pending: Number(row.pending) || 0,
      approved: Number(row.approved) || 0,
      rejected: Number(row.rejected) || 0,
      allocated: Number(row.allocated) || 0,
      partially_allocated: Number(row.partially_allocated) || 0,
      cancelled: Number(row.cancelled) || 0,
    };
  };

  test('dashboard counters mirror the requester\'s own statuses', async () => {
    // Make sure every status this test reports on exists for staff A.
    expect((await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 })).status).toBe(201);

    const toReject = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 });
    expect((await authRequest('put', `/api/requests/${toReject.body.id}/review`, managerAAuth)
      .send({ status: 'rejected' })).status).toBe(200);

    const toApprove = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 });
    expect((await authRequest('put', `/api/requests/${toApprove.body.id}/review`, managerAAuth)
      .send({ status: 'approved' })).status).toBe(200);

    const partial = await makeRequest(staffAAuth, {
      item_id: returnableA,
      quantity: 4,
      due_date: addDays(7)
    });
    expect((await allocate(managerAAuth, partial.body.id, { allocated_quantity: 1 })).status).toBe(200);

    const expected = await dbStatusCounts(staffAAuth.user.id);
    expect(expected.pending).toBeGreaterThan(0);
    expect(expected.rejected).toBeGreaterThan(0);
    expect(expected.approved).toBeGreaterThan(0);
    expect(expected.partially_allocated).toBeGreaterThan(0);

    const res = await authRequest('get', '/api/dashboard', staffAAuth);
    expect(res.status).toBe(200);
    expect(res.body.my_requests_count).toBe(expected.total);
    expect(res.body.my_pending_requests).toBe(expected.pending);
    expect(res.body.my_approved_requests).toBe(expected.approved);
    expect(res.body.my_rejected_requests).toBe(expected.rejected);
    expect(res.body.my_allocated_requests).toBe(expected.allocated);
    expect(res.body.my_partially_allocated_requests).toBe(expected.partially_allocated);
    expect(res.body.my_cancelled_requests).toBe(expected.cancelled);
  });

  test('counters update as soon as a request changes status', async () => {
    const created = await makeRequest(staffAAuth, { item_id: consumableA, quantity: 1 });
    expect(created.status).toBe(201);

    const before = await authRequest('get', '/api/dashboard', staffAAuth);
    expect((await authRequest('put', `/api/requests/${created.body.id}/review`, managerAAuth)
      .send({ status: 'approved' })).status).toBe(200);
    const after = await authRequest('get', '/api/dashboard', staffAAuth);

    expect(after.body.my_approved_requests).toBe(before.body.my_approved_requests + 1);
    expect(after.body.my_pending_requests).toBe(before.body.my_pending_requests - 1);
    expect(after.body.my_requests_count).toBe(before.body.my_requests_count);

    expect((await authRequest('put', `/api/requests/${created.body.id}/cancel`, staffAAuth)).status).toBe(200);
    const afterCancel = await authRequest('get', '/api/dashboard', staffAAuth);
    expect(afterCancel.body.my_cancelled_requests).toBe(after.body.my_cancelled_requests + 1);
    expect(afterCancel.body.my_approved_requests).toBe(after.body.my_approved_requests - 1);
  });

  test('one staff member never sees another member\'s counters', async () => {
    const aBefore = await authRequest('get', '/api/dashboard', staffAAuth);
    expect(aBefore.status).toBe(200);

    // Create requests for staff B only.
    expect((await makeRequest(staffBAuth, { item_id: consumableB, quantity: 1 })).status).toBe(201);
    expect((await makeRequest(staffBAuth, { item_id: consumableB, quantity: 1 })).status).toBe(201);

    const [aAfter, bRes] = await Promise.all([
      authRequest('get', '/api/dashboard', staffAAuth),
      authRequest('get', '/api/dashboard', staffBAuth)
    ]);

    // Staff A's counters are untouched by staff B's new requests.
    expect(aAfter.body.my_requests_count).toBe(aBefore.body.my_requests_count);
    expect(aAfter.body.my_pending_requests).toBe(aBefore.body.my_pending_requests);

    // Each member's counters match their own rows in the database.
    const bExpected = await dbStatusCounts(staffBAuth.user.id);
    expect(bExpected.pending).toBeGreaterThan(0);
    expect(bRes.body.my_requests_count).toBe(bExpected.total);
    expect(bRes.body.my_pending_requests).toBe(bExpected.pending);

    const aExpected = await dbStatusCounts(staffAAuth.user.id);
    expect(aExpected.total).toBeGreaterThan(bExpected.total);
    expect(aAfter.body.my_requests_count).toBe(aExpected.total);
  });
});
