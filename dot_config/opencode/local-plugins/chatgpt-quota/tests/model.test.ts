import { expect, test } from 'bun:test';
import { indicator, normalize, windowLabel, type Snapshot } from '../model.ts';

const now = 1800000000000;
const account = { account: { type: 'chatgpt', planType: 'plus', email: 'private@example.com' } };
const bucket = {
  primary: { usedPercent: 82, windowDurationMins: 300, resetsAt: (now + 3600000) / 1000 },
  secondary: { usedPercent: 30, windowDurationMins: 10080, resetsAt: (now + 172800000) / 1000 },
};
const ready = () => normalize(account, { rateLimits: bucket }, now);

test('normalizes the legacy response into remaining percentages and milliseconds', () => {
  const snapshot = ready();
  expect(snapshot.status).toBe('ready');
  expect(snapshot.plan).toBe('plus');
  expect(snapshot.windows.map((window) => window.remainingPercent)).toEqual([18, 70]);
  expect(snapshot.windows[0].resetsAt).toBe(now + 3600000);
  expect(JSON.stringify(snapshot)).not.toContain('private@example.com');
});

test('prefers multi-bucket data without duplicating the legacy bucket', () => {
  const snapshot = normalize(account, {
    rateLimits: bucket,
    rateLimitsByLimitId: { codex: bucket, other: { primary: bucket.primary } },
  }, now);
  expect(snapshot.windows).toHaveLength(3);
  expect(indicator(snapshot, now).text).toContain('other 5 h');
});

test('identifies signed-out and API-key accounts without inventing quota', () => {
  expect(normalize({ account: null }, {}, now).status).toBe('signed_out');
  expect(normalize({ account: { type: 'apiKey' } }, {}, now).status).toBe('unavailable');
});

test('accepts a plan reported by the quota bucket', () => {
  const snapshot = normalize({ account: { type: 'chatgpt' } }, {
    rateLimits: { ...bucket, planType: 'pro' },
  }, now);
  expect(snapshot.plan).toBe('pro');
});

test('handles missing, malformed and absent windows without showing fake 100%', () => {
  for (const limits of [null, {}, { rateLimits: {} }, { rateLimits: { primary: { usedPercent: '10', windowDurationMins: 300 } } }]) {
    const snapshot = normalize(account, limits, now);
    expect(snapshot.status).toBe('unavailable');
    expect(snapshot.windows).toEqual([]);
    expect(indicator(snapshot, now).text).not.toContain('100%');
  }
});

test('clamps percentages and ignores invalid duration or reset values', () => {
  const snapshot = normalize(account, { rateLimits: {
    primary: { usedPercent: 140, windowDurationMins: 60, resetsAt: NaN },
    secondary: { usedPercent: -10, windowDurationMins: 0, resetsAt: Infinity },
  } }, now);
  expect(snapshot.windows).toEqual([{ bucket: 'codex', durationMinutes: 60, remainingPercent: 0, resetsAt: null }]);
});

test('strips terminal control and direction override characters from labels', () => {
  const snapshot = normalize({ account: { type: 'chatgpt', planType: 'plus\n\u001b\u202e' } }, {
    rateLimitsByLimitId: { codex: { ...bucket, limitName: 'codex\r\n\u2066' } },
  }, now);
  expect(snapshot.plan).toBe('plus');
  expect(snapshot.windows[0].bucket).toBe('codex');
});

test('formats both actual quota windows and reset countdowns', () => {
  expect(indicator(ready(), now)).toEqual({
    text: 'ChatGPT Plus · 5 h: 18% libre ↻ 1 h 0 min · Semanal: 70% libre ↻ 2 d 0 h',
    tone: 'warning',
  });
  expect(windowLabel(15)).toBe('15 min');
  expect(windowLabel(1440)).toBe('1 d');
});

test.each([[90, 'error'], [75, 'warning'], [74, 'success']] as const)
  ('uses the most restrictive remaining quota for color: %s', (usedPercent, tone) => {
    const snapshot = normalize(account, { rateLimits: { primary: { ...bucket.primary, usedPercent } } }, now);
    expect(indicator(snapshot, now).tone).toBe(tone);
  });

test('marks stale data and disconnections without replacing the original percentages', () => {
  expect(indicator(ready(), now + 120001).text).toContain('sin actualizar');
  expect(indicator(ready(), now, true).text).toContain('18% libre');
  expect(indicator(ready(), now, true).text).toContain('sin actualizar');
});

test('does not assume quota replenishment when its reset time passes', () => {
  const view = indicator(ready(), now + 3600001);
  expect(view.text).toContain('5 h: por actualizar');
  expect(view.text).not.toContain('5 h: 100%');
});

test('shows loading, missing authentication and unavailable states', () => {
  expect(indicator(null, now).text).toContain('consultando');
  expect(indicator(null, now, true).text).toContain('sin conexión');
  expect(indicator(normalize({ account: null }, {}, now), now).text).toContain('Inicia sesión en Codex');
  const error: Snapshot = { status: 'error', plan: null, windows: [], updatedAt: now, message: 'Consulta agotada' };
  expect(indicator(error, now).tone).toBe('warning');
});
