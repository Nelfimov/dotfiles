import test from 'node:test';
import assert from 'node:assert/strict';
import register from '../.pi/agent/extensions/thinking-router.ts';

const choice = (value, probability) => ({
  type: 'choice',
  choice: value,
  probabilities: { [value]: probability },
});

async function run({
  result,
  model = { reasoning: true },
  images,
  prompt = 'Реализуй метод',
  reply,
  level = 'low',
  messageType = 'user',
  jev = true,
  throwClassify,
} = {}) {
  const handlers = {}, entries = [], levels = [], states = [];
  let classified = 0;
  const branch = reply === undefined
    ? []
    : [{ type: 'message', message: { role: 'assistant', content: reply } }];
  register({
    registerEntryRenderer() {},
    appendEntry: (_type, data) => entries.push(data),
    on: (name, fn) => { handlers[name] = fn; },
    getThinkingLevel: () => level,
    setThinkingLevel: (value) => levels.push(value),
  });
  const ctx = {
    model,
    thinkingLevel: level,
    sessionManager: { getBranch: () => branch },
    modelRegistry: {
      findOfType: () => (jev ? {} : undefined),
      classify: async (_model, request) => {
        classified++;
        states.push(request.state);
        if (throwClassify) throw throwClassify;
        return result;
      },
    },
  };
  await handlers.before_agent_start({ messageType, prompt, images }, ctx);
  return { entries, levels, classified, states, text: entries.at(-1)?.text };
}

test('raises the thinking level when Jev is confident', async () => {
  const outcome = await run({ result: { stopReason: 'stop', usage: { totalTokens: 12 }, answers: { reasoning: choice('high', 0.9) } } });
  assert.deepEqual(outcome.levels, ['high']);
  assert.match(outcome.text, /Уровень: low → high · Jev 90%.*12 токенов/);
});

test('keeps the current level below the threshold and on unsupported levels', async () => {
  const unsure = await run({ result: { stopReason: 'stop', answers: { reasoning: choice('medium', 0.749) } } });
  assert.deepEqual(unsure.levels, []);
  assert.match(unsure.text, /Уровень: low · Jev medium 74%, порог 75%/);

  const unsupported = await run({
    model: { reasoning: true, thinkingLevelMap: { high: null } },
    result: { stopReason: 'stop', answers: { reasoning: choice('high', 0.9) } },
  });
  assert.deepEqual(unsupported.levels, []);
  assert.match(unsupported.text, /high не поддерживается/);

  const same = await run({ result: { stopReason: 'stop', answers: { reasoning: choice('low', 0.99) } } });
  assert.deepEqual(same.levels, []);
  assert.match(same.text, /Уровень: low · Jev подтвердил/);
});

test('skips prompts that Jev cannot judge and runs it only for user prompts', async () => {
  const result = { stopReason: 'stop', answers: { reasoning: choice('medium', 0.9) } };
  const plain = await run({ result, model: { reasoning: false } });
  assert.equal(plain.classified, 0);
  assert.deepEqual(plain.entries, []);

  const withImage = await run({ result, images: [{ type: 'image' }] });
  assert.equal(withImage.classified, 0);

  const long = await run({ result, prompt: 'x'.repeat(16_001) });
  assert.equal(long.classified, 0);

  const custom = await run({ result, messageType: 'custom' });
  assert.equal(custom.classified, 0);
  assert.deepEqual(custom.entries, []);
});

test('passes the last prompt and the last assistant reply, dropping thinking and long replies', async () => {
  const result = { stopReason: 'stop', answers: { reasoning: choice('medium', 0.9) } };
  const withReply = await run({
    result,
    reply: [{ type: 'thinking', thinking: 'внутреннее' }, { type: 'text', text: 'Готовый ответ.' }],
  });
  assert.deepEqual(withReply.states.at(-1), { prompt: 'Реализуй метод', response: 'Готовый ответ.' });

  const withoutReply = await run({ result });
  assert.deepEqual(withoutReply.states.at(-1), { prompt: 'Реализуй метод' });

  const long = await run({ result, reply: 'x'.repeat(5_000) });
  assert.equal(long.states.at(-1).response.length, 4_000);
});

test('reports classifier problems without changing the level', async () => {
  const missing = await run({ result: undefined, jev: false });
  assert.match(missing.text, /Jev не найден/);

  const failed = await run({ result: { stopReason: 'error', answers: {} } });
  assert.match(failed.text, /ошибка Jev/);

  const malformed = await run({ result: { stopReason: 'stop', answers: { reasoning: choice('high', 1.4) } } });
  assert.match(malformed.text, /некорректный ответ Jev/);

  const thrown = await run({ throwClassify: new Error('offline') });
  assert.deepEqual(thrown.levels, []);
  assert.match(thrown.text, /ошибка Jev/);
});