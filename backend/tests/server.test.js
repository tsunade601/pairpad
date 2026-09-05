process.env.JWT_SECRET = 'secret';
process.env.PORT = '0';
jest.mock('../src/config/db', () => jest.fn().mockResolvedValue(true));

const request = require('supertest');
const app = require('../src/server');

describe('Server', () => {
  it('health check', async () => {
    const response = await request(app).get('/health').set('x-request-id', 'health-check-1').expect(200);
    expect(response.headers['x-request-id']).toBe('health-check-1');
    expect(response.body.status).toBe('ok');
  });
  it('ready check', async () => {
    await request(app).get('/ready').expect(503);
  });
  it('metrics check', async () => {
    process.env.METRICS_TOKEN = 'token123';
    await request(app).get('/metrics').set('x-metrics-token', 'token123').expect(200);
  });

  it('replaces unsafe request IDs and echoes the safe generated ID', async () => {
    const response = await request(app).get('/health').set('x-request-id', 'x'.repeat(129)).expect(200);
    expect(response.headers['x-request-id']).toMatch(/^[A-Za-z0-9-]{36}$/);
  });
  afterAll(async () => {
    if (app && app.close) {
      await app.close();
    }
  });
});
