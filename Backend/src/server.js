import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import mongoose from 'mongoose';

import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import brandRoutes from './routes/brandRoutes.js';
import contentRoutes from './routes/contentRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import assignmentRoutes from './routes/assignmentRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import googleRoutes from './routes/googleRoutes.js';
import instagramRoutes from './routes/instagramRoutes.js';
import libraryRoutes from './routes/libraryRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import trendsRoutes from './routes/trendsRoutes.js';
import { resumePendingBrandDeletions } from './controllers/brandController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
app.disable('x-powered-by');
app.set('etag', false);
app.set('trust proxy', process.env.TRUST_PROXY || 'loopback');
const PORT = process.env.PORT || 5000;

// Connect to MongoDB and resume any interrupted brand deletions
connectDB().then(() => {
  resumePendingBrandDeletions();
});

// Resolve allowed client origins (Frontend, Admin, and custom URLs)
const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((url) => url.trim().replace(/\/$/, ''))
  : ['http://localhost:5173', 'http://localhost:5174'];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cookieParser());
app.use(
  morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', {
    skip: (req) => req.path === '/ping' || req.path === '/health',
  })
);

// Lightweight gzip compression for JSON responses > 1KB
app.use((req, res, next) => {
  const acceptEncoding = req.headers['accept-encoding'] || '';
  if (!acceptEncoding.includes('gzip')) return next();

  const origJson = res.json.bind(res);
  res.json = (body) => {
    const jsonStr = JSON.stringify(body);
    if (!jsonStr || jsonStr.length < 1024) {
      return origJson(body);
    }
    zlib.gzip(Buffer.from(jsonStr), (err, compressed) => {
      if (err) return origJson(body);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.send(compressed);
    });
    return res;
  };
  next();
});

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// Welcome message
app.get('/', (req, res) => {
  res.status(200).send('Welcome to Delta Content Manager');
});

// Render & Uptime Health Routes
app.get('/ping', (req, res) => {
  res.status(200).send('pong');
});

app.get('/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? 'healthy' : 'degraded',
    service: 'Delta Content Manager Backend API',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/calendars', calendarRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/google', googleRoutes);
app.use('/api/instagram', instagramRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/trends', trendsRoutes);

// Global error handler (sanitized in production)
app.use((err, req, res, next) => {
  console.error('[Server Error]', err?.message || err);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    message:
      process.env.NODE_ENV === 'production' && status >= 500
        ? 'Internal Server Error'
        : err.message || 'Internal Server Error',
  });
});

let serverInstance = null;

if (process.env.NODE_ENV !== 'test') {
  serverInstance = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

async function gracefulShutdown(signal) {
  console.log(`\n[Server] Received ${signal}. Shutting down cleanly...`);
  try {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
    process.exit(0);
  } catch (err) {
    console.error('[Server Shutdown Error]', err);
    process.exit(1);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export default app;
