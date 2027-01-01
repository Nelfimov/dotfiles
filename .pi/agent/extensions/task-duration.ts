import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

export default function (pi: ExtensionAPI) {
  let started: number | undefined;

  pi.on('agent_start', (_event, ctx) => {
    if (started !== undefined) return;
    started = performance.now();
  });

  pi.on('agent_settled', (event, ctx) => {
    if (started === undefined) return;
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    started = undefined;
    ctx.ui.notify(`Время выполнения: ${seconds} с${event.aborted ? ' (отменено)' : ''}`, 'info');
  });
}
