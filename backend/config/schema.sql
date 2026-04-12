-- ============================================================
-- Customer Portal — Full Database Schema
-- Run once:  mysql -u root -p < config/schema.sql
-- Seed data: node config/seed.js
-- ============================================================

CREATE DATABASE IF NOT EXISTS customer_portal
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE customer_portal;

-- ── 1. USERS ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                  INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name                VARCHAR(100)  NOT NULL,
  email               VARCHAR(150)  NOT NULL,
  password            VARCHAR(255)  NOT NULL,
  reset_token         VARCHAR(255)  DEFAULT NULL,
  reset_token_expiry  DATETIME      DEFAULT NULL,
  created_at          TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- ── 2. ROLES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roles (
  id         INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  name       VARCHAR(50)     NOT NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB;

-- ── 3. PERMISSIONS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS permissions (
  id         INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  name       VARCHAR(100)    NOT NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions_name (name)
) ENGINE=InnoDB;

-- ── 4. USER_ROLES (junction) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS user_roles (
  id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_role (user_id, role_id),
  CONSTRAINT fk_ur_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_ur_role FOREIGN KEY (role_id) REFERENCES roles (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ── 5. ROLE_PERMISSIONS (junction) ───────────────────────────
CREATE TABLE IF NOT EXISTS role_permissions (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_id       INT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_role_permission (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES permissions (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ── 6. CLIENTS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS clients (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_name VARCHAR(150) NOT NULL,
  phone       VARCHAR(50),
  email       VARCHAR(150),
  address     TEXT,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                    ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

-- ── 7. CUSTOMERS ─────────────────────────────────────────────
-- Now references clients via client_id (FK)
CREATE TABLE IF NOT EXISTS customers (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_id      INT UNSIGNED NOT NULL,
  customer_name  VARCHAR(150) NOT NULL,
  po_number      VARCHAR(50)  DEFAULT 'PO-00000',
  so_number      VARCHAR(50)  DEFAULT 'SO-00000',
  document_count INT UNSIGNED DEFAULT 0,
  status         ENUM('Approve','In progress','Pending')
                              NOT NULL DEFAULT 'Pending',
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                       ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_cust_client FOREIGN KEY (client_id) REFERENCES clients (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ── 8. AUTOMATIONS ───────────────────────────────────────────
-- References customers via customer_id (FK)
-- Removed denormalised client_name column
CREATE TABLE IF NOT EXISTS automations (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id       INT UNSIGNED NOT NULL,
  excel_id          VARCHAR(50)  NOT NULL,
  customer_document VARCHAR(100),
  client_document   VARCHAR(100) DEFAULT 'WPC',
  document_title    VARCHAR(255),
  revision          VARCHAR(50),
  status            ENUM('Automated','Pending','Failed')
                                 NOT NULL DEFAULT 'Pending',
  created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                          ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_automations_excel_id (excel_id),
  CONSTRAINT fk_auto_customer FOREIGN KEY (customer_id) REFERENCES customers (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ── SEED: default roles & permissions ────────────────────────
-- Admin user is created by: node config/seed.js
INSERT IGNORE INTO roles (name) VALUES ('admin'), ('user');

INSERT IGNORE INTO permissions (name) VALUES
  ('view_customers'),
  ('create_customers'),
  ('edit_customers'),
  ('delete_customers'),
  ('view_clients'),
  ('create_clients'),
  ('delete_clients'),
  ('view_automations'),
  ('upload_excel'),
  ('manage_users');

-- Assign all permissions to admin role (role id=1)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
  SELECT 1, id FROM permissions;

-- Assign read-only permissions to user role (role id=2)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
  SELECT 2, id FROM permissions
  WHERE name IN ('view_customers','view_clients','view_automations');
