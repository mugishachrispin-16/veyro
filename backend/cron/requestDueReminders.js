const cron = require('node-cron');
const pool = require('../config/db');
const { notifyUser } = require('../utils/notificationHelper');
const { titlesFor } = require('../utils/i18n');
const logActivity = require('../utils/activityLogger');

/**
 * Request Due-Date Reminders
 *
 * Runs daily on the existing Node server (the same process that already runs
 * the borrowing overdue cron). For every allocated, returnable request that
 * still has outstanding units it sends the requesting user:
 *
 *   - "Return Due Soon"  — within DUE_SOON_DAYS days
 *   - "Return Due Today" — due today
 *   - "Overdue Return"   — past the due date
 *
 * Duplicate protection:
 *   - "Return Due Soon" is sent once per request.
 *   - "Return Due Today" / "Overdue Return" are sent at most once per day.
 * Both are checked against the notifications table before inserting.
 */

const DUE_SOON_DAYS = 3;

async function alreadyNotified(userId, requestId, titles, sameDayOnly) {
  const dayClause = sameDayOnly ? ' AND DATE(created_at) = CURDATE()' : '';
  // Titles are stored in the recipient's language, so check every variant.
  const [rows] = await pool.query(
    `SELECT id FROM notifications
     WHERE user_id = ? AND reference_id = ? AND title IN (?) AND module = 'requests'${dayClause}
     LIMIT 1`,
    [userId, requestId, titles]
  );
  return rows.length > 0;
}

async function runRequestDueReminders() {
  const [outstanding] = await pool.query(`
    SELECT r.id, r.requester_id, r.due_date, r.allocated_quantity,
           i.name AS item_name,
           (r.allocated_quantity - COALESCE(rr.returned_quantity, 0)) AS outstanding_quantity,
           DATEDIFF(r.due_date, CURDATE()) AS days_left
    FROM requests r
    JOIN items i ON i.id = r.item_id
    LEFT JOIN (
      SELECT request_id, SUM(returned_quantity) AS returned_quantity
      FROM request_returns
      GROUP BY request_id
    ) rr ON rr.request_id = r.id
    WHERE i.item_type = 'non-consumable'
      AND i.deleted_at IS NULL
      AND r.status IN ('allocated', 'partially_allocated')
      AND r.due_date IS NOT NULL
      AND r.due_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)
      AND (r.allocated_quantity - COALESCE(rr.returned_quantity, 0)) > 0
    ORDER BY r.due_date ASC
  `, [DUE_SOON_DAYS]);

  let sent = 0;

  for (const row of outstanding) {
    const daysLeft = Number(row.days_left);
    const qty = Number(row.outstanding_quantity);
    const dueDate = new Date(row.due_date).toISOString().slice(0, 10);

    let templateKey;
    let type;

    if (daysLeft < 0) {
      templateKey = 'request.overdue';
      type = 'danger';
    } else if (daysLeft === 0) {
      templateKey = 'request.due_today';
      type = 'warning';
    } else {
      templateKey = 'request.due_soon';
      type = 'warning';
    }

    const params = {
      quantity: qty,
      item: row.item_name,
      requestId: row.id,
      date: dueDate,
      days: Math.abs(daysLeft),
    };

    const duplicate = await alreadyNotified(
      row.requester_id,
      row.id,
      titlesFor(templateKey, params),
      templateKey !== 'request.due_soon'
    );
    if (duplicate) continue;

    await notifyUser(
      row.requester_id,
      templateKey,
      params,
      { module: 'requests', referenceId: row.id, type, route: '/requests' }
    );
    sent++;
  }

  if (sent > 0) {
    await logActivity(
      null,
      'system',
      'requests',
      `Sent ${sent} request due-date reminder notification(s).`
    );
  }

  return { checked: outstanding.length, sent };
}

function startRequestDueReminders() {
  // 07:00 every day — after midnight overdue processing, before the work day.
  cron.schedule('0 7 * * *', async () => {
    console.log(`[${new Date().toISOString()}] Checking request return due dates...`);
    try {
      const result = await runRequestDueReminders();
      console.log(`[${new Date().toISOString()}] Request reminders: checked ${result.checked}, sent ${result.sent}.`);
    } catch (error) {
      console.error(`[${new Date().toISOString()}] Request reminder cron error:`, error.message);
    }
  });

  console.log('Request due-date reminder cron job scheduled: runs daily at 07:00');
}

module.exports = { startRequestDueReminders, runRequestDueReminders, DUE_SOON_DAYS };
