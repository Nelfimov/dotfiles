import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

function resetCodexTransport(sessionId: string) {
  const entry = process.argv[1];
  if (!sessionId || !entry || basename(entry) !== 'cli.js' || basename(dirname(entry)) !== 'bundle')
    return false;

  // shortcut: Pi 1.10 CLI bundle layout, switch to a public reset API when available.
  try {
    const chunks = readdirSync(join(dirname(entry), 'chunks')).filter((name) =>
      /^openai-codex-responses-[\w-]+\.js$/.test(name),
    );
    if (chunks.length !== 1) return false;
    createRequire(entry)(`./chunks/${chunks[0]}`).resetOpenAICodexWebSocketDebugStats(sessionId);
    return true;
  } catch {
    return false;
  }
}

export default function (pi: ExtensionAPI) {
  let ready: string | undefined;
  pi.on('turn_end', async (event, ctx) => {
    ready = undefined;
    if (
      event.outcome === 'aborted' ||
      ctx.signal?.aborted ||
      event.continue ||
      event.context.pendingMessages.length ||
      ctx.hasPendingMessages()
    )
      return;

    const branch = ctx.sessionManager.getBranch();
    const user = branch.findLastIndex((item) => item.type === 'message' && item.message.role === 'user');
    if (
      user < 0 ||
      branch.slice(user + 1).some((item) => item.type === 'custom' && item.customType === 'codex-dns-retry')
    )
      return;
    const message = event.message;

    if (
      message?.role !== 'assistant' ||
      message.provider !== 'openai-codex' ||
      message.stopReason !== 'error'
    )
      return;

    const error = message.errorMessage ?? '';

    // shortcut: the HTML has no HTTP status, use structured status when Pi preserves it.
    if (
      !/<html\b/i.test(error) ||
      !/unable to load site/i.test(error) ||
      !/https:\/\/status\.openai\.com\//i.test(error)
    )
      return;
    try {
      const result = await pi.exec('nslookup', ['chatgpt.com'], {
        timeout: 10_000,
        maxBuffer: 16_384,
        signal: ctx.signal,
      });
      if (ctx.signal?.aborted || ctx.hasPendingMessages()) return;
      if (result.code === 0 && !result.killed) ready = event.messageEntryId;
      if (ctx.hasUI)
        ctx.ui.notify(
          ready
            ? 'Codex: nslookup chatgpt.com выполнен успешно; повторяю запрос.'
            : 'Codex: nslookup chatgpt.com завершился с ошибкой; проверь DNS.',
          ready ? 'info' : 'warning',
        );
    } catch {
      if (ctx.hasUI)
        ctx.ui.notify('Codex: не удалось запустить nslookup chatgpt.com; проверь DNS.', 'warning');
    }
  });

  pi.on('agent_before_settle', (event, ctx) => {
    if (
      !ready ||
      event.outcome === 'aborted' ||
      ctx.signal?.aborted ||
      event.continue ||
      event.context.pendingMessages.length ||
      ctx.hasPendingMessages()
    )
      return;
    const target = event.context.contextEntries.find((entry) => entry.sourceEntry.id === ready);
    if (!target?.messages.some((message) => message.role === 'assistant' && message.stopReason === 'error'))
      return;
    const targetId = ready;
    ready = undefined;
    if (!resetCodexTransport(ctx.sessionManager.getSessionId()) && ctx.hasUI)
      ctx.ui.notify('Codex: не удалось сбросить переход на SSE; повторяю с текущими настройками.', 'warning');
    return {
      entries: [
        ...event.entries,
        { type: 'context_edit', targetId, replacement: null },
        { type: 'custom', customType: 'codex-dns-retry', data: { targetId } },
      ],
      continue: true,
    };
  });
  pi.on('agent_settled', () => {
    ready = undefined;
  });
}
