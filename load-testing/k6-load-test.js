import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = 'http://localhost';
const H = { 'Content-Type': 'application/json' };

export const options = {
  stages: [
    { duration: '1m', target: 10 },
    { duration: '3m', target: 20 },
    { duration: '2m', target: 0 },
  ],
};

export function setup() {
  const email = `load${Date.now()}@test.com`;
  const r = http.post(
    `${BASE}/api/auth/register`,
    JSON.stringify({ email, password: 'Passw0rd!', name: 'Load Tester' }),
    { headers: H }
  );
  if (r.status !== 201) throw new Error(`register failed: ${r.status} ${r.body}`);
  return { token: r.json('token') };
}

export default function (data) {
  const res = http.post(
    `${BASE}/api/notes`,
    JSON.stringify({ shelfEntryId: 'general', type: 'reflection', content: 'load test note', pageNumber: 10 }),
    { headers: { ...H, Authorization: `Bearer ${data.token}` } }
  );
  check(res, { 'status 201': (r) => r.status === 201 });
  sleep(0.2);
}
