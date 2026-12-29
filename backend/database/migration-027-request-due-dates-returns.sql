-- ============================================
-- Migration 027: Request due dates, partial allocation and returns
-- ============================================
-- Adds the return-management workflow for non-consumable (returnable) items
-- requested through the Requests module:
--   * requests.due_date      — expected return date
--   * requests.allocated_at  — when stock was first issued
--   * requests.returned_at   — when every allocated unit came back
--   * status values 'partially_allocated' and 'cancelled'
--   * request_allocations    — audit trail of every allocation (and its cost)
--   * request_returns        — audit trail of every recorded return
--
-- Non-destructive: only adds columns/tables/indexes. Existing request rows
-- keep their status, quantities and timestamps.
-- ============================================

USE mizero_inventory;

-- ============================================
-- 1. REQUESTS: workflow columns
-- ============================================
ALTER TABLE requests
  ADD COLUMN due_date date DEFAULT NULL
    COMMENT 'Expected return date for non-consumable (returnable) items.' AFTER remaining_quantity;

ALTER TABLE requests
  ADD COLUMN allocated_at timestamp NULL DEFAULT NULL
    COMMENT 'When the first allocation was issued.' AFTER status;

ALTER TABLE requests
  ADD COLUMN returned_at timestamp NULL DEFAULT NULL
    COMMENT 'When all allocated returnable units had been returned.' AFTER allocated_at;

-- Extend the state machine: partial allocations can continue, cancellation is
-- distinct from a manager rejection. Existing values are preserved.
ALTER TABLE requests
  MODIFY COLUMN status ENUM('pending','approved','partially_allocated','rejected','allocated','cancelled')
    NOT NULL DEFAULT 'pending';

ALTER TABLE requests
  ADD INDEX idx_request_due_date (due_date),
  ADD INDEX idx_request_status_due (status, due_date);

-- ============================================
-- 2. REQUEST ALLOCATIONS: one row per issue event
-- ============================================
CREATE TABLE IF NOT EXISTS request_allocations (
  `id` int NOT NULL AUTO_INCREMENT,
  `request_id` int NOT NULL,
  `quantity` int NOT NULL,
  `unit_cost_at_time` decimal(12,2) NOT NULL DEFAULT '0.00'
    COMMENT 'Item unit_cost snapshot at the moment of allocation (COGS).',
  `stock_out_id` int DEFAULT NULL COMMENT 'Stock-out row created for this allocation.',
  `allocated_by` int DEFAULT NULL,
  `allocated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `notes` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_req_alloc_request` (`request_id`),
  KEY `idx_req_alloc_date` (`allocated_at`),
  KEY `idx_req_alloc_stock_out` (`stock_out_id`),
  CONSTRAINT `fk_req_alloc_request` FOREIGN KEY (`request_id`) REFERENCES `requests` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_req_alloc_stock_out` FOREIGN KEY (`stock_out_id`) REFERENCES `stock_out` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_req_alloc_user` FOREIGN KEY (`allocated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_req_alloc_quantity_positive` CHECK (`quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================
-- 3. REQUEST RETURNS: one row per return event
-- ============================================
CREATE TABLE IF NOT EXISTS request_returns (
  `id` int NOT NULL AUTO_INCREMENT,
  `request_id` int NOT NULL,
  `allocation_id` int DEFAULT NULL COMMENT 'Allocation the returned units came from (optional).',
  `returned_quantity` int NOT NULL,
  `item_condition` enum('good','damaged','lost') NOT NULL DEFAULT 'good',
  `unit_cost_at_time` decimal(12,2) NOT NULL DEFAULT '0.00'
    COMMENT 'Weighted unit cost of the allocations being returned (valuation).',
  `notes` text,
  `return_date` date NOT NULL,
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_req_return_request` (`request_id`),
  KEY `idx_req_return_date` (`return_date`),
  CONSTRAINT `fk_req_return_request` FOREIGN KEY (`request_id`) REFERENCES `requests` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_req_return_allocation` FOREIGN KEY (`allocation_id`) REFERENCES `request_allocations` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_req_return_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_req_return_quantity_positive` CHECK (`returned_quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
