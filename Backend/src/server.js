import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import brandRoutes from './routes/brandRoutes.js';
import contentRoutes from './routes/contentRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import assignmentRoutes from './routes/assignmentRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import googleRoutes from './routes/googleRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import instagramRoutes from './routes/instagramRoutes.js';
import libraryRoutes from './routes/libraryRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import agencyRoutes from './routes/agencyRoutes.js';
import { ensureSuperAdmin } from './controllers/adminController.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('etag', false);
const PORT = process.env.PORT || 5000;

// Connect to MongoDB and seed Super Admin
connectDB().then(() => {
  ensureSuperAdmin();
});

// Resolve allowed client origins (Frontend, Admin, and custom URLs)
const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((url) => url.trim().replace(/\/$/, ''))
  : ['http://localhost:5173', 'http://localhost:5174'];

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or server-to-server)
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan('dev'));

// Static uploads serving
app.use('/uploads', express.static(path.resolve('public/uploads')));

// Ping-Pong
app.get('/ping',(req,res)=>{
  return res.status(200).json({
    status:"pong",
    service:"Delta Content Manager Backend API",
    timestamp:new Date().toISOString(),
    message:"Delta Content Manager Backend API is running",
  })
})

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'Delta Content Manager Backend API',
    timestamp: new Date().toISOString(),
  });
});

// REST API Routes matching Architecture Section 8 + Google APIs
app.use('/api/auth', authRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/calendars', calendarRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/google', googleRoutes);
app.use('/api/memberships', teamRoutes);
app.use('/api/instagram', instagramRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/agencies', agencyRoutes);

// 404 Handler
app.use((req, res, next) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err.stack || err.message);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
    error: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
});

const server = app.listen(PORT, () => {
  console.log(`[Delta Content Manager API] Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

export default app;
