const client = require('prom-client');

// Initialize default recommended Prometheus metrics (CPU, Memory, Event Loop, GC)
const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'library_stuff_' });

// Custom Application Metrics
const httpRequestsTotal = new client.Counter({
  name: 'library_stuff_http_requests_total',
  help: 'Total number of HTTP requests handled',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'library_stuff_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

const cacheHitsTotal = new client.Counter({
  name: 'library_stuff_cache_hits_total',
  help: 'Total number of proxy cache hits',
  registers: [register],
});

const cacheMissesTotal = new client.Counter({
  name: 'library_stuff_cache_misses_total',
  help: 'Total number of proxy cache misses',
  registers: [register],
});

const cpuWorkIterationsTotal = new client.Counter({
  name: 'library_stuff_cpu_work_iterations_total',
  help: 'Total CPU work cycles triggered for HPA autoscaling testing',
  registers: [register],
});

module.exports = {
  register,
  httpRequestsTotal,
  httpRequestDurationSeconds,
  cacheHitsTotal,
  cacheMissesTotal,
  cpuWorkIterationsTotal,
};
