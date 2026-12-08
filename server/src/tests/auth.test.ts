import 'dotenv/config';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

// Tests that don't touch the database run without a real connection string or secret.
process.env.SUPABASE_URL ??= 'http://localhost:54321';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-role-key';
process.env.JWT_SECRET ??= 'test-secret-that-is-at-least-thirty-two-characters';

const { app } = await import('../app.js');
const { supabase } = await import('../config/supabase.js');
const { hashPassword, verifyPassword } = await import('../utils/password.js');
const { signAccessToken, verifyAccessToken } = await import('../utils/jwt.js');
const { loginSchema, signupSchema } = await import('../validators/auth-validators.js');

let baseUrl = '';
const server = app.listen(0);

before(() => {
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

function post(path: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('password hashing', () => {
  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('dice-roll-6');
    assert.match(hash, /^scrypt\$/);
    assert.equal(await verifyPassword('dice-roll-6', hash), true);
    assert.equal(await verifyPassword('dice-roll-5', hash), false);
  });

  it('salts every hash differently', async () => {
    assert.notEqual(await hashPassword('same'), await hashPassword('same'));
  });

  it('rejects malformed stored hashes', async () => {
    assert.equal(await verifyPassword('anything', 'not-a-hash'), false);
  });
});

describe('access tokens', () => {
  it('round-trips the user id', async () => {
    const token = await signAccessToken('user-123');
    assert.equal(await verifyAccessToken(token), 'user-123');
  });

  it('rejects tampered tokens', async () => {
    const token = await signAccessToken('user-123');
    assert.equal(await verifyAccessToken(`${token.slice(0, -2)}xx`), null);
    assert.equal(await verifyAccessToken('garbage'), null);
  });
});

describe('auth validators', () => {
  it('normalizes emails to lower case', () => {
    const { identifier } = loginSchema.parse({ identifier: '  Player@Ludo.GG ', password: 'x' });
    assert.deepEqual(identifier, { kind: 'email', value: 'player@ludo.gg' });
  });

  it('strips separators from phone numbers', () => {
    const { identifier } = loginSchema.parse({ identifier: '+91 98765-43210', password: 'x' });
    assert.deepEqual(identifier, { kind: 'phone', value: '+919876543210' });
  });

  it('rejects bad emails, bad phones, short names and short passwords', () => {
    assert.equal(loginSchema.safeParse({ identifier: 'player@', password: 'x' }).success, false);
    assert.equal(loginSchema.safeParse({ identifier: '12ab', password: 'x' }).success, false);
    assert.equal(signupSchema.safeParse({ name: ' a ', identifier: 'a@b.co', password: 'secret1' }).success, false);
    assert.equal(signupSchema.safeParse({ name: 'Priya', identifier: 'a@b.co', password: '123' }).success, false);
  });
});

describe('auth API without a database', () => {
  it('returns field errors for an invalid sign-up', async () => {
    const res = await post('/api/auth/signup', { name: '', identifier: 'nope', password: '1' });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: { fields: Record<string, string> } };
    assert.ok(body.error.fields.name);
    assert.ok(body.error.fields.identifier);
    assert.ok(body.error.fields.password);
  });

  it('rejects malformed JSON', async () => {
    const res = await post('/api/auth/login', '{"identifier":');
    assert.equal(res.status, 400);
  });

  it('requires a token for /me', async () => {
    assert.equal((await fetch(`${baseUrl}/api/auth/me`)).status, 401);
    const res = await fetch(`${baseUrl}/api/auth/me`, { headers: { authorization: 'Bearer garbage' } });
    assert.equal(res.status, 401);
  });

  it('returns 404 for unknown routes', async () => {
    assert.equal((await fetch(`${baseUrl}/api/nope`)).status, 404);
  });
});

// Hits the real database from .env. Run with: npm run test:db
describe('auth flow against the database', { skip: process.env.npm_lifecycle_event !== 'test:db' }, () => {
  const email = `test-${Date.now()}@ludo-arena.test`;
  const password = 'secret-dice-6';

  after(async () => {
    await supabase.from('users').delete().eq('email', email);
  });

  it('signs up, logs in and loads the current user', async () => {
    const signup = await post('/api/auth/signup', { name: 'Test Player', identifier: email, password });
    assert.equal(signup.status, 201);
    const created = (await signup.json()) as { user: { id: string; email: string }; token: string };
    assert.equal(created.user.email, email);
    assert.equal('password' in created.user, false);

    const login = await post('/api/auth/login', { identifier: email.toUpperCase(), password });
    assert.equal(login.status, 200);
    const { token } = (await login.json()) as { token: string };

    const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(me.status, 200);
    assert.equal(((await me.json()) as { user: { id: string } }).user.id, created.user.id);
  });

  it('rejects a duplicate sign-up and a wrong password', async () => {
    const duplicate = await post('/api/auth/signup', { name: 'Again', identifier: email, password });
    assert.equal(duplicate.status, 409);

    const wrong = await post('/api/auth/login', { identifier: email, password: 'wrong-password' });
    assert.equal(wrong.status, 401);
  });
});
