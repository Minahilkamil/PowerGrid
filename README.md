# PowerGrid ⚡

A full-stack **Electricity Management & Billing System** built with the MERN stack. It models how a utility company works: consumers view and pay their bills, field employees record meter readings, and administrators manage tariffs, billing, complaints, outages and reports.

🔗 **Live demo:** https://powergrid-steel.vercel.app
🩺 **API health:** https://powergrid-api.vercel.app/api/health

> Payments are simulated. No real money or card data is processed.

---

## Demo accounts

| Role     | Email              | Password  |
|----------|--------------------|-----------|
| Consumer | consumer@demo.com  | Demo@1234 |
| Employee | employee@demo.com  | Demo@1234 |
| Admin    | Available on request | — |

Admin access is not public, to keep the demo data safe. I am happy to walk through the admin side on a call.

---

## Highlights

- **Three roles with role-based access control** (admin, employee, consumer), enforced on both the API and the UI.
- **Real billing logic:** bills are generated from meter readings using configurable slab rates, plus fuel adjustment, tax, meter rent and late fees.
- **Approval workflow:** employees register, then an admin approves them before they can log in.
- **Ownership checks:** a consumer can only see their own bills, payments and notifications (other records return 403/404).
- **Deployed end to end** on Vercel with MongoDB Atlas.

---

## Features

**Consumers**
- Dashboard with current bill and account summary
- Bill history with PDF download
- Simulated online payments (EasyPaisa / card) with receipts
- Meter information and reading history
- Complaints
- Load-shedding (outage) schedule for their area
- New connection requests
- Notifications from the utility
- Profile management

**Employees** (account requires admin approval)
- Field meter-reading entry
- Complaint handling

**Admins**
- Consumer and employee management, including employee approval
- Configurable slab-rate tariffs (slabs, fuel %, tax %, meter rent, late fee)
- Automated bill generation from meter readings
- Payments overview
- Complaint management: assign staff, update status, add resolution notes
- Load-shedding schedules with automatic notification of consumers in the area
- Broadcast notices to all consumers or a specific area
- Reports with CSV export

---

## Tech stack

- **Frontend:** React 18, Vite, React Router, Axios, Recharts, jsPDF
- **Backend:** Node.js, Express, MongoDB (Mongoose)
- **Auth & security:** JWT, bcrypt password hashing, role-based access control, per-record ownership checks, Helmet, CORS allow-list, rate limiting on auth routes, input validation (express-validator)
- **Storage:** Cloudinary (profile images)
- **Hosting:** Vercel (frontend and backend), MongoDB Atlas

---

## Run locally

Requirements: Node.js 18+ and a MongoDB Atlas (or local MongoDB) connection string.

```bash
git clone https://github.com/Minahilkamil/PowerGrid.git
cd PowerGrid
npm install
npm run install:all

cp backend/.env.example backend/.env   # then fill in MONGO_URI and JWT_SECRET
npm run create-admin                   # creates the first admin account
npm run dev                            # frontend on :5173, backend on :5000
```

The register page only creates consumer and employee accounts. The first admin is created with `npm run create-admin`.

---

## Deployment

- **Database:** MongoDB Atlas (free M0 cluster)
- **Backend:** Vercel, root directory `backend`
  Environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (32+ characters), `CLIENT_URL` (the frontend URL), optional Cloudinary keys
- **Frontend:** Vercel, root directory `client`, framework Vite
  Environment variable: `VITE_API_URL` (the backend URL)

---

## Roadmap

- Replace simulated payments with a real gateway (e.g. Stripe test mode)
- Password-reset emails
- Automated tests (Jest / Vitest) for auth, billing and access control
- Seed script with demo data

---

## Author

**Minahil Kamil** – BS Software Engineering, FAST-NUCES Lahore
GitHub: [@Minahilkamil](https://github.com/Minahilkamil)
