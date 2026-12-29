const pool = require('../config/db');
const logActivity = require('../utils/activityLogger');
const {
  createNotification, notifyManagement, notifyUser, notifyManagementTemplate,
} = require('../utils/notificationHelper');
const { parseNumber } = require('../utils/financial');

// ============================================================================
// HELPERS
// ============================================================================

const RETURN_STATUSES = ['not_allocated', 'outstanding', 'due_today', 'overdue', 'returned', 'not_applicable'];

/** Clamp pagination input so malformed values never reach MySQL. */
function parsePagination(page, limit) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  return { page: p, limit: l, offset: (p - 1) * l };
}

/** All departments a user is attached to (join table + primary department). */
function getUserDepartmentIds(user) {
  const ids = new Set();
  if (user?.department_id) ids.add(Number(user.department_id));
  for (const id of user?.department_ids || []) ids.add(Number(id));
  return [...ids];
}

function isPrivileged(user) {
  return ['super_admin', 'admin'].includes(user?.role_name);
}

/**
 * Department scope check for a single record.
 * - admins see everything
 * - stock managers only their assigned departments
 * - staff only their own records (checked separately by the caller)
 */
function isWithinDepartmentScope(user, departmentId) {
  if (isPrivileged(user)) return true;
  if (user?.role_name === 'stock_manager') {
    if (!departmentId) return false;
    return getUserDepartmentIds(user).includes(Number(departmentId));
  }
  return false;
}

function canViewRequest(user, request) {
  if (isPrivileged(user)) return true;
  if (user?.role_name === 'staff') return Number(request.requester_id) === Number(user.id);
  return isWithinDepartmentScope(user, request.item_department_id);
}

function canManageRequest(user, request) {
  if (isPrivileged(user)) return true;
  return isWithinDepartmentScope(user, request.item_department_id);
}

/** YYYY-MM-DD string for a Date / date-like value. */
function toDateString(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function addDays(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isFutureOrToday(dateStr) {
  const d = toDateString(dateStr);
  return d !== null && d >= addDays(0);
}

function isFuture(dateStr) {
  const d = toDateString(dateStr);
  return d !== null && d > addDays(0);
}

const VALID_TRANSITIONS = {
  pending: ['approved', 'rejected', 'allocated'],
  approved: ['allocated'],
  partially_allocated: ['allocated'],
  rejected: [],
  allocated: [],
  cancelled: []
};

const EDITABLE_STATUSES = ['pending', 'approved', 'partially_allocated'];

/**
 * Computed return state derived from the database (never from the client).
 * Kept in SQL so list rows and dashboards agree.
 */
const RETURN_STATUS_SQL = `
  CASE
    WHEN i.item_type <> 'non-consumable' THEN 'not_applicable'
    WHEN r.allocated_quantity = 0 THEN 'not_allocated'
    WHEN r.allocated_quantity - COALESCE(rr.returned_quantity, 0) <= 0 THEN 'returned'
    WHEN r.due_date IS NULL THEN 'outstanding'
    WHEN r.due_date < CURDATE() THEN 'overdue'
    WHEN r.due_date = CURDATE() THEN 'due_today'
    ELSE 'outstanding'
  END
`;

// ============================================================================
// LIST
// ============================================================================

const getRequests = async (req, res) => {
  try {
    const {
      search, from, to,
      status, item_id, requester_id, department_id,
      return_status,
      sortBy = 'created_at', sortOrder = 'desc'
    } = req.query;
    const { page, limit, offset } = parsePagination(req.query.page, req.query.limit);

    if (return_status && !RETURN_STATUSES.includes(return_status)) {
      return res.status(400).json({
        message: `Invalid return_status. Allowed: ${RETURN_STATUSES.join(', ')}`
      });
    }

    let query = `
      SELECT r.*, i.name as item_name, i.sku as item_sku, i.department_id as item_department_id,
             i.item_type as item_type, d.name as department_name,
             req.full_name as requester_name, rev.full_name as reviewer_name,
             CAST(COALESCE(rr.returned_quantity, 0) AS SIGNED) as returned_quantity,
             CAST(r.allocated_quantity - COALESCE(rr.returned_quantity, 0) AS SIGNED) as outstanding_quantity,
             ${RETURN_STATUS_SQL} as return_status
      FROM requests r
      JOIN items i ON r.item_id = i.id
      LEFT JOIN departments d ON i.department_id = d.id
      JOIN users req ON r.requester_id = req.id
      LEFT JOIN users rev ON r.reviewed_by = rev.id
      LEFT JOIN (
        SELECT request_id, SUM(returned_quantity) as returned_quantity
        FROM request_returns
        GROUP BY request_id
      ) rr ON rr.request_id = r.id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      query += ' AND (i.name LIKE ? OR i.sku LIKE ? OR req.full_name LIKE ? OR r.justification LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (from) { query += ' AND r.created_at >= ?'; params.push(from); }
    if (to) { query += ' AND r.created_at <= ?'; params.push(`${to} 23:59:59`); }
    if (status) { query += ' AND r.status = ?'; params.push(status); }
    if (item_id) { query += ' AND r.item_id = ?'; params.push(item_id); }
    if (requester_id) { query += ' AND r.requester_id = ?'; params.push(requester_id); }
    if (department_id) { query += ' AND i.department_id = ?'; params.push(department_id); }

    if (return_status) {
      query += ` AND (${RETURN_STATUS_SQL}) = ?`;
      params.push(return_status);
    }

    // Role scope: staff see only their own requests, managers only their
    // departments, admins everything. Enforced server-side.
    if (req.user.role_name === 'staff') {
      query += ' AND r.requester_id = ?';
      params.push(req.user.id);
    } else if (req.user.role_name === 'stock_manager') {
      const deptIds = getUserDepartmentIds(req.user);
      if (!deptIds.length) {
        query += ' AND 1=0';
      } else {
        query += ' AND i.department_id IN (?)';
        params.push(deptIds);
      }
    }

    const countQuery = `SELECT COUNT(*) as total FROM (${query}) as counted`;
    const [countResult] = await pool.query(countQuery, params);
    const total = countResult[0].total;

    // Whitelist sort columns
    const allowedSorts = {
      created_at: 'r.created_at',
      due_date: 'r.due_date',
      item_name: 'i.name',
      quantity: 'r.quantity',
      allocated_quantity: 'r.allocated_quantity',
      status: 'r.status',
      requester_name: 'req.full_name'
    };
    const sortCol = allowedSorts[sortBy] || 'r.created_at';
    const order = sortOrder === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY ${sortCol} ${order} LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [records] = await pool.query(query, params);
    res.json({ records, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    req.log.error({ err: error }, 'Get requests error');
    res.status(500).json({ message: 'Server error.' });
  }
};

// ============================================================================
// CREATE
// ============================================================================

const createRequest = async (req, res) => {
  let connection;
  try {
    const { item_id, quantity, justification, due_date } = req.body;
    const qty = parseInt(quantity, 10);

    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ message: 'Quantity must be a positive whole number.' });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [items] = await connection.query(
      'SELECT id, name, item_type, department_id, quantity, deleted_at FROM items WHERE id = ? FOR UPDATE',
      [item_id]
    );
    if (!items.length || items[0].deleted_at) {
      await connection.rollback();
      return res.status(404).json({ message: 'Item not found or no longer available.' });
    }
    const item = items[0];

    // Department membership: only managers/admins may request across departments.
    if (!isPrivileged(req.user)) {
      const deptIds = getUserDepartmentIds(req.user);
      if (item.department_id && !deptIds.includes(Number(item.department_id))) {
        await connection.rollback();
        return res.status(403).json({ message: 'You can only request items from your own department.' });
      }
    }

    if (qty > Number(item.quantity)) {
      await connection.rollback();
      return res.status(400).json({
        message: 'Requested quantity exceeds available stock.',
        available: Number(item.quantity)
      });
    }

    // Returnable (non-consumable) items require a valid future due date;
    // consumable items never enter the return workflow.
    let normalizedDueDate = null;
    if (item.item_type === 'non-consumable') {
      if (!due_date) {
        await connection.rollback();
        return res.status(400).json({ message: 'A due date is required for returnable items.' });
      }
      if (!isFuture(due_date)) {
        await connection.rollback();
        return res.status(400).json({ message: 'Due date must be in the future.' });
      }
      normalizedDueDate = toDateString(due_date);
    }

    const [result] = await connection.query(
      'INSERT INTO requests (requester_id, item_id, quantity, justification, due_date, status) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, item_id, qty, justification || null, normalizedDueDate, 'pending']
    );

    await connection.commit();

    await logActivity(req.user.id, 'create_request', 'requests', `Requested ${qty} of ${item.name}`);

    const dueSuffix = normalizedDueDate ? ` Due: ${normalizedDueDate}.` : '';
    await notifyManagement(
      'New Stock Request',
      `${req.user.full_name} requested ${qty} of ${item.name}.${dueSuffix}`,
      'requests',
      result.insertId,
      req.user.id,
      'info',
      '/requests'
    );

    res.status(201).json({ id: result.insertId, message: 'Request submitted successfully.' });
  } catch (error) {
    if (connection) await connection.rollback();
    req.log.error({ err: error }, 'Create request error');
    res.status(500).json({ message: 'Server error.' });
  } finally {
    if (connection) connection.release();
  }
};

// ============================================================================
// REVIEW / ALLOCATE
// ============================================================================

const reviewRequest = async (req, res) => {
  const { status, allocated_quantity, notes, due_date } = req.body;
  const requestId = parseInt(req.params.id, 10);
  if (!Number.isInteger(requestId)) {
    return res.status(400).json({ message: 'Invalid request id.' });
  }

  if (status === 'allocated') {
    return allocateRequest(req, res, { requestId, allocated_quantity, notes, due_date });
  }
  return decideRequest(req, res, { requestId, status, notes });
};

/** Approve or reject a request (no stock movement). */
const decideRequest = async (req, res, { requestId, status, notes }) => {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [requests] = await connection.query(
      `SELECT r.*, i.name as item_name, i.department_id as item_department_id
       FROM requests r JOIN items i ON r.item_id = i.id
       WHERE r.id = ? FOR UPDATE`,
      [requestId]
    );
    if (!requests.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Request not found.' });
    }
    const request = requests[0];

    if (!canManageRequest(req.user, request)) {
      await connection.rollback();
      return res.status(403).json({ message: 'You are not authorized to review this request.' });
    }

    const allowed = VALID_TRANSITIONS[request.status] || [];
    if (!allowed.includes(status)) {
      await connection.rollback();
      return res.status(400).json({
        message: `Cannot transition request from '${request.status}' to '${status}'.`,
        current_status: request.status,
        requested_status: status,
        allowed_transitions: allowed
      });
    }

    await connection.query(
      'UPDATE requests SET status = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
      [status, req.user.id, requestId]
    );

    await connection.commit();

    await notifyUser(
      request.requester_id,
      status === 'approved' ? 'request.approved' : 'request.rejected',
      { quantity: request.quantity, item: request.item_name },
      {
        module: 'requests',
        referenceId: request.id,
        type: status === 'approved' ? 'success' : 'danger',
        route: '/requests',
      }
    );

    const suffix = notes ? ` — ${notes}` : '';
    await logActivity(
      req.user.id,
      'review_request',
      'requests',
      `${status} request #${request.id} for ${request.quantity} of ${request.item_name}${suffix}`
    );

    res.json({ message: `Request ${status} successfully.` });
  } catch (error) {
    if (connection) await connection.rollback();
    req.log.error({ err: error }, 'Review request error');
    res.status(500).json({ message: 'Server error.' });
  } finally {
    if (connection) connection.release();
  }
};

/**
 * Allocate stock for a request.
 *
 * One transaction: lock request row → validate remaining quantity → lock item →
 * insert stock_out (with cost snapshot + department) → insert allocation →
 * conditionally update request status. Any failure rolls everything back, so a
 * second concurrent allocation cannot double-issue stock.
 */
const allocateRequest = async (req, res, { requestId, allocated_quantity, notes, due_date }) => {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // 🔒 Lock the request first — this is the serialisation point for
    // concurrent allocation attempts on the same request.
    const [requests] = await connection.query('SELECT * FROM requests WHERE id = ? FOR UPDATE', [requestId]);
    if (!requests.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Request not found.' });
    }
    const request = requests[0];

    const [itemRows] = await connection.query('SELECT * FROM items WHERE id = ?', [request.item_id]);
    if (!itemRows.length || itemRows[0].deleted_at) {
      await connection.rollback();
      return res.status(404).json({ message: 'Item not found or no longer available.' });
    }
    const item = itemRows[0];

    if (!canManageRequest(req.user, { ...request, item_department_id: item.department_id })) {
      await connection.rollback();
      return res.status(403).json({ message: 'You are not authorized to allocate this request.' });
    }

    const requestedQty = Number(request.quantity);
    const alreadyAllocated = Number(request.allocated_quantity);
    const remaining = requestedQty - alreadyAllocated;
    if (remaining <= 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'This request has already been fully allocated.' });
    }

    if (!EDITABLE_STATUSES.includes(request.status)) {
      await connection.rollback();
      return res.status(400).json({
        message: `Cannot allocate a request in '${request.status}' status.`,
        current_status: request.status
      });
    }

    const qty = allocated_quantity ? parseInt(allocated_quantity, 10) : remaining;
    if (!Number.isInteger(qty) || qty < 1 || qty > remaining) {
      await connection.rollback();
      return res.status(400).json({
        message: `Allocation must be between 1 and ${remaining}.`,
        remaining,
        attempting: Number.isInteger(qty) ? qty : null
      });
    }

    // Returnable items must carry a valid expected return date before stock is issued.
    let effectiveDueDate = toDateString(request.due_date);
    if (item.item_type === 'non-consumable') {
      if (due_date) {
        if (!isFutureOrToday(due_date)) {
          await connection.rollback();
          return res.status(400).json({ message: 'Due date must be today or later.' });
        }
        effectiveDueDate = toDateString(due_date);
      }
      if (!effectiveDueDate || !isFutureOrToday(effectiveDueDate)) {
        await connection.rollback();
        return res.status(400).json({
          message: 'A valid due date is required before allocating returnable items.',
          item_type: item.item_type
        });
      }
    } else {
      effectiveDueDate = null;
    }

    // 🔒 Lock the item row before checking/updating stock.
    const [lockedItems] = await connection.query('SELECT * FROM items WHERE id = ? FOR UPDATE', [item.id]);
    const lockedItem = lockedItems[0];
    if (Number(lockedItem.quantity) < qty) {
      await connection.rollback();
      return res.status(400).json({
        message: 'Insufficient stock to allocate.',
        available: Number(lockedItem.quantity),
        requested: qty
      });
    }

    const unitCostAtTime = parseNumber(lockedItem.unit_cost);
    const [requesterRows] = await connection.query(
      'SELECT full_name, department_id FROM users WHERE id = ?',
      [request.requester_id]
    );
    const requester = requesterRows[0] || { full_name: 'Requester' };

    // Department attribution: stock_out.department is a VARCHAR label, so the
    // department NAME is stored here; the financial department key is the
    // item's department_id (used by budget/COGS reports through items).
    let departmentName = null;
    if (item.department_id) {
      const [deptRows] = await connection.query('SELECT name FROM departments WHERE id = ?', [item.department_id]);
      departmentName = deptRows[0]?.name || null;
    }

    let reason = `Allocated from request #${request.id}`;
    if (notes) reason += ` — ${notes}`;

    const [stockOut] = await connection.query(
      'INSERT INTO stock_out (item_id, quantity, unit_cost_at_time, recipient, department, reason, date, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [item.id, qty, unitCostAtTime, requester.full_name, departmentName, reason, new Date(), req.user.id]
    );

    // Deduct stock in the same transaction as the stock-out and allocation rows.
    await connection.query('UPDATE items SET quantity = quantity - ? WHERE id = ?', [qty, item.id]);

    const [allocation] = await connection.query(
      'INSERT INTO request_allocations (request_id, quantity, unit_cost_at_time, stock_out_id, allocated_by, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [request.id, qty, unitCostAtTime, stockOut.insertId, req.user.id, notes || null]
    );

    const totalAllocated = alreadyAllocated + qty;
    const nextStatus = totalAllocated >= requestedQty ? 'allocated' : 'partially_allocated';

    // Conditional update guarded on the status we validated under the lock.
    const [updateResult] = await connection.query(
      `UPDATE requests
       SET status = ?, allocated_quantity = ?, due_date = COALESCE(?, due_date),
           allocated_at = COALESCE(allocated_at, NOW()), reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ? AND status IN ('pending', 'approved', 'partially_allocated')`,
      [nextStatus, totalAllocated, effectiveDueDate, req.user.id, request.id]
    );

    if (updateResult.affectedRows !== 1) {
      await connection.rollback();
      return res.status(409).json({
        message: 'This request was modified by another allocation. Please refresh and try again.'
      });
    }

    await connection.commit();

    const remainingAfter = requestedQty - totalAllocated;

    await notifyUser(
      request.requester_id,
      'request.allocated',
      {
        quantity: qty,
        item: item.name,
        partial: remainingAfter > 0
          ? { tKey: 'request.partial', tParams: { remaining: remainingAfter, requested: requestedQty } }
          : '',
        due: effectiveDueDate
          ? { tKey: 'request.expected_return', tParams: { date: effectiveDueDate } }
          : '',
      },
      { module: 'requests', referenceId: request.id, type: 'success', route: '/requests' }
    );

    await logActivity(
      req.user.id,
      'allocate_request',
      'requests',
      `Allocated ${qty} of ${item.name} for request #${request.id}` +
        `${unitCostAtTime > 0 ? ` (cost: ${(qty * unitCostAtTime).toFixed(2)})` : ''}` +
        (departmentName ? ` from ${departmentName}` : '')
    );

    res.json({
      message: nextStatus === 'allocated'
        ? 'Request fully allocated.'
        : 'Request partially allocated.',
      status: nextStatus,
      allocated_quantity: totalAllocated,
      remaining_quantity: remainingAfter,
      allocation_id: allocation.insertId,
      stock_out_id: stockOut.insertId,
      unit_cost_at_time: unitCostAtTime
    });
  } catch (error) {
    if (connection) await connection.rollback();
    req.log.error({ err: error }, 'Allocate request error');
    res.status(500).json({ message: 'Server error.' });
  } finally {
    if (connection) connection.release();
  }
};

// ============================================================================
// CANCEL
// ============================================================================

const cancelRequest = async (req, res) => {
  let connection;
  try {
    const requestId = parseInt(req.params.id, 10);
    if (!Number.isInteger(requestId)) {
      return res.status(400).json({ message: 'Invalid request id.' });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [requests] = await connection.query(
      `SELECT r.*, i.name as item_name, i.department_id as item_department_id
       FROM requests r JOIN items i ON r.item_id = i.id
       WHERE r.id = ? FOR UPDATE`,
      [requestId]
    );
    if (!requests.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Request not found.' });
    }
    const request = requests[0];

    const isOwn = Number(request.requester_id) === Number(req.user.id);
    if (!isOwn && !canManageRequest(req.user, request)) {
      await connection.rollback();
      return res.status(403).json({ message: 'You are not authorized to cancel this request.' });
    }

    if (!['pending', 'approved'].includes(request.status)) {
      await connection.rollback();
      return res.status(400).json({
        message: 'Only pending or approved requests (with nothing issued) can be cancelled. Record a return instead.',
        current_status: request.status
      });
    }

    if (Number(request.allocated_quantity) > 0) {
      await connection.rollback();
      return res.status(400).json({
        message: 'This request already has allocated stock. Record a return instead of cancelling.',
        allocated_quantity: Number(request.allocated_quantity)
      });
    }

    await connection.query(
      'UPDATE requests SET status = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
      ['cancelled', req.user.id, requestId]
    );

    await connection.commit();

    if (!isOwn) {
      await notifyUser(
        request.requester_id,
        'request.cancelled',
        { quantity: request.quantity, item: request.item_name, actor: req.user.full_name },
        { module: 'requests', referenceId: request.id, type: 'warning', route: '/requests' }
      );
    }

    await logActivity(
      req.user.id,
      'cancel_request',
      'requests',
      `Cancelled request #${request.id} for ${request.quantity} of ${request.item_name}`
    );

    res.json({ message: 'Request cancelled successfully.', status: 'cancelled' });
  } catch (error) {
    if (connection) await connection.rollback();
    req.log.error({ err: error }, 'Cancel request error');
    res.status(500).json({ message: 'Server error.' });
  } finally {
    if (connection) connection.release();
  }
};

// ============================================================================
// RETURNS
// ============================================================================

const createRequestReturn = async (req, res) => {
  let connection;
  try {
    const requestId = parseInt(req.params.id, 10);
    if (!Number.isInteger(requestId)) {
      return res.status(400).json({ message: 'Invalid request id.' });
    }

    const { returned_quantity, condition = 'good', notes, return_date } = req.body;
    const qty = parseInt(returned_quantity, 10);
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ message: 'Returned quantity must be a positive whole number.' });
    }
    if (!['good', 'damaged', 'lost'].includes(condition)) {
      return res.status(400).json({ message: 'Condition must be good, damaged or lost.' });
    }
    const returnDate = toDateString(return_date) || addDays(0);
    if (returnDate > addDays(0)) {
      return res.status(400).json({ message: 'Return date cannot be in the future.' });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // 🔒 Lock the request row: all return accounting is serialised per request.
    const [requests] = await connection.query('SELECT * FROM requests WHERE id = ? FOR UPDATE', [requestId]);
    if (!requests.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Request not found.' });
    }
    const request = requests[0];

    const [itemRows] = await connection.query('SELECT * FROM items WHERE id = ?', [request.item_id]);
    if (!itemRows.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Item not found.' });
    }
    const item = itemRows[0];

    if (!canManageRequest(req.user, { ...request, item_department_id: item.department_id })) {
      await connection.rollback();
      return res.status(403).json({ message: 'You are not authorized to record returns for this request.' });
    }

    // Business rule: consumables never enter the return workflow.
    if (item.item_type !== 'non-consumable') {
      await connection.rollback();
      return res.status(400).json({ message: 'Consumable items cannot be returned.' });
    }

    if (!['allocated', 'partially_allocated'].includes(request.status) || Number(request.allocated_quantity) < 1) {
      await connection.rollback();
      return res.status(400).json({
        message: 'Only allocated requests can be returned.',
        current_status: request.status
      });
    }

    const [allocRows] = await connection.query(
      `SELECT COALESCE(SUM(quantity), 0) as total_quantity,
              COALESCE(SUM(quantity * unit_cost_at_time), 0) as total_value,
              MAX(id) as last_allocation_id
       FROM request_allocations WHERE request_id = ?`,
      [requestId]
    );
    const allocatedTotal = Number(allocRows[0].total_quantity) || Number(request.allocated_quantity);
    const weightedUnitCost = Number(allocRows[0].total_quantity) > 0
      ? Number((Number(allocRows[0].total_value) / Number(allocRows[0].total_quantity)).toFixed(2))
      : parseNumber(item.unit_cost);

    const [returnRows] = await connection.query(
      'SELECT COALESCE(SUM(returned_quantity), 0) as total FROM request_returns WHERE request_id = ?',
      [requestId]
    );
    const alreadyReturned = Number(returnRows[0].total);
    const outstanding = allocatedTotal - alreadyReturned;

    if (qty > outstanding) {
      await connection.rollback();
      return res.status(400).json({
        message: 'Return quantity exceeds the outstanding allocated quantity.',
        allocated: allocatedTotal,
        already_returned: alreadyReturned,
        outstanding,
        attempting_return: qty
      });
    }

    const [insertResult] = await connection.query(
      `INSERT INTO request_returns
         (request_id, allocation_id, returned_quantity, item_condition, unit_cost_at_time, notes, return_date, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        requestId,
        allocRows[0].last_allocation_id || null,
        qty,
        condition,
        weightedUnitCost,
        notes || null,
        returnDate,
        req.user.id
      ]
    );

    // Only good-condition units go back into available stock. Damaged/lost
    // units remain deducted (they are not sellable/usable inventory).
    if (condition === 'good') {
      await connection.query('UPDATE items SET quantity = quantity + ? WHERE id = ?', [qty, item.id]);
    }

    const outstandingAfter = outstanding - qty;
    if (outstandingAfter === 0) {
      await connection.query('UPDATE requests SET returned_at = NOW() WHERE id = ? AND returned_at IS NULL', [requestId]);
    }

    await connection.commit();

    const [requesterRows] = await pool.query('SELECT full_name FROM users WHERE id = ?', [request.requester_id]);
    const requesterName = requesterRows[0]?.full_name || 'Requester';
    const outstandingFragment = outstandingAfter > 0
      ? { tKey: 'request.still_outstanding', tParams: { count: outstandingAfter } }
      : { tKey: 'request.all_returned' };

    await notifyUser(
      request.requester_id,
      'request.return_recorded',
      {
        quantity: qty,
        item: item.name,
        condition: { tKey: `condition.${condition}` },
        outstanding: outstandingFragment,
      },
      {
        module: 'requests',
        referenceId: requestId,
        type: condition === 'good' ? 'success' : 'warning',
        route: '/requests',
      }
    );

    await notifyManagementTemplate(
      'request.item_returned',
      {
        requester: requesterName,
        quantity: qty,
        item: item.name,
        condition: { tKey: `condition.${condition}` },
        requestId,
        outstanding: outstandingAfter > 0
          ? { tKey: 'request.still_outstanding', tParams: { count: outstandingAfter } }
          : '',
      },
      {
        module: 'requests',
        referenceId: requestId,
        excludeUserId: req.user.id,
        type: condition === 'good' ? 'info' : 'warning',
        route: '/requests',
      }
    );

    await logActivity(
      req.user.id,
      'request_return',
      'requests',
      `Recorded return of ${qty} of ${item.name} (${condition}) for request #${requestId}` +
        (outstandingAfter > 0 ? ` — ${outstandingAfter} outstanding` : '')
    );

    res.status(201).json({
      id: insertResult.insertId,
      message: condition === 'good'
        ? 'Return recorded. Good-condition items restored to inventory.'
        : `Return recorded as ${condition}. Stock was not restored.`,
      condition,
      returned_quantity: qty,
      outstanding_quantity: outstandingAfter,
      fully_returned: outstandingAfter === 0
    });
  } catch (error) {
    if (connection) await connection.rollback();
    req.log.error({ err: error }, 'Create request return error');
    res.status(500).json({ message: 'Server error.' });
  } finally {
    if (connection) connection.release();
  }
};

// ============================================================================
// RECEIPT + HISTORY
// ============================================================================

const getRequestReceipt = async (req, res) => {
  try {
    const [records] = await pool.query(
      `SELECT r.*, i.name as item_name, i.sku as item_sku, i.department_id as item_department_id,
              i.item_type as item_type, d.name as department_name,
              req.full_name as requester_name, rev.full_name as reviewer_name,
              CAST(COALESCE(rr.returned_quantity, 0) AS SIGNED) as returned_quantity,
              CAST(r.allocated_quantity - COALESCE(rr.returned_quantity, 0) AS SIGNED) as outstanding_quantity,
              ${RETURN_STATUS_SQL} as return_status
       FROM requests r
       JOIN items i ON r.item_id = i.id
       LEFT JOIN departments d ON i.department_id = d.id
       JOIN users req ON r.requester_id = req.id
       LEFT JOIN users rev ON r.reviewed_by = rev.id
       LEFT JOIN (
         SELECT request_id, SUM(returned_quantity) as returned_quantity
         FROM request_returns GROUP BY request_id
       ) rr ON rr.request_id = r.id
       WHERE r.id = ?`,
      [req.params.id]
    );

    if (!records.length) return res.status(404).json({ message: 'Request not found.' });

    // IDOR guard: staff can only read their own requests; managers only their departments.
    if (!canViewRequest(req.user, records[0])) {
      return res.status(403).json({ message: 'You are not authorized to view this receipt.' });
    }

    res.json(records[0]);
  } catch (error) {
    req.log.error({ err: error }, 'Get request receipt error');
    res.status(500).json({ message: 'Server error.' });
  }
};

const getRequestHistory = async (req, res) => {
  try {
    const [records] = await pool.query(
      `SELECT r.id, r.requester_id, i.department_id as item_department_id
       FROM requests r JOIN items i ON r.item_id = i.id WHERE r.id = ?`,
      [req.params.id]
    );
    if (!records.length) return res.status(404).json({ message: 'Request not found.' });
    if (!canViewRequest(req.user, records[0])) {
      return res.status(403).json({ message: 'You are not authorized to view this request.' });
    }

    const [allocations] = await pool.query(
      `SELECT ra.*, u.full_name as allocated_by_name
       FROM request_allocations ra
       LEFT JOIN users u ON ra.allocated_by = u.id
       WHERE ra.request_id = ? ORDER BY ra.allocated_at ASC, ra.id ASC`,
      [req.params.id]
    );

    const [returns] = await pool.query(
      `SELECT rr.*, u.full_name as created_by_name
       FROM request_returns rr
       LEFT JOIN users u ON rr.created_by = u.id
       WHERE rr.request_id = ? ORDER BY rr.return_date ASC, rr.id ASC`,
      [req.params.id]
    );

    res.json({ allocations, returns });
  } catch (error) {
    req.log.error({ err: error }, 'Get request history error');
    res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = {
  getRequests,
  createRequest,
  reviewRequest,
  cancelRequest,
  createRequestReturn,
  getRequestReceipt,
  getRequestHistory,
  // exported for the due-date reminder cron / tests
  parsePagination,
  getUserDepartmentIds,
  RETURN_STATUSES
};
