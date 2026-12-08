import { expect, mock, spyOn, test } from 'bun:test';
import { RGBA } from '@opentui/core';
import { testRender } from '@opentui/solid';
import type { Plugin } from '@opencode/plugin/tui';
import type { ResolvedTheme } from '@opencode/theme/tui';
import { normalize } from '../model.ts';
import tui, { QuotaIndicator } from '../tui.tsx';

const now = 1800000000000;
const snapshot = normalize({ account: { type: 'chatgpt', planType: 'plus' } }, {
  rateLimits: {
    primary: { usedPercent: 82, windowDurationMins: 300, resetsAt: (now + 3600000) / 1000 },
    secondary: { usedPercent: 30, windowDurationMins: 10080, resetsAt: (now + 172800000) / 1000 },
  },
}, now);
const theme = {
  text: {
    muted: RGBA.fromHex('#888888'),
    feedback: {
      success: { base: RGBA.fromHex('#00ff00') },
      warning: { base: RGBA.fromHex('#ffff00') },
      error: { base: RGBA.fromHex('#ff0000') },
    },
  },
} as ResolvedTheme;

test('renders the actual quota indicator and wraps on narrow terminals', async () => {
  const setup = await testRender(() => (
    <box width="100%"><QuotaIndicator snapshot={snapshot} now={now} disconnected={false} theme={theme} /></box>
  ), { width: 100, height: 10 });
  try {
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain('ChatGPT Plus');
    expect(setup.captureCharFrame()).toContain('18% libre');
    expect(setup.captureCharFrame()).toContain('Semanal: 70% libre');
    setup.resize(35, 10);
    await setup.renderOnce();
    const narrow = setup.captureCharFrame();
    expect(narrow).toContain('ChatGPT Plus');
    expect(narrow.replace(/\s/g, '')).toContain('Semanal:70%libre');
  } finally {
    await setup.dispose();
  }
});

test('registers a constant footer, polls automatically, preserves stale data, and cleans up', async () => {
  const intervals: Array<{ callback: () => void; delay: number }> = [];
  const interval = spyOn(globalThis, 'setInterval').mockImplementation(((callback: () => void, delay: number) => {
    intervals.push({ callback, delay });
    return intervals.length;
  }) as typeof setInterval);
  const clear = spyOn(globalThis, 'clearInterval').mockImplementation(() => {});
  const remove = mock(() => {});
  const slot = mock(() => remove);
  let result = snapshot;
  let signal: AbortSignal | undefined;
  const read = mock(async (_input: unknown, options: { signal: AbortSignal }) => { signal = options.signal; return result; });
  const context = {
    client: { rpc: () => ({ read }) },
    location: { directory: '/project' },
    ui: { slot },
    theme,
  } as unknown as Plugin.Context;
  let cleanup: (() => Promise<void> | void) | void = undefined;
  try {
    cleanup = await tui.setup(context);
    await Promise.resolve();
    expect(slot).toHaveBeenCalledTimes(1);
    expect(slot.mock.calls[0]).toMatchObject([{ after: 'prompt.footer' }]);
    expect(read).toHaveBeenCalledTimes(1);
    expect(intervals.map((item) => item.delay)).toEqual([60000, 15000]);
    result = { ...snapshot, status: 'error', windows: [], message: 'offline' };
    intervals[0].callback();
    await Promise.resolve();
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(2);
    await cleanup!();
    cleanup = undefined;
    expect(signal?.aborted).toBe(true);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(2);
    intervals[0].callback();
    expect(read).toHaveBeenCalledTimes(2);
  } finally {
    if (cleanup) await cleanup();
    interval.mockRestore();
    clear.mockRestore();
  }
});
