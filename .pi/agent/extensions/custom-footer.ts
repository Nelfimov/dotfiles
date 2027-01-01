import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { truncateToWidth } from '@earendil-works/pi-tui';

export default function (pi: ExtensionAPI) {
  pi.on('session_start', (_event, ctx) => {
    if (!ctx.hasUI) return;
    ctx.ui.setFooter((tui, theme, footerData) => {
      const unsubscribe = footerData.onBranchChange(() => tui.requestRender());
      return {
        dispose: unsubscribe,
        invalidate() {},
        render(width) {
          const branch = footerData.getGitBranch();
          const usage = ctx.getContextUsage();
          let input = 0, output = 0, cost = 0;
          for (const entry of ctx.sessionManager.getBranch()) {
            if (entry.type === 'message' && entry.message.role === 'assistant') {
              input += entry.message.usage.input;
              output += entry.message.usage.output;
              cost += entry.message.usage.cost.total;
            }
          }
          const model = ctx.model ? `${ctx.model.provider}/${ctx.model.id}` : 'no-model';
          const context = usage?.percent == null ? '?' : `${usage.percent.toFixed(1)}%`;
          const lines = [
            `${ctx.cwd}${branch ? ` (${branch})` : ''}`,
            `${model} · ${pi.getThinkingLevel()} · context ${context} · ↑${input} ↓${output} · $${cost.toFixed(3)}`,
          ].map(line => theme.fg('dim', line));
          for (const [, status] of [...footerData.getExtensionStatuses()].sort(([a], [b]) => a.localeCompare(b))) {
            const text = status.replace(/[\r\n\t]/g, ' ').trim();
            if (text) lines.push(text);
          }
          return lines.map(line => truncateToWidth(line, Math.max(0, width)));
        },
      };
    });
  });
}
