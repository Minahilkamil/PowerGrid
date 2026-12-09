import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import errorHandler from './middleware/error.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Route imports
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import consumerRoutes from './routes/consumer.routes.js';
import meterReadingRoutes from './routes/meterReading.routes.js';
import billRoutes from './routes/bill.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import complaintRoutes from './routes/complaint.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import connectionRequestRoutes from './routes/connectionRequest.routes.js';
import loadSheddingRoutes from './routes/loadShedding.routes.js';
import tariffRoutes from './routes/tariff.routes.js';
import employeeRoutes from './routes/employee.routes.js';
import { ensureDefaultTariffs } from './utils/tariff.js';
import supportTicketRoutes from './routes/supportTicket.routes.js';

const isProd = process.env.NODE_ENV === 'production';

// Fail fast on a weak/missing secret in production
if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  console.error('JWT_SECRET must be set and at least 32 characters in production.');
  process.exit(1);
}

// Connect to MongoDB
const dbReady = connectDB();
mongoose.connection.once('open', () => ensureDefaultTariffs().catch((e) => console.error('Could not create default tariffs:', e.message)));

const app = express();
app.use(async (req, res, next) => { try { await dbReady; next(); } catch (e) { next(e); } });
app.set('trust proxy', 1); // behind Render's proxy (correct client IPs for rate limiting)

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CLIENT_URL = comma-separated list of allowed frontend origins (e.g. your Vercel URL)
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || !isProd || allowedOrigins.includes(origin)) return cb(null, true);
      const err = new Error('Not allowed by CORS');
      err.statusCode = 403;
      cb(err);
    },
  })
);

// Brute-force protection on login / register / forgot-password
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many attempts, please try again later.' },
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Static folder
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/consumers', consumerRoutes);
app.use('/api/meter-readings', meterReadingRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/connection-requests', connectionRequestRoutes);
app.use('/api/load-shedding', loadSheddingRoutes);
app.use('/api/tariffs', tariffRoutes);
app.use('/api/employee', employeeRoutes);
app.use('/api/support-tickets', supportTicketRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Electricity Management API is running',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// Global error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
if (!process.env.VERCEL) app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

export default app;
