const express = require('express');
const cors = require('cors');
const { register, httpRequestsTotal, httpRequestDurationSeconds } = require('./metrics');
const { router: authRouter } = require('./routes/auth');
const shelfRouter = require('./routes/shelf');
const notesRouter = require('./routes/notes');
const proxyRouter = require('./routes/proxy');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Prometheus Metrics Middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.baseUrl || req.path || 'unknown';
    httpRequestsTotal.inc({ method: req.method, route, status_code: res.statusCode });
    httpRequestDurationSeconds.observe({ method: req.method, route, status_code: res.statusCode }, duration);
  });
  next();
});

// Health & Readiness Probes (Kubernetes)
app.get('/healthz', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/readyz', (req, res) => {
  res.status(200).json({ ready: true, storage: process.env.STORAGE || 'memory' });
});

// Prometheus Scrape Endpoint
app.get('/metrics', async (req, res) => {
  res.setHeader('Content-Type', register.contentType);
  res.send(await register.metrics());
});

// Routes
app.use('/api/auth', authRouter);
app.use('/api/shelf', shelfRouter);
app.use('/api/notes', notesRouter);
app.use('/api/proxy', proxyRouter);
app.use('/api', proxyRouter); // Supports direct /api/search and /api/trending

// Root fallback
app.get('/', (req, res) => {
  res.json({
    service: 'The Library Stuff API',
    status: 'running',
    storage: process.env.STORAGE || 'memory',
    docs: {
      health: '/healthz',
      ready: '/readyz',
      metrics: '/metrics',
    },
  });
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[API Server] Running on http://0.0.0.0:${PORT}`);
    console.log(`[API Server] Storage backend: ${process.env.STORAGE || 'memory'}`);
  });
}

module.exports = app;
