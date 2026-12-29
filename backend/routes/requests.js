const express = require('express');
const { body, query } = require('express-validator');
const router = express.Router();
const {
  getRequests,
  createRequest,
  reviewRequest,
  cancelRequest,
  createRequestReturn,
  getRequestReceipt,
  getRequestHistory
} = require('../controllers/requestController');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/rbac');
const validate = require('../middleware/validate');

router.use(authenticate);

const REQUEST_STATUSES = ['pending', 'approved', 'partially_allocated', 'rejected', 'allocated', 'cancelled'];
const RETURN_STATUSES = ['not_allocated', 'outstanding', 'due_today', 'overdue', 'returned', 'not_applicable'];

router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Sort order must be asc or desc'),
  query('sortBy').optional().isIn(['created_at', 'due_date', 'item_name', 'quantity', 'allocated_quantity', 'status', 'requester_name'])
    .withMessage('Invalid sort field'),
  query('status').optional().isIn(REQUEST_STATUSES).withMessage('Invalid status filter'),
  query('return_status').optional().isIn(RETURN_STATUSES).withMessage('Invalid return status filter'),
  query('from').optional().isDate().withMessage('From must be a date'),
  query('to').optional().isDate().withMessage('To must be a date')
], validate, getRequests);

router.get('/:id/receipt', getRequestReceipt);
router.get('/:id/history', getRequestHistory);

router.post('/', [
  body('item_id').isInt({ min: 1 }).withMessage('Item is required'),
  body('quantity').isInt({ min: 1, max: 10000 }).withMessage('Quantity must be a positive whole number'),
  body('justification').optional({ values: 'falsy' }).isString().isLength({ max: 5000 })
    .withMessage('Justification is too long'),
  body('due_date').optional({ values: 'falsy' }).isDate().withMessage('Due date must be a valid date')
], validate, createRequest);

router.put('/:id/review', authorize('super_admin', 'admin', 'stock_manager'), [
  body('status').isIn(['approved', 'rejected', 'allocated'])
    .withMessage('Status must be approved, rejected, or allocated'),
  body('allocated_quantity').optional({ values: 'falsy' }).isInt({ min: 1 })
    .withMessage('Allocated quantity must be a positive number'),
  body('notes').optional({ values: 'falsy' }).isString().trim().isLength({ max: 2000 })
    .withMessage('Notes are too long'),
  body('due_date').optional({ values: 'falsy' }).isDate().withMessage('Due date must be a valid date')
], validate, reviewRequest);

// Record a return against an allocated request (non-consumable items only).
router.post('/:id/returns', authorize('super_admin', 'admin', 'stock_manager'), [
  body('returned_quantity').isInt({ min: 1 }).withMessage('Returned quantity must be a positive number'),
  body('condition').optional({ values: 'falsy' }).isIn(['good', 'damaged', 'lost'])
    .withMessage('Condition must be good, damaged or lost'),
  body('notes').optional({ values: 'falsy' }).isString().trim().isLength({ max: 2000 })
    .withMessage('Notes are too long'),
  body('return_date').optional({ values: 'falsy' }).isDate().withMessage('Return date must be a valid date')
], validate, createRequestReturn);

// The requester (or a scoped manager/admin) can cancel a request with nothing issued.
router.put('/:id/cancel', cancelRequest);

module.exports = router;
