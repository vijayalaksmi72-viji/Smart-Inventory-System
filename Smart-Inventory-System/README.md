# StockWise — Smart Inventory & Supply Chain Management System

A full-stack web application to track products, stock levels and suppliers, forecast future demand from past sales, and export reports as CSV.

![Dashboard](docs/screenshots/dashboard.png)

## Features

| Module | What it does |
|---|---|
| **Dashboard** | Total products, available stock, low-stock products, total suppliers, sales chart, stock-by-category chart, top sellers, live stock alerts |
| **Stock management** | Add / edit / delete products, update stock (add, remove, record a sale, set exact count), search and filter, low-stock and out-of-stock alerts |
| **Supplier management** | Add / edit / delete suppliers with contact details; see how many products each supplier provides |
| **Demand forecasting** | Predicts demand for the next 7–60 days from the last 12 weeks of sales, shows trend, days of stock left and a suggested reorder quantity, with a chart per product |
| **Reports** | Inventory report and supplier report, viewable on screen and downloadable as CSV |
| **Redis caching** | Dashboard, product, supplier and forecast queries are cached and cleared automatically when data changes |

## Tech stack

- **Frontend:** Next.js 14 (App Router), React, Recharts, Lucide icons, plain CSS
- **Backend:** Node.js, Express
- **Database:** PostgreSQL (`pg` driver, parameterised SQL)
- **Cache:** Redis (`ioredis`) — optional; the app still works if Redis is off

## Architecture

```
Browser (Next.js :3000)  ──HTTP/JSON──►  Express API (:5000)  ──►  PostgreSQL (:5432)
                                                │
                                                └────────────────►  Redis cache (:6379)
```

## Folder structure

```
Smart-Inventory-System/
├── README.md
├── docker-compose.yml          # optional: PostgreSQL + Redis in one command
├── database/
│   ├── schema.sql              # tables
│   └── seed.sql                # sample suppliers, products, 90 days of sales
├── backend/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── server.js           # app entry point
│       ├── config/db.js        # PostgreSQL connection
│       ├── config/redis.js     # Redis cache helpers
│       ├── routes/             # products, suppliers, dashboard, forecast, reports
│       └── utils/              # forecast maths, CSV builder, DB setup script
└── frontend/
    ├── package.json
    ├── .env.local.example
    └── src/
        ├── app/                # pages: dashboard, products, suppliers, forecast, reports
        ├── components/         # Sidebar, Modal, StatCard, Toast, ...
        └── lib/api.js          # helper that calls the backend
```

## Getting started

### 1. Install the tools

- [Node.js 18+](https://nodejs.org) (check with `node -v`)
- PostgreSQL 14+ and Redis — **or** [Docker Desktop](https://www.docker.com/products/docker-desktop/) which runs both for you

### 2. Start PostgreSQL and Redis

**Option A — Docker (easiest):**
```bash
docker compose up -d
```
This also creates the tables and loads sample data automatically. Skip step 4.

**Option B — installed locally:** make sure PostgreSQL and Redis are running, and remember your `postgres` user password.

### 3. Backend setup
```bash
cd backend
npm install
cp .env.example .env      # Windows: copy .env.example .env
```
Open `backend/.env` and set `DB_PASSWORD` to your PostgreSQL password.

### 4. Create the tables and sample data (Option B only)
```bash
npm run db:setup
```

### 5. Start the backend
```bash
npm run dev
```
You should see `PostgreSQL connected` and `Redis connected`. Check <http://localhost:5000/api/health>.

### 6. Start the frontend (new terminal)
```bash
cd frontend
npm install
cp .env.local.example .env.local      # Windows: copy .env.local.example .env.local
npm run dev
```
Open **<http://localhost:3000>**.

## How demand forecasting works

For every product the backend groups sales into weekly totals for the last 12 weeks, then blends two methods:

1. **Moving average** of the last 4 weeks (current sales level)
2. **Linear regression** over 12 weeks (growth or decline trend)

`forecast = (moving average + trend prediction) / 2`, never below zero.
`Suggested reorder = forecast demand + reorder level − current stock`.

Code: `backend/src/utils/forecast.js`. Sales are recorded whenever you choose **Sale** in the *Update stock* dialog.

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Database and Redis status |
| GET | `/api/dashboard` | All dashboard numbers and chart data |
| GET | `/api/products?search=&status=&category=` | List/filter products |
| POST / PUT / DELETE | `/api/products`, `/api/products/:id` | Create / edit / delete product |
| PATCH | `/api/products/:id/stock` | `{ action: add\|remove\|sale\|set, quantity }` |
| GET / POST / PUT / DELETE | `/api/suppliers`, `/api/suppliers/:id` | Supplier CRUD |
| GET | `/api/forecast?days=30`, `/api/forecast/:id` | Forecast table / per-product chart data |
| GET | `/api/reports/inventory`, `/api/reports/suppliers` | Report data (JSON) |
| GET | `/api/reports/inventory/csv`, `/api/reports/suppliers/csv` | CSV download |

## Database schema

- `suppliers(id, name, contact_person, email, phone, address, created_at)`
- `products(id, name, sku UNIQUE, category, price, quantity, reorder_level, supplier_id → suppliers, created_at, updated_at)`
- `sales(id, product_id → products, quantity, sale_date)`

Stock status: **Out of stock** when `quantity = 0`, **Low stock** when `quantity <= reorder_level`, otherwise **In stock**.

## Troubleshooting

| Problem | Fix |
|---|---|
| `password authentication failed` | Set the correct `DB_PASSWORD` in `backend/.env` |
| `ECONNREFUSED 5432` | PostgreSQL is not running — start it |
| `Redis is not running` warning | Optional. Start Redis to enable caching |
| Frontend says "Cannot reach the server" | Start the backend; check `NEXT_PUBLIC_API_URL` in `frontend/.env.local` |
| Port already in use | Change `PORT` in `backend/.env` (and the API URL in the frontend) |
| Changed `.env.local` but nothing happens | Restart `npm run dev` |

## Possible improvements

User login (JWT), purchase orders, email alerts for low stock, barcode scanning, automated tests, deployment (Vercel + Railway).

## License

MIT
