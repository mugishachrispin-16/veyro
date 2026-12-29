const { getApp, loginAs, authRequest } = require('./helpers');
const request = require('supertest');

let app;
let auth;

beforeAll(async () => {
  app = getApp();
  // One login keeps us well below the login rate limiter.
  auth = await loginAs('staff@mizero.com', 'password123');
});

describe('🌐 Auth — language preference', () => {
  test('exposes the language on login and /auth/me', async () => {
    expect(['en', 'fr']).toContain(auth.user.language);

    const res = await authRequest('get', '/api/auth/me', auth);
    expect(res.status).toBe(200);
    expect(['en', 'fr']).toContain(res.body.user.language);
  });

  test('saves the language and returns it on the next request', async () => {
    const save = await authRequest('put', '/api/auth/language', auth).send({ language: 'fr' });
    expect(save.status).toBe(200);
    expect(save.body.language).toBe('fr');

    const me = await authRequest('get', '/api/auth/me', auth);
    expect(me.body.user.language).toBe('fr');

    // Restore English so other suites and the demo data stay predictable.
    const reset = await authRequest('put', '/api/auth/language', auth).send({ language: 'en' });
    expect(reset.status).toBe(200);
  });

  test('rejects an unsupported language', async () => {
    const res = await authRequest('put', '/api/auth/language', auth).send({ language: 'de' });
    expect(res.status).toBe(400);
  });

  test('requires authentication', async () => {
    // Unauthenticated mutations are refused by the CSRF guard or by auth.
    const res = await request(app).put('/api/auth/language').send({ language: 'fr' });
    expect([401, 403]).toContain(res.status);
  });
});
