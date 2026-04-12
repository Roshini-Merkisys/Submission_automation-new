require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customers');
const clientRoutes = require('./routes/clients');
const automationRoutes = require('./routes/automations');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 5000;
const ENV = process.env.NODE_ENV || 'development';

// ─── CORS ─────────────────────────────────────────────────────────────────────
const corsOptions = {
    origin(origin, callback) {
        // Always allow requests with no origin (Postman, curl, mobile apps)
        if (!origin) return callback(null, true);

        if (ENV === 'development') {
            // In dev: allow ANY localhost / 127.0.0.1 origin regardless of port.
            // This covers Vite (random ports like 54511), Live Server (5500),
            // serve (8000), create-react-app (3000), etc.
            const isLocalhost =
                origin.startsWith('http://localhost:') ||
                origin.startsWith('http://127.0.0.1:') ||
                origin === 'http://localhost' ||
                origin === 'http://127.0.0.1';

            return callback(null, isLocalhost);
        }

        // In production: only allow the explicit FRONTEND_URL from .env
        const allowed = (process.env.FRONTEND_URL || '').split(',').map(s => s.trim()).filter(Boolean);
        callback(null, allowed.includes(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['Authorization'],
    optionsSuccessStatus: 200,
};

// Preflight — MUST be first, before every other middleware and route
app.options('*', cors(corsOptions));
app.use(cors(corsOptions));

// ─── BODY PARSERS ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ─── ROUTES ───────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/automations', automationRoutes);
app.use('/api/admin', adminRoutes);       // admin-only, enforced server-side

// ─── HEALTH CHECK ─────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
    res.json({
        success: true,
        message: 'Customer Portal API is running.',
        timestamp: new Date(),
    });
});

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route ${req.method} ${req.path} not found.`,
    });
});

// ─── GLOBAL ERROR HANDLER ─────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
    console.error('Unhandled error:', err.message);
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'File too large. Max 10 MB allowed.' });
    }
    res.status(500).json({ success: false, message: err.message || 'Internal server error.' });
});

// ─── START ────────────────────────────────────────────────────────────────────
const startServer = (port) => {
    const server = app.listen(port, () => {
        console.log(`\n🚀  Server     → http://localhost:${port}`);
        console.log(`🏥  Health     → http://localhost:${port}/api/health`);
        if (ENV === 'development') {
            console.log(`✅  CORS       → ALL localhost origins allowed (development mode)`);
        } else {
            console.log(`✅  CORS       → ${process.env.FRONTEND_URL || '(no FRONTEND_URL set)'}`);
        }
        console.log('');
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.warn(`⚠️  Port ${port} is already in use — trying ${port + 1}...`);
            server.close();
            startServer(port + 1);   // try the next port automatically
        } else {
            console.error('❌  Server error:', err.message);
            process.exit(1);
        }
    });
};

startServer(PORT);

// ─── GRACEFUL SHUTDOWN ────────────────────────────────────────────────────────
// Catches Ctrl+C and nodemon restarts so the port is released cleanly.
process.on('SIGTERM', () => { console.log('\n👋  SIGTERM received — shutting down.'); process.exit(0); });
process.on('SIGINT', () => { console.log('\n👋  SIGINT received  — shutting down.'); process.exit(0); });
