# PowerGrid ⚡

A full-stack **electricity management and billing system** built with the MERN stack — consumers view and pay their bills, employees record meter readings, and administrators manage tariffs, billing, complaints and outages.

**Live demo:** https://powergrid-steel.vercel.app

> Payments are simulated. No real money or card data is processed.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Consumer | `demo.consumer@powergrid.demo` | `Demo@1234` |
| Employee | `demo.employee@powergrid.demo` | `Demo@1234` |

Demo data only. Payments are simulated. The demo accounts and data are created with `npm run demo-data` and removed with `npm run demo-data -- --remove`.

The admin panel (tariffs, complaints, load shedding, reports) is not public. Run `npm run create-admin` locally to try it.

## Features

- Three roles with role-based access control (admin, employee, consumer), enforced on both the API and the UI.
- Bills generated from meter readings using configurable slab rates, plus fuel adjustment, tax, meter rent and late fees.
- Simulated online payments with receipts, and bill history with PDF download.
- Employee accounts require admin approval before they can log in.
- Ownership checks: a consumer can only see their own bills, payments and notifications.
- Admin tools: tariff management, load-shedding schedules with consumer notifications, complaint handling and CSV reports.

## Tech stack

- **Frontend:** React 18, Vite, React Router, Axios, Recharts, jsPDF
- **Backend:** Node.js, Express, MongoDB (Mongoose)
- **Auth & security:** JWT, bcrypt, role-based access control, Helmet, CORS allow-list, rate limiting, express-validator
- **Hosting:** Vercel (frontend and backend), MongoDB Atlas

## Getting started

Requirements: Node.js 18+ and a MongoDB connection string.

```bash
git clone https://github.com/Minahilkamil/PowerGrid.git
cd PowerGrid
npm install
npm run install:all

cp backend/.env.example backend/.env   # then fill in the values below
npm run create-admin                    # creates the first admin account
npm run demo-data                       # optional: adds demo accounts and sample data
npm run dev                             # frontend on :5173, backend on :5000
```

`backend/.env` variables:

| Name | Value |
| --- | --- |
| `PORT` | `5000` |
| `NODE_ENV` | `development` |
| `MONGO_URI` | `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<dbname>` |
| `JWT_SECRET` | `replace_with_a_long_random_string` |
| `JWT_EXPIRE` | `7d` |
| `CLIENT_URL` | `http://localhost:5173` |
| `CLOUDINARY_CLOUD_NAME` | `your_cloud_name` |
| `CLOUDINARY_API_KEY` | `your_api_key` |
| `CLOUDINARY_API_SECRET` | `your_api_secret` |

`client/.env` (production only; leave empty for local development, where the Vite proxy is used):

| Name | Value |
| --- | --- |
| `VITE_API_URL` | `https://your-backend-url` |
