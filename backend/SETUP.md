# Backend Setup Guide

## Project Structure

```
backend/
├── config/
│   ├── db.js          # MySQL connection pool
│   ├── schema.sql     # Database schema (run once)
│   └── seed.js        # Seeds default admin user
├── controllers/
│   ├── authController.js
│   ├── customerController.js
│   ├── clientController.js
│   └── automationController.js
├── middleware/
│   ├── auth.js        # JWT verification
│   └── validate.js    # Input validation
├── routes/
│   ├── auth.js
│   ├── customers.js
│   ├── clients.js
│   └── automations.js
├── .env               # Your local config (never commit this)
├── .env.example       # Template
├── server.js          # Entry point
└── package.json
```

---

## Step-by-Step Setup

### 1. Install dependencies
```bash
cd submission_automation_html/backend
npm install
```

### 2. Set up MySQL database
Open MySQL and run:
```bash
mysql -u root -p < config/schema.sql
```
Or paste `config/schema.sql` into MySQL Workbench / phpMyAdmin.

### 3. Configure environment
Edit `.env` with your MySQL credentials:
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=customer_portal
JWT_SECRET=any_long_random_string
PORT=5000
FRONTEND_URL=http://localhost:5500
```

### 4. Seed the default admin user
```bash
npm run seed
```
This creates: `admin@portal.com` / `Admin@123`

### 5. Start the server
```bash
# Development (auto-restart)
npm run dev

# Production
npm start
```

Server: `http://localhost:5000`
Health check: `http://localhost:5000/api/health`

---

## API Reference

### Auth
```
POST /api/auth/register   { name, email, password }
POST /api/auth/login      { email, password }  → returns JWT token
GET  /api/auth/me         (requires Authorization: Bearer <token>)
```

### Customers (all require JWT)
```
GET    /api/customers?search=&status=&page=&limit=
POST   /api/customers     { customer_name, po_number, so_number, document_count, status }
PUT    /api/customers/:id { customer_name, status, ... }
DELETE /api/customers/:id
```

### Clients (all require JWT)
```
GET    /api/clients?search=&page=&limit=
POST   /api/clients       { client_name, phone, email, address }
DELETE /api/clients/:id
```

### Automations (all require JWT)
```
GET    /api/automations?search=&status=&client=&page=&limit=
PUT    /api/automations/:id
DELETE /api/automations/:id
POST   /api/automations/upload   (multipart/form-data, field: "file", accepts .xlsx/.xls/.csv)
```

---

## Excel Upload Format

Column names are flexible (case-insensitive). Supported names:

| Column | Accepted Names |
|--------|---------------|
| Excel ID | `Excel ID`, `excel_id`, `ExcelID` |
| Client Name | `Client Name`, `client_name`, `Name` |
| Customer Document | `Customer Document`, `customer_document` |
| Client Document | `Client Document`, `client_document` |
| Document Title | `Document Title`, `document_title` |
| Revision | `Revision`, `revision` |
| Status | `Status`, `status` (Automated/Pending/Failed) |

---

## Deployment (Render / Railway)

1. Push the `backend/` folder to GitHub
2. Create a new **Web Service** on [Render](https://render.com) or [Railway](https://railway.app)
3. Set:
   - Build command: `npm install`
   - Start command: `npm start`
4. Add all `.env` variables in the platform dashboard
5. Set `FRONTEND_URL` to your Vercel frontend URL (e.g. `https://your-app.vercel.app`)
6. After deploy, update `API_BASE` in `submission_automation_html/api.js`:
   ```js
   const API_BASE = 'https://your-backend.onrender.com/api';
   ```

---

## Frontend Changes Summary

Only these files were modified (no UI changes):

| File | What changed |
|------|-------------|
| `api.js` | New file — all API calls (AuthAPI, CustomersAPI, ClientsAPI, AutomationsAPI) |
| `login.html` | `handleLogin()` now calls `AuthAPI.login()` instead of fake localStorage |
| `script.js` | Data functions replaced with API calls; session check uses JWT token |
| `customers.html` | Added `<script src="api.js">` |
| `clients.html` | Added `<script src="api.js">` |
| `automations.html` | Added `<script src="api.js">` |
| `add-customer.html` | Added `<script src="api.js">`, form submit calls `CustomersAPI.create()` |
