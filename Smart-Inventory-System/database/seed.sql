-- Sample data for the Smart Inventory System

INSERT INTO suppliers (name, contact_person, email, phone, address) VALUES
('TechSource Distributors', 'Arun Kumar',   'arun@techsource.in',   '+91 98400 11122', 'Guindy, Chennai, Tamil Nadu'),
('Global Office Supplies',  'Priya Nair',   'priya@globaloffice.in','+91 98410 22233', 'Anna Nagar, Chennai, Tamil Nadu'),
('FreshPack Foods',         'Rahul Mehta',  'rahul@freshpack.in',   '+91 98420 33344', 'Peenya, Bengaluru, Karnataka'),
('Metro Hardware Hub',      'Sanjay Rao',   'sanjay@metrohw.in',    '+91 98430 44455', 'Ambattur, Chennai, Tamil Nadu'),
('Sunrise Stationers',      'Divya Iyer',   'divya@sunrise.in',     '+91 98440 55566', 'T. Nagar, Chennai, Tamil Nadu'),
('PureHome Essentials',     'Karthik S',    'karthik@purehome.in',  '+91 98450 66677', 'Coimbatore, Tamil Nadu');

INSERT INTO products (name, sku, category, price, quantity, reorder_level, supplier_id) VALUES
('Wireless Mouse',          'ELC-001', 'Electronics', 599.00,  85, 20, 1),
('Mechanical Keyboard',     'ELC-002', 'Electronics', 2499.00, 14, 15, 1),
('USB-C Charger 65W',       'ELC-003', 'Electronics', 1299.00, 48, 20, 1),
('27" Monitor',             'ELC-004', 'Electronics', 12999.00, 0, 5,  1),
('Bluetooth Speaker',       'ELC-005', 'Electronics', 1899.00, 32, 10, 1),
('A4 Paper Ream (500)',     'OFC-001', 'Office',      320.00,  210, 50, 2),
('Ballpoint Pens (Box 50)', 'OFC-002', 'Office',      250.00,  9,  25, 5),
('Stapler Heavy Duty',      'OFC-003', 'Office',      450.00,  40, 10, 2),
('Whiteboard Markers (12)', 'OFC-004', 'Office',      360.00,  0,  15, 5),
('Spiral Notebook A5',      'OFC-005', 'Office',      90.00,   160, 40, 5),
('Basmati Rice 5kg',        'GRC-001', 'Grocery',     520.00,  75, 30, 3),
('Cold Pressed Olive Oil 1L','GRC-002','Grocery',     780.00,  18, 20, 3),
('Instant Coffee 200g',     'GRC-003', 'Grocery',     410.00,  55, 25, 3),
('Cordless Drill',          'HRD-001', 'Hardware',    3499.00, 22, 8,  4),
('Screwdriver Set (32pc)',  'HRD-002', 'Hardware',    899.00,  6,  12, 4),
('LED Bulb 9W (Pack of 4)', 'HRD-003', 'Hardware',    380.00,  120, 40, 4),
('Floor Cleaner 2L',        'HOM-001', 'Home',        299.00,  64, 20, 6),
('Microfibre Cloth Set',    'HOM-002', 'Home',        199.00,  11, 25, 6),
('Water Bottle 1L',         'HOM-003', 'Home',        350.00,  90, 20, 6),
('Laundry Detergent 3kg',   'HOM-004', 'Home',        640.00,  30, 15, 6);

-- 90 days of generated sales. Recent days sell a little more than older days,
-- so the forecasting feature has a realistic "upward trend" to detect.
INSERT INTO sales (product_id, quantity, sale_date)
SELECT p.id,
       GREATEST(1, FLOOR(random() * 2 + (p.id % 3) * 0.5 + (90 - d.n) / 45.0)::int),
       CURRENT_DATE - d.n
FROM products p
CROSS JOIN generate_series(0, 89) AS d(n)
WHERE random() < 0.4;
