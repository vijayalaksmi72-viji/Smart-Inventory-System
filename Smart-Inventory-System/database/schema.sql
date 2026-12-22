-- Smart Inventory System - database schema (PostgreSQL)
DROP TABLE IF EXISTS sales;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS suppliers;

CREATE TABLE suppliers (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  contact_person VARCHAR(120),
  email          VARCHAR(120),
  phone          VARCHAR(30),
  address        TEXT,
  created_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE products (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(150) NOT NULL,
  sku           VARCHAR(50)  NOT NULL UNIQUE,
  category      VARCHAR(80),
  price         NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  quantity      INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  reorder_level INTEGER NOT NULL DEFAULT 10 CHECK (reorder_level >= 0),
  supplier_id   INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Every sale is stored here. The forecasting feature reads this table.
CREATE TABLE sales (
  id         SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity   INTEGER NOT NULL CHECK (quantity > 0),
  sale_date  DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE INDEX idx_products_supplier ON products(supplier_id);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_sales_product_date ON sales(product_id, sale_date);
