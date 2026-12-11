# PowerGrid ⚡

A full-stack **Electricity Management & Billing System** built with the MERN stack. It models how a utility company works: consumers view and pay bills, field employees record meter readings, and administrators manage tariffs, billing and reports.

🔗 **Live demo:** https://powergrid-steel.vercel.app  ·  **API health:** https://powergrid-api.vercel.app/api/health

> Payments are simulated (no real money or card data is processed). The first request after a period of inactivity may take ~30–50 seconds while the free-tier backend wakes up.

## Demo accounts

Try the app with these accounts (one per role):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@demo.com` | `Demo@1234` |
| Employee | `employee@demo.com` | `Demo@1234` |
| Consumer | `consumer@demo.com` | `Demo@1234` |

## First admin account

The register page can only create consumer and (admin-approved) employee accounts. Create the first administrator from the terminal:

```bash
npm run create-admin
```

Consumers register themselves; employees register and are approved by the admin; everything else is created through the app.

## Features

**Consumers** – dashboard with usage analytics, bill history and PDF download, simulated online payments with receipts, meter reading history, complaints and support tickets, outage / load-shedding schedule, new-connection requests, notifications.

**Employees** – tasks and attendance, field meter-reading entry, complaint handling, maintenance and inventory tracking (accounts require admin approval).

**Admins** – consumer and employee management (approval workflow), configurable slab-rate tariffs, automated bill generation (units × slab rates + taxes/fees, late fees for overdue bills), payments, complaints, load-shedding schedules, theft-detection view, reports and analytics.

## Tech stack

- **Frontend:** React 18, Vite, React Router, Axios, Recharts, jsPDF
- **Backend:** Node.js, Express, MongoDB (Mongoose)
- **Auth & security:** JWT, bcrypt password hashing, role-based access control (admin / employee / consumer), per-record ownership checks on bills and payments, Helmet, CORS allow-list, rate limiting on auth routes, input validation (express-validator)
- **Storage:** Cloudinary (profile images)

## Run locally

Requirements: Node.js 18+, a MongoDB Atlas (or local MongoDB) connection string.

```bash
git clone https://github.com/Minahilkamil/PowerGrid.git
cd PowerGrid
npm install
npm run install:all

cp backend/.env.example backend/.env     # then fill in MONGO_URI and JWT_SECRET
npm run create-admin                     # creates the first admin (add -- --wipe to empty the database first)
npm run dev                              # frontend :5173, backend :5000
```

## Deployment

- **Database:** MongoDB Atlas (free M0 cluster)
- **Backend:** Vercel – root directory `backend`, build `npm install`, start `npm start`
  Environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (32+ chars), `CLIENT_URL` (the frontend URL), optional Cloudinary keys
- **Frontend:** Vercel – root directory `client`, framework Vite
  Environment variable: `VITE_API_URL` (the backend URL)

## Known limitations / roadmap

- Payments are mocked; a real gateway (e.g. Stripe test mode) is the next step
- Password-reset emails are not wired up yet (the reset token is only returned in development mode)
- No automated tests yet

## Author

Minahil Kamil – BS Software Engineering, FAST-NUCES Lahore
