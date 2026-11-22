import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * k6 Traffic Injection Script for HPA Autoscaling Demonstration
 *
 * Drives synthetic CPU load by calling /api/notes with cryptographic work cycles.
 * Simulates scaling backend pods from 2 to 6 replicas as CPU crosses 70%.
 */
export const options = {
  stages: [
    { duration: '30s', target: 5 },   // Ramp up baseline
    { duration: '1m', target: 20 },   // Spike traffic to induce > 70% CPU
    { duration: '2m', target: 35 },   // Hold peak traffic to observe HPA scaling to 6 replicas
    { duration: '1m', target: 5 },    // Scale down traffic
    { duration: '30s', target: 0 },   // Cooldown and observe scale-in back to 2 replicas
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'], // 95% of requests under 3s
    http_req_failed: ['rate<0.05'],    // Less than 5% errors
  },
};

const BASE_URL = __ENV.TARGET_URL || 'http://localhost';

export default function () {
  // 1. Health check probe
  const healthRes = http.get(`${BASE_URL}/api/proxy/search?q=javascript`);
  check(healthRes, {
    'Search proxy is status 200': (r) => r.status === 200,
  });

  // 2. CPU-intensive payload to trigger Horizontal Pod Autoscaler (PBKDF2 load)
  const payload = JSON.stringify({
    shelfEntryId: 'HPA_DEMO_BENCHMARK',
    type: 'reflection',
    content: 'Observing Horizontal Pod Autoscaler scaling under synthetic k6 load.',
    pageNumber: 101,
    work: 18000, // Heavy CPU work to cross 70% target
  });

  // Simulating an authenticated user token
  // Use mock or test token
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + (__ENV.AUTH_TOKEN || 'test-load-token'),
  };

  const noteRes = http.post(`${BASE_URL}/api/notes`, payload, { headers });
  check(noteRes, {
    'Notes endpoint handled': (r) => r.status === 201 || r.status === 401 || r.status === 200,
  });

  sleep(0.5);
}
