import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@earendil-works/pi-tui') {
      return { url: 'data:text/javascript,export const truncateToWidth = (text, width) => text.slice(0, width)', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: register } = await import('../.pi/agent/extensions/custom-footer.ts');
hooks.deregister();

test('renders current session data and each status independently, and releases branch listener', async () => {
  let start, factory, changed, disposed = false, renders = 0;
  register({ on: (_name, handler) => { start = handler; }, getThinkingLevel: () => 'high' });
  const statuses = new Map([['usage', 'usage data'], ['top', 'top data']]);
  const ctx = {
    hasUI: true, cwd: '/project', model: { provider: 'local', id: 'auto' },
    getContextUsage: () => ({ percent: 12.5 }),
    sessionManager: { getBranch: () => [{ type: 'message', message: { role: 'assistant', usage: { input: 20, output: 5, cost: { total: 0.01 } } } }] },
    ui: { setFooter: value => { factory = value; } },
  };
  await start({}, ctx);
  const footer = factory({ requestRender: () => renders++ }, { fg: (_color, text) => text }, {
    getGitBranch: () => 'main', getExtensionStatuses: () => statuses,
    onBranchChange: fn => { changed = fn; return () => { disposed = true; }; },
  });
  assert.deepEqual(footer.render(100), [
    '/project (main)', 'local/auto · high · context 12.5% · ↑20 ↓5 · $0.010', 'top data', 'usage data',
  ]);
  statuses.delete('top');
  statuses.set('usage', 'new\nstatus');
  assert.deepEqual(footer.render(6), ['/proje', 'local/', 'new st']);
  changed();
  assert.equal(renders, 1);
  footer.dispose();
  assert.equal(disposed, true);
});

test('does not install a footer without UI', async () => {
  let start;
  register({ on: (_name, handler) => { start = handler; } });
  await start({}, { hasUI: false });
});
