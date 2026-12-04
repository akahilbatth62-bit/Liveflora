// Production mode: the API server also serves the built React app.
// These tests build a tiny fake client/dist if no real build exists.
const fs = require('fs');
const path = require('path');
const request = require('supertest');

const dist = path.join(__dirname, '..', '..', 'client', 'dist');
const indexFile = path.join(dist, 'index.html');
let createdFakeBuild = false;
let app;

beforeAll(() => {
  if (!fs.existsSync(indexFile)) {
    fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
    fs.writeFileSync(indexFile, '<!doctype html><div id="root"></div>');
    createdFakeBuild = true;
  }
  process.env.SERVE_CLIENT = 'true';
  jest.isolateModules(() => {
    app = require('../src/app');
  });
});

afterAll(async () => {
  delete process.env.SERVE_CLIENT;
  if (createdFakeBuild) fs.rmSync(dist, { recursive: true, force: true });
  await require('../src/db').prisma.$disconnect();
});

describe('Serving the built frontend', () => {
  it('serves index.html for client-side routes like /shop (SPA fallback)', async () => {
    const res = await request(app).get('/orders/42');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toContain('<div id="root">');
  });

  it('keeps unknown /api routes as JSON 404s', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/not found/);
  });

  it('returns 404 (not index.html) for a missing asset file', async () => {
    const res = await request(app).get('/assets/missing-file.js');
    expect(res.status).toBe(404);
  });
});
