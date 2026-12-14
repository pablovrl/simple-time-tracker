import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getDrizzleToken } from '@nestjs/drizzle';
import { ExpressAdapter } from '@nestjs/platform-express';
import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { tasks, timeEntries, users } from '../dist/database/schema.js';
import { SessionGuard } from '../dist/auth/session.guard.js';
import { SessionsService, sessionCookieName } from '../dist/auth/sessions.service.js';
import { TimeEntriesController } from '../dist/time-entries/time-entries.controller.js';
import { TimeEntriesService } from '../dist/time-entries/time-entries.service.js';

const connectionString = process.env.TEST_DATABASE_URL;
assert.ok(connectionString, 'Run npm run test:api to start the test database');
const db = drizzle(connectionString);
const origin = 'https://time-tracker.test';
let app;
let apiUrl;

before(async () => {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)) });
  process.env.FRONTEND_URL = origin;

  class TimerTestModule {}
  Module({
    controllers: [TimeEntriesController],
    providers: [
      { provide: getDrizzleToken(), useValue: db },
      SessionGuard,
      SessionsService,
      TimeEntriesService,
    ],
  })(TimerTestModule);

  app = await NestFactory.create(TimerTestModule, new ExpressAdapter(), {
    logger: false,
    abortOnError: false,
  });
  await app.listen(0, '127.0.0.1');
  apiUrl = await app.getUrl();
});

after(async () => {
  try {
    await app?.close();
  } finally {
    await db.$client.end();
  }
});

async function createAccount() {
  const [user] = await db.insert(users).values({
    name: 'Test User',
    email: `${randomUUID()}@example.test`,
  }).returning();
  const [task] = await db.insert(tasks).values({
    userId: user.id,
    title: 'coding',
    client: 'test client',
    hourlyRate: '24000',
    currency: 'CLP',
  }).returning();
  const { token } = await app.get(SessionsService).create(user.id);
  return { user, task, cookie: `${sessionCookieName()}=${token}` };
}

async function request(account, method, path, body) {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      Cookie: account.cookie,
      Origin: origin,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

test('starts, reads and stops a timer, then includes it in the history', async (t) => {
  const account = await createAccount();
  const startedAt = new Date();
  t.mock.timers.enable({ apis: ['Date'], now: startedAt });

  const start = await request(account, 'POST', '/timer/start', { taskId: account.task.id });
  assert.equal(start.status, 201);
  const entry = start.body.timeEntry;
  assert.equal(entry.taskId, account.task.id);
  assert.equal(entry.startedAt, startedAt.toISOString());
  assert.equal(entry.endedAt, null);
  assert.equal(entry.amount, null);

  const active = await request(account, 'GET', '/timer');
  assert.equal(active.status, 200);
  assert.equal(active.body.timeEntry.id, entry.id);

  t.mock.timers.tick(30 * 60 * 1000);
  const stop = await request(account, 'POST', '/timer/stop');
  assert.equal(stop.status, 200);
  const stopped = stop.body.timeEntry;
  assert.equal(stopped.id, entry.id);
  assert.equal(Date.parse(stopped.endedAt) - Date.parse(stopped.startedAt), 30 * 60 * 1000);
  assert.equal(stopped.amount, '12000.000000');

  assert.deepEqual(await request(account, 'GET', '/timer'), {
    status: 200,
    body: { timeEntry: null },
  });
  const history = await request(account, 'GET', '/time-entries?status=completed');
  assert.equal(history.status, 200);
  assert.equal(history.body.timeEntries.length, 1);
  assert.equal(history.body.timeEntries[0].id, stopped.id);
  assert.equal(history.body.timeEntries[0].amount, stopped.amount);
});

test('allows only one active timer when the same user starts twice concurrently', async () => {
  const account = await createAccount();
  const results = await Promise.all([
    request(account, 'POST', '/timer/start', { taskId: account.task.id }),
    request(account, 'POST', '/timer/start', { taskId: account.task.id }),
  ]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409]);
  const created = results.find(({ status }) => status === 201);
  const rows = await db.select({ id: timeEntries.id }).from(timeEntries)
    .where(and(eq(timeEntries.userId, account.user.id), isNull(timeEntries.endedAt)));
  assert.deepEqual(rows, [{ id: created.body.timeEntry.id }]);
});

test('keeps tasks, active timers and history isolated between users', async () => {
  const owner = await createAccount();
  const other = await createAccount();
  const foreignStart = await request(other, 'POST', '/timer/start', { taskId: owner.task.id });
  assert.equal(foreignStart.status, 404);

  const start = await request(owner, 'POST', '/timer/start', { taskId: owner.task.id });
  assert.equal(start.status, 201);
  assert.deepEqual(await request(other, 'GET', '/timer'), {
    status: 200,
    body: { timeEntry: null },
  });
  assert.equal((await request(owner, 'POST', '/timer/stop')).status, 200);

  const history = await request(other, 'GET', '/time-entries');
  assert.equal(history.status, 200);
  assert.deepEqual(history.body.timeEntries, []);
  const path = `/time-entries/${start.body.timeEntry.id}`;
  assert.equal((await request(other, 'PATCH', path, { description: 'changed' })).status, 404);
  assert.equal((await request(other, 'DELETE', path)).status, 404);

  const ownerHistory = await request(owner, 'GET', '/time-entries');
  assert.equal(ownerHistory.status, 200);
  assert.equal(ownerHistory.body.timeEntries.length, 1);
  assert.equal(ownerHistory.body.timeEntries[0].id, start.body.timeEntry.id);
  assert.equal(ownerHistory.body.timeEntries[0].description, null);
});
