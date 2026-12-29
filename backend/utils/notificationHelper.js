const pool = require('../config/db');
const { sendLowStockAlert, sendNotificationEmail } = require('./emailService');
const { renderNotification } = require('./i18n');


const createNotification = async (userId, title, message, module, referenceId = null, type = 'info', route = null, actor = null) => {
  try {
    const [result] = await pool.query(
      'INSERT INTO notifications (user_id, title, message, type, module, reference_id, route, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, title, message, type, module, referenceId, route, actor]
    );

    // Notification stored in DB; frontend fetches via REST API polling
  } catch (error) {
    console.error('Failed to create notification:', error.message);
  }
};

const notifyManagement = async (title, message, module, referenceId = null, excludeUserId = null, type = 'info', route = null, actor = null) => {
  try {
    // Single query — fetch all management users with id, email, and full_name
    const [users] = await pool.query(
      `SELECT id, email, full_name FROM users
       WHERE role_id IN (SELECT id FROM roles WHERE name IN ('super_admin', 'admin', 'stock_manager'))
       AND status = 'active'`
    );

    for (const user of users) {
      if (excludeUserId && user.id === excludeUserId) continue;

      // Create in-app notification
      await createNotification(user.id, title, message, module, referenceId, type, route, actor);

      // Send email notification if user has an email address
      if (user.email) {
        try {
          await sendNotificationEmail(user.email, user.full_name, title, message);
        } catch (emailErr) {
          console.error('Failed to send email notification:', emailErr.message);
        }
      }
    }
  } catch (error) {
    console.error('Failed to notify management:', error.message);
  }
};

/**
 * Create a notification from a catalog template, rendered in the recipient's
 * own language (users.preferred_language).
 *
 * Used for every message a specific user receives, e.g. request approvals,
 * allocations, due-date reminders and return confirmations.
 */
const notifyUser = async (userId, templateKey, params = {}, {
  module, referenceId = null, type = 'info', route = null, actor = null,
} = {}) => {
  try {
    const [rows] = await pool.query('SELECT preferred_language FROM users WHERE id = ?', [userId]);
    const { title, message } = renderNotification(rows[0]?.preferred_language, templateKey, params);
    await createNotification(userId, title, message, module, referenceId, type, route, actor);
  } catch (error) {
    console.error('Failed to create localized notification:', error.message);
  }
};

/**
 * Same as notifyManagement, but renders the template in each recipient's
 * language before storing/sending it.
 */
const notifyManagementTemplate = async (templateKey, params = {}, {
  module, referenceId = null, excludeUserId = null, type = 'info', route = null, actor = null,
} = {}) => {
  try {
    const [users] = await pool.query(
      `SELECT id, email, full_name, preferred_language FROM users
       WHERE role_id IN (SELECT id FROM roles WHERE name IN ('super_admin', 'admin', 'stock_manager'))
       AND status = 'active'`
    );

    for (const user of users) {
      if (excludeUserId && user.id === excludeUserId) continue;

      const { title, message } = renderNotification(user.preferred_language, templateKey, params);
      await createNotification(user.id, title, message, module, referenceId, type, route, actor);

      if (user.email) {
        try {
          await sendNotificationEmail(user.email, user.full_name, title, message);
        } catch (emailErr) {
          console.error('Failed to send email notification:', emailErr.message);
        }
      }
    }
  } catch (error) {
    console.error('Failed to notify management:', error.message);
  }
};

const notifyLowStock = async (item) => {
  try {
    // Resolve department name for context-rich notification
    let deptName = null;
    if (item.department_id) {
      try {
        const [deptRows] = await pool.query('SELECT name FROM departments WHERE id = ?', [item.department_id]);
        if (deptRows.length) deptName = deptRows[0].name;
      } catch { /* ignore department lookup failure */ }
    }

    const [users] = await pool.query(
      `SELECT id, email, full_name, preferred_language FROM users WHERE role_id IN (SELECT id FROM roles WHERE name IN ('super_admin', 'admin', 'stock_manager')) AND status = 'active'`
    );

    const emails = [];
    for (const user of users) {
      const { title, message } = renderNotification(
        user.preferred_language,
        deptName ? 'low_stock.alert_in_department' : 'low_stock.alert',
        {
          item: item.name,
          sku: item.sku,
          department: deptName || '',
          quantity: item.quantity,
          minimum: item.minimum_stock,
        }
      );
      await createNotification(user.id, title, message, 'inventory', item.id, 'warning');
      if (user.email) emails.push(user.email);
    }

    // Send email alert if SMTP is configured
    if (emails.length > 0) {
      await sendLowStockAlert(item, emails);
    }
  } catch (error) {
    console.error('Failed to notify low stock:', error.message);
  }
};

module.exports = { createNotification, notifyLowStock, notifyManagement, notifyUser, notifyManagementTemplate };
