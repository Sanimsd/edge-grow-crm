# EDGE GROW CRM
Responsive React + Vite CRM frontend with an Express + MongoDB authentication API.

## Requirements
- Node.js 20 or newer
- MongoDB local service or MongoDB Atlas connection string
- SMTP credentials for real email OTP delivery (development can print OTP to API terminal)

## 1. Frontend
From the project root:
```bash
npm install
npm run dev
```
Open http://localhost:5173. Copy `.env.example` to `.env` if your API is hosted somewhere other than `http://localhost:5000/api`.

## 2. Backend
Open a second terminal:
```bash
cd server
npm install
```
Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, two different long random JWT secrets, and SMTP credentials. For local development only, SMTP can be left empty; the OTP is printed in the backend terminal and returned to the frontend as `devOtp`. This development shortcut is disabled in production.

Start the API:
```bash
npm run dev
```
API health check: http://localhost:5000/api/health

## 3. Create the first Super Admin
Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `server/.env`. Use a unique password of at least 12 characters. Run this one time:
```bash
npm run bootstrap:admin
```
The bootstrap refuses to overwrite an existing account. The Super Admin can then log in through the frontend using email/password and the login OTP printed in the API terminal during local development (or delivered by SMTP).

## Registration and approval flow
1. Business owner submits name, business name, industry, email and password.
2. API creates a pending client and pending Client Admin, then sends a 6-digit OTP valid for five minutes.
3. User verifies email; the application remains pending.
4. Super Admin signs in and opens Platform → Approvals.
5. Super Admin approves or rejects. Approval activates both the client workspace and Client Admin account.
6. Active users sign in with email/password, then verify a login OTP.

## API routes
- `POST /api/auth/register`
- `POST /api/auth/verify-registration-otp`
- `POST /api/auth/login`
- `POST /api/auth/verify-login-otp`
- `GET /api/auth/me` (Bearer access token)
- `GET /api/auth/admin/pending` (Super Admin only)
- `POST /api/auth/admin/:userId/decision` (Super Admin only; `{ "decision": "approve" | "reject" }`)

## Security notes / production checklist
- OTPs are hashed in MongoDB, expire after five minutes, and auth routes are rate-limited.
- Passwords are hashed with bcrypt; access tokens expire after 15 minutes.
- Production must use HTTPS, SMTP, strong unique JWT secrets, secure deployment secrets, backups, monitoring, and a refresh-token/session rotation strategy.
- Add per-IP and per-email OTP resend/attempt limits, audit logs, account recovery, CSRF protections if cookie auth is adopted, and tenant-scoped authorization to every CRM data route before production.
- Existing CRM dashboard records are still sample/localStorage data. This authentication foundation does not yet migrate dashboard CRUD to tenant-scoped MongoDB collections. Do not treat it as a production-ready complete SaaS until those data APIs and tenant isolation tests are implemented.
