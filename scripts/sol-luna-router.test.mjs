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

test('a confident handoff still continues and a confident completed answer stays silent', async () => {
  const result = (choice) => ({ stopReason: 'stop', answers: { recovery: { type: 'choice', choice, probabilities: { [choice]: 0.99 } } } });
  assert.equal((await notice(result('handoff'))).action.continue, true);
  assert.deepEqual(await notice(result('done')), { action: undefined, message: undefined });
});
