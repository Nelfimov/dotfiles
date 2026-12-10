import test from 'node:test';
import assert from 'node:assert/strict';
import register from '../.pi/agent/extensions/sol-luna-router.ts';

async function notice(result, available = true, text = 'Статус: не завершено — нужна помощь с решением.\nНе смог завершить работу.') {
  const handlers = {};
  const messages = [];
  register({ registerEntryRenderer() {}, registerVirtualModel() {}, on: (name, fn) => { handlers[name] = fn; }, events: { on() {} } });
  const message = { role: 'assistant', provider: 'openai-codex', model: 'gpt-6.1-terra', stopReason: 'stop', content: [{ type: 'text', text }] };
  const ctx = { model: { provider: 'local', id: 'auto' }, modelRegistry: {
    findOfType: () => available ? {} : undefined,
    classify: async () => { if (result instanceof Error) throw result; return result; },
  }, ui: { notify: (text) => messages.push(text) } };
  const event = { outcome: 'completed', message, toolResults: [], entries: [], context: { pendingMessages: [], contextMessages: [{ role: 'user', content: 'Реализуй метод' }, message] } };
  const action = await handlers.turn_end(event, ctx);
  return { action, message: messages[0] };
}

test('routes model and reasoning together, falling back to Terra low on uncertainty', async () => {
  let router;
  register({ registerEntryRenderer() {}, appendEntry() {}, registerVirtualModel: (value) => { router = value; }, on() {}, events: { on() {} } });
  const request = { reason: 'user', messages: [{ role: 'user', content: 'Реализуй метод.' }] };
  const ctx = { modelRegistry: { find: (provider, id) => ({ provider, id }), findOfType: () => ({}) } };
  const choice = (value, probability) => ({ type: 'choice', choice: value, probabilities: { [value]: probability } });
  for (const [model, reasoning, id, effort] of [
    ['luna', 'low', 'gpt-6-luna', 'low'], ['luna', 'medium', 'gpt-6-luna', 'medium'],
    ['terra', 'low', 'gpt-6.1-terra', 'low'], ['terra', 'medium', 'gpt-6.1-terra', 'medium'],
    ['sol', 'low', 'gpt-6.2-sol', 'low'], ['sol', 'medium', 'gpt-6.2-sol', 'medium'],
  ]) {
    ctx.modelRegistry.classify = async () => ({ stopReason: 'stop', answers: { route: choice(model, 0.9), reasoning: choice(reasoning, 0.9) } });
    const result = await router.route(request, ctx);
    assert.equal(result.model.id, id);
    assert.equal(result.thinkingLevel, effort);
    assert.deepEqual(await router.route({ ...request, reason: 'continuation', previous: result }, ctx), result);
    assert.deepEqual(await router.route({ ...request, reason: 'retry', failed: result }, ctx), result);
  }
  for (const [result, id, effort] of [
    [{ stopReason: 'stop', answers: { route: choice('sol', 0.75), reasoning: choice('medium', 0.75) } }, 'gpt-6.2-sol', 'medium'],
    [{ stopReason: 'stop', answers: { route: choice('sol', 0.76), reasoning: choice('medium', 0.56) } }, 'gpt-6.2-sol', 'low'],
    [{ stopReason: 'stop', answers: { route: choice('sol', 0.99), reasoning: choice('medium', 0.749) } }, 'gpt-6.2-sol', 'low'],
    [{ stopReason: 'stop', answers: { route: choice('sol', 0.99) } }, 'gpt-6.2-sol', 'low'],
  ]) {
    ctx.modelRegistry.classify = async () => result;
    assert.deepEqual(await router.route(request, ctx), { model: { provider: 'openai-codex', id }, thinkingLevel: effort });
  }
  for (const result of [
    { stopReason: 'stop', answers: { route: choice('sol', 0.749), reasoning: choice('medium', 0.99) } },
    { stopReason: 'stop', answers: { route: choice('sol', 1.1), reasoning: choice('medium', 0.99) } },
    { stopReason: 'error', answers: {} },
    new Error('offline'),
  ]) {
    ctx.modelRegistry.classify = async () => { if (result instanceof Error) throw result; return result; };
    assert.deepEqual(await router.route(request, ctx), { model: { provider: 'openai-codex', id: 'gpt-6.1-terra' }, thinkingLevel: 'low' });
  }
});

test('shows Jev choices before dispatch, including fallback reason', async () => {
  let router, entry;
  register({ registerEntryRenderer() {}, appendEntry: (_type, data) => { entry = data; }, registerVirtualModel: (value) => { router = value; }, on() {}, events: { on() {} } });
  const ctx = { hasUI: true, ui: {}, modelRegistry: {
    find: (provider, id) => ({ provider, id }), findOfType: () => ({}),
    classify: async () => ({ stopReason: 'stop', answers: {
      route: { type: 'choice', choice: 'sol', probabilities: { sol: 0.76 } },
      reasoning: { type: 'choice', choice: 'medium', probabilities: { medium: 0.56 } },
    } }),
  } };
  await router.route({ reason: 'user', messages: [{ role: 'user', content: 'Тест' }] }, ctx);
  assert.match(entry.text, /gpt-6.2-sol low.*sol 76%.*medium 56%.*low/);
});

test('reports model, classification and total token usage once the request settles', async () => {
  const handlers = {}, entries = [];
  let router;
  register({ registerEntryRenderer() {}, registerVirtualModel: (value) => { router = value; },
    appendEntry: (type, data) => entries.push({ type, data }), on: (name, fn) => { handlers[name] = fn; }, events: { on() {} } });
  const choice = (value) => ({ type: 'choice', choice: value, probabilities: { [value]: 0.9 } });
  const branch = [{ type: 'message', message: { role: 'user', content: 'Тест' } },
    ...[1, 2].map(() => ({ type: 'message', message: { role: 'assistant', provider: 'openai-codex', model: 'gpt-6-luna', thinkingLevel: 'low', usage: { input: 10, output: 3, cacheRead: 7 } } }))];
  const ctx = { model: { provider: 'local', id: 'auto' }, sessionManager: { getBranch: () => branch },
    modelRegistry: { find: (provider, id) => ({ provider, id }), findOfType: () => ({}),
      classify: async () => ({ stopReason: 'stop', answers: { route: choice('luna'), reasoning: choice('low') } }) } };
  await router.route({ reason: 'user', messages: [{ role: 'user', content: 'Тест' }] }, ctx);
  handlers.agent_settled({ aborted: false }, ctx);
  assert.match(entries[0].data.text, /gpt-6-luna low.*luna 90%/);
  assert.match(entries.at(-1).data.text, /gpt-6-luna low.*luna 90%.*вход 20, кэш 14, выход 6/);
});

test('explains unavailable classifier, provider error and low confidence without exposing secrets', async () => {
  assert.match((await notice(undefined, false)).message, /Jev не найден/);
  assert.match((await notice({ stopReason: 'error', errorMessage: 'API error (401): secret-token' })).message, /HTTP 401/);
  assert.doesNotMatch((await notice({ stopReason: 'error', errorMessage: 'API error (401): secret-token' })).message, /secret-token/);
  assert.match((await notice({ stopReason: 'stop', answers: { recovery: { type: 'choice', choice: 'handoff', probabilities: { handoff: 0.749 } } } })).message, /74%.*75%/);
  assert.equal((await notice({ stopReason: 'stop', answers: { recovery: { type: 'choice', choice: 'handoff', probabilities: { handoff: 0.75 } } } })).action.continue, true);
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
  register({ registerEntryRenderer() {}, registerVirtualModel() {}, on: (name, fn) => { handlers[name] = fn; }, events: {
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

test('review handoff blocks write-capable tools but allows reading', async () => {
  const result = { stopReason: 'stop', answers: { recovery: { type: 'choice', choice: 'review', probabilities: { review: 0.99 } } } };
  const review = (await notice(result, true, 'Статус: не завершено — требуется решение пользователя.\nНужно выбрать приоритет требований.')).action.entries.at(-1);
  assert.deepEqual(await notice(result, true, 'Работа не завершена.'), { action: undefined, message: undefined });
  let router;
  const handlers = {};
  register({ registerEntryRenderer() {}, registerVirtualModel: (value) => { router = value; }, on: (name, fn) => { handlers[name] = fn; }, events: { on() {} } });
  const ctx = { modelRegistry: { find: (provider, id) => ({ provider, id }) },
    sessionManager: { getBranch: () => [review] } };
  const selected = await router.route({ reason: 'continuation', messages: [{ role: 'user', content: review.content }],
    previous: { model: { provider: 'openai-codex', id: 'gpt-6.1-terra' }, thinkingLevel: 'low' } }, ctx);
  assert.equal(selected.model.id, 'gpt-6.2-sol');
  assert.equal(handlers.tool_call({ toolName: 'read' }, ctx), undefined);
  assert.equal(handlers.tool_call({ toolName: 'bash' }, ctx).block, true);
  assert.equal(handlers.tool_call({ toolName: 'edit' }, ctx).block, true);
});

test('a confident handoff continues on Sol and a completed answer stays silent', async () => {
  const result = (choice) => ({ stopReason: 'stop', answers: { recovery: { type: 'choice', choice, probabilities: { [choice]: 0.99 } } } });
  const handoff = (await notice(result('handoff'))).action;
  assert.equal(handoff.continue, true);
  let router;
  register({ registerEntryRenderer() {}, registerVirtualModel: (value) => { router = value; }, on() {}, events: { on() {} } });
  const ctx = { modelRegistry: { find: (provider, id) => ({ provider, id }) } };
  const request = { reason: 'continuation', messages: [{ role: 'user', content: handoff.entries.at(-1).content }],
    previous: { model: { provider: 'openai-codex', id: 'gpt-6.1-terra' }, thinkingLevel: 'low' } };
  const selected = await router.route(request, ctx);
  assert.deepEqual(selected, { model: { provider: 'openai-codex', id: 'gpt-6.2-sol' }, thinkingLevel: 'medium' });
  assert.deepEqual(await router.route({ ...request, previous: selected }, ctx), selected);
  assert.deepEqual(await notice(result('done')), { action: undefined, message: undefined });
});
