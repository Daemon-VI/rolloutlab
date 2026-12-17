import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { AuditEntry } from '../src/models/AuditEntry.js';
import { Flag } from '../src/models/Flag.js';
import { User } from '../src/models/User.js';
import { upsertAdmin } from '../src/services/authService.js';

const ADMIN = { email: 'admin@example.com', password: 'correct-password' };
const jwtSecret = 'test-secret-that-is-long-enough-123';
const app = createApp({ jwtSecret });
let mongo: MongoMemoryReplSet;
let token: string;

const asAdmin = (method: 'get' | 'post' | 'patch' | 'delete', url: string) =>
  request(app)[method](url).set('Authorization', `Bearer ${token}`);
const createFlag = (overrides = {}) =>
  asAdmin('post', '/api/flags').send({ key: 'new-checkout', name: 'New checkout', ...overrides });

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDb(mongo.getUri('test'));
  await upsertAdmin(ADMIN.email, ADMIN.password);
  token = (await request(app).post('/api/auth/login').send(ADMIN)).body.token;
});

beforeEach(async () => {
  await Promise.all([Flag.deleteMany(), AuditEntry.deleteMany()]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe('sign-in', () => {
  it('issues two-hour sessions and rejects legacy tokens', async () => {
    const claims = jwt.verify(token, jwtSecret) as jwt.JwtPayload;
    expect(claims.exp! - claims.iat!).toBe(7200);
    const legacy = jwt.sign({}, jwtSecret, { subject: ADMIN.email, expiresIn: '8h' });
    await request(app).get('/api/flags').set('Authorization', `Bearer ${legacy}`).expect(401);
  });

  it('revokes sessions on password reset, deletion and account recreation', async () => {
    const email = 'second@example.com';
    const signIn = async (password: string) => {
      const res = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
      return res.body.token as string;
    };
    const flags = (session: string) =>
      request(app).get('/api/flags').set('Authorization', `Bearer ${session}`);

    await upsertAdmin(email, ADMIN.password);
    await User.updateOne({ email }, { $unset: { tokenVersion: 1 } });
    const original = await signIn(ADMIN.password);
    expect(jwt.decode(original)).toMatchObject({ tokenVersion: 0 });
    await flags(original).expect(200);

    await upsertAdmin(email, 'replacement-password');
    await flags(original).expect(401);
    const fresh = await signIn('replacement-password');
    expect(jwt.decode(fresh)).toMatchObject({ tokenVersion: 1 });
    await flags(fresh).expect(200);
    await User.deleteOne({ email });
    await flags(fresh).expect(401);
    await upsertAdmin(email, ADMIN.password);
    await flags(fresh).expect(401);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ ...ADMIN, password: 'nope' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'who@example.com', password: 'nope' });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it.each([
    ['get', '/api/flags'],
    ['post', '/api/flags'],
    ['get', '/api/flags/new-checkout'],
    ['patch', '/api/flags/new-checkout'],
    ['delete', '/api/flags/new-checkout'],
    ['get', '/api/flags/new-checkout/history'],
    ['post', '/api/simulate'],
  ] as const)('requires a valid token for %s %s', async (method, url) => {
    expect((await request(app)[method](url)).status).toBe(401);
    expect((await request(app)[method](url).set('Authorization', 'Bearer fake')).status).toBe(401);
  });

  it('ignores a faked client address when no proxy is trusted', () => {
    expect(app.get('trust proxy')).toBe(0);
  });
});

describe('managing flags', () => {
  it('creates a flag that is off by default', async () => {
    const res = await createFlag();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ enabled: false, rolloutPercentage: 0, version: 1 });
  });

  it('rejects a duplicate key and leaves no audit entry behind', async () => {
    await createFlag();
    expect((await createFlag()).status).toBe(409);
    expect(await AuditEntry.countDocuments()).toBe(1);
  });

  it('names the invalid fields', async () => {
    const res = await createFlag({ key: 'Bad Key', rolloutPercentage: 101 });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.map((f: { field: string }) => f.field)).toEqual(['key', 'rolloutPercentage']);
  });

  it('records before and after values when a flag changes', async () => {
    await createFlag();
    await asAdmin('patch', '/api/flags/new-checkout').send({ version: 1, rolloutPercentage: 10 });
    const [latest] = (await asAdmin('get', '/api/flags/new-checkout/history')).body;
    expect(latest).toMatchObject({
      action: 'updated',
      actor: ADMIN.email,
      changes: [{ field: 'rolloutPercentage', before: 0, after: 10 }],
    });
  });

  it('accepts only one of two simultaneous edits', async () => {
    await createFlag();
    const edit = (rolloutPercentage: number) =>
      asAdmin('patch', '/api/flags/new-checkout').send({ version: 1, rolloutPercentage });
    const results = await Promise.all([edit(20), edit(30)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await AuditEntry.countDocuments({ action: 'updated' })).toBe(1);
  });

  it('undoes the change if its audit entry cannot be saved', async () => {
    await createFlag();
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    vi.spyOn(AuditEntry, 'create').mockRejectedValueOnce(new Error('disk full'));
    const res = await asAdmin('patch', '/api/flags/new-checkout').send({ version: 1, enabled: true });
    expect(res.status).toBe(500);
    expect((await Flag.findOne({ key: 'new-checkout' }))?.enabled).toBe(false);
  });

  it('refuses to delete a flag that changed since it was opened', async () => {
    await createFlag();
    await asAdmin('patch', '/api/flags/new-checkout').send({ version: 1, enabled: true });
    expect((await asAdmin('delete', '/api/flags/new-checkout?version=1')).status).toBe(409);
    expect((await asAdmin('delete', '/api/flags/new-checkout')).status).toBe(400);
    expect(await Flag.countDocuments()).toBe(1);
  });

  it('deletes a flag but keeps its history', async () => {
    await createFlag();
    expect((await asAdmin('delete', '/api/flags/new-checkout?version=1')).status).toBe(204);
    expect((await asAdmin('get', '/api/flags/new-checkout')).status).toBe(404);
    expect((await asAdmin('get', '/api/flags/new-checkout/history')).body).toHaveLength(2);
  });
});

describe('evaluating flags', () => {
  it('returns only the public fields without sign-in', async () => {
    await createFlag({ enabled: true, allowlist: ['priya'] });
    const res = await request(app).post('/api/evaluate').send({ flagKey: 'new-checkout', userId: 'priya' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ flagKey: 'new-checkout', userId: 'priya', enabled: true });
  });

  it('returns 404 for an unknown flag and 400 for malformed JSON', async () => {
    const unknown = await request(app).post('/api/evaluate').send({ flagKey: 'missing', userId: 'priya' });
    const malformed = await request(app).post('/api/evaluate').type('json').send('{oops');
    expect([unknown.status, malformed.status]).toEqual([404, 400]);
  });

  it('simulates unsaved settings', async () => {
    const res = await asAdmin('post', '/api/simulate').send({
      flag: { key: 'draft', enabled: true, rolloutPercentage: 100, allowlist: [] },
      userIds: ['a', 'b'],
    });
    expect(res.body.map((d: { reason: string }) => d.reason)).toEqual(['IN_ROLLOUT', 'IN_ROLLOUT']);
  });
});
