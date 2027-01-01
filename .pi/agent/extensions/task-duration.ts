import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

export default function (pi: ExtensionAPI) {
  let started: number | undefined;

  pi.on('agent_start', (_event, ctx) => {
    if (started !== undefined) return;
    started = performance.now();
    ctx.ui.setStatus('task-duration', undefined);
  });

  pi.on('agent_settled', (event, ctx) => {
    if (started === undefined) return;
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    started = undefined;
    ctx.ui.setStatus('task-duration', `${ctx.model?.id ?? 'model?'}: ${seconds}s${event.aborted ? ' (aborted)' : ''}`);
  });
}
