import test from 'node:test';
import assert from 'node:assert/strict';
import register from '../.pi/agent/extensions/sol-luna-router.ts';

async function notice(result, available = true) {
  const handlers = {};
  const messages = [];
  register({ registerVirtualModel() {}, on: (name, fn) => { handlers[name] = fn; }, events: { on() {} } });
  const message = { role: 'assistant', provider: 'openai-codex', model: 'gpt-6.1-terra', stopReason: 'stop', content: [{ type: 'text', text: 'Работа не завершена.' }] };
  const ctx = { model: { provider: 'local', id: 'auto' }, modelRegistry: {
    findOfType: () => available ? {} : undefined,
    classify: async () => { if (result instanceof Error) throw result; return result; },
  }, ui: { notify: (text) => messages.push(text) } };
  const event = { outcome: 'completed', message, toolResults: [], entries: [], context: { pendingMessages: [], contextMessages: [{ role: 'user', content: 'Реализуй метод' }, message] } };
  const action = await handlers.turn_end(event, ctx);
  return { action, message: messages[0] };
}

test('explains unavailable classifier, provider error and low confidence without exposing secrets', async () => {
  assert.match((await notice(undefined, false)).message, /Jev не найден/);
  assert.match((await notice({ stopReason: 'error', errorMessage: 'API error (401): secret-token' })).message, /HTTP 401/);
  assert.doesNotMatch((await notice({ stopReason: 'error', errorMessage: 'API error (401): secret-token' })).message, /secret-token/);
  assert.match((await notice({ stopReason: 'stop', answers: { recovery: { type: 'choice', choice: 'handoff', probabilities: { handoff: 0.6 } } } })).message, /60%.*85%/);
  assert.deepEqual(await notice({ stopReason: 'stop', answers: { recovery: { type: 'choice', choice: 'done', probabilities: { done: 0.8 } } } }), { action: undefined, message: undefined });
  assert.match((await notice(new Error('secret-token'))).message, /ошибка/);
});

test('quota remains visible when an expired cache entry is invalidated during refresh', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 1_000_000 });
  const handlers = {}, events = {};
  let status, queries = 0;
  const session = { getSessionId: () => 'session' };
  const ctx = { model: { provider: 'local', id: 'auto' }, hasUI: true, mode: 'tui', sessionManager: session,
    ui: { setStatus: (_key, value) => { status = value; } } };
  register({ registerVirtualModel() {}, on: (name, fn) => { handlers[name] = fn; }, events: {
    on: (name, fn) => { events[name] = fn; },
    emit: (_name, request) => {
      if (++queries === 2) events['usage:changed:v1']({ session, sessionId: 'session', providerId: 'openai-codex', reason: 'invalidated' });
      request.respond({ status: 'ready', providerId: 'openai-codex', expiresAt: Date.now() + 300_000,
        report: { providerId: 'openai-codex', semantics: { kind: 'consumer-subscription' },
          buckets: [{ groupId: 'codex', unit: 'percent', windowMinutes: 300, remaining: queries === 1 ? 80 : 79 }] } });
    },
  } });
  t.after(() => handlers.session_shutdown());
  handlers.session_start({}, ctx);
  t.mock.timers.tick(1);
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  assert.match(status, /80%/);
  t.mock.timers.tick(300_000);
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  assert.equal(status, 'Codex quota: unavailable');
  t.mock.timers.tick(3_000);
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  assert.match(status, /79%/);
});

test('a confident handoff still continues and a confident completed answer stays silent', async () => {
  const result = (choice) => ({ stopReason: 'stop', answers: { recovery: { type: 'choice', choice, probabilities: { [choice]: 0.99 } } } });
  assert.equal((await notice(result('handoff'))).action.continue, true);
  assert.deepEqual(await notice(result('done')), { action: undefined, message: undefined });
});
