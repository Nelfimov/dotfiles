import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import register from '../.pi/agent/extensions/codex-dns-recovery.ts';

const html = '<html><p>Unable to load site</p><a href="https://status.openai.com/">status page</a></html>';
const failure = (errorMessage = html, provider = 'openai-codex') => ({ role: 'assistant', provider, stopReason: 'error', content: [], errorMessage });

async function run(message, exec, { aborted = false, previousRetry = false, pending = false } = {}) {
  const handlers = {}, notifications = [];
  register({ on: (name, fn) => { handlers[name] = fn; }, exec });
  const user = { type: 'message', id: 'user', message: { role: 'user', content: 'task' } };
  const error = { type: 'message', id: 'error', message };
  const branch = [user, ...(previousRetry ? [{ type: 'custom', customType: 'codex-dns-retry' }] : []), error];
  const ctx = { hasUI: true, ui: { notify: (text) => notifications.push(text) }, sessionManager: { getBranch: () => branch, getSessionId: () => 'current' },
    hasPendingMessages: () => pending };
  const event = { outcome: aborted ? 'aborted' : 'error', message, messageEntryId: 'error', toolResultEntryIds: [], entries: [],
    context: { pendingMessages: pending ? [{}] : [], contextEntries: [{ sourceEntry: user, messages: [user.message] }, { sourceEntry: error, messages: [message] }] } };
  const turn = await handlers.turn_end(event, ctx);
  const result = await handlers.agent_before_settle(event, ctx);
  return { turn, result, notifications };
}

test('successful DNS lookup resumes once without injecting a message', async () => {
  const { result, notifications } = await run(failure(), async () => ({ code: 0, killed: false }));
  assert.equal(result.continue, true);
  assert.deepEqual(result.entries.find((entry) => entry.type === 'context_edit'), { type: 'context_edit', targetId: 'error', replacement: null });
  assert.equal(result.entries.some((entry) => entry.type === 'custom_message'), false);
  assert.match(notifications.join(' '), /nslookup chatgpt.com.*успеш/i);
});

test('a successful recovery clears SSE fallback only for the current Pi session', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'codex-dns-'));
  const entry = process.argv[1];
  t.after(() => { process.argv[1] = entry; rmSync(dir, { recursive: true, force: true }); });
  const chunks = join(dir, 'bundle', 'chunks');
  mkdirSync(chunks, { recursive: true });
  const chunk = join(chunks, 'openai-codex-responses-test.js');
  writeFileSync(chunk, `
    export const fallback = new Set(['current', 'other']);
    export function resetOpenAICodexWebSocketDebugStats(sessionId) { fallback.delete(sessionId); }
  `);
  process.argv[1] = join(dir, 'bundle', 'cli.js');
  const { fallback } = await import(pathToFileURL(chunk).href);
  assert.equal((await run(failure(), async () => ({ code: 1 }))).result, undefined);
  assert.deepEqual([...fallback], ['current', 'other']);
  assert.equal((await run(failure(), async () => ({ code: 0 }))).result.continue, true);
  assert.deepEqual([...fallback], ['other']);
});

test('lookup failure, cancellation, pending input and previous retry do not resume', async () => {
  for (const [exec, options] of [[async () => ({ code: 1, killed: false }), {}], [async () => ({ code: 0 }), { aborted: true }],
    [async () => ({ code: 0 }), { pending: true }], [async () => ({ code: 0 }), { previousRetry: true }], [async () => { throw Error('secret'); }, {}]]) {
    const { result, notifications } = await run(failure(), exec, options);
    assert.equal(result, undefined);
    assert.doesNotMatch(notifications.join(' '), /secret/);
  }
});

test('unrelated errors and providers do not resume', async () => {
  for (const message of [failure('HTTP 403 forbidden'), failure('<html>Unable to load site</html>'), failure(html, 'other')]) {
    assert.equal((await run(message, async () => ({ code: 0 }))).result, undefined);
  }
});
