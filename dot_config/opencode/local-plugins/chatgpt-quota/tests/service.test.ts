import { expect, mock, test } from 'bun:test';
import { ProbeError, type ProbeResult } from '../codex.ts';
import { QuotaService } from '../service.ts';

const result: ProbeResult = {
  account: { account: { type: 'chatgpt', planType: 'plus' } },
  limits: { rateLimits: { primary: { usedPercent: 30, windowDurationMins: 300, resetsAt: 1800003600 } } },
};

test('shares cached reads until the next polling interval', async () => {
  let now = 1800000000000;
  const probe = mock(async () => result);
  const service = new QuotaService(probe, () => now);
  const first = await service.read();
  expect(await service.read()).toBe(first);
  expect(probe).toHaveBeenCalledTimes(1);
  now += 60000;
  expect((await service.read()).updatedAt).toBe(now);
  expect(probe).toHaveBeenCalledTimes(2);
});

test('coalesces simultaneous readers into one account query', async () => {
  let finish!: (value: ProbeResult) => void;
  const probe = mock(() => new Promise<ProbeResult>((resolve) => { finish = resolve; }));
  const service = new QuotaService(probe);
  const first = service.read();
  const second = service.read();
  finish(result);
  expect(await second).toBe(await first);
  expect(probe).toHaveBeenCalledTimes(1);
});

test('never sends raw error messages or tokens to the TUI', async () => {
  const service = new QuotaService(async () => { throw new Error('Bearer PRIVATE-TOKEN'); });
  const snapshot = await service.read();
  expect(snapshot.status).toBe('error');
  expect(JSON.stringify(snapshot)).not.toContain('PRIVATE-TOKEN');
  expect(snapshot.message).toBe('No se pudo consultar Codex');
});

test.each([
  ['missing_cli', 'Codex CLI no está instalado'],
  ['timeout', 'Consulta de Codex agotada'],
] as const)('reports safe actionable errors: %s', async (kind, message) => {
  const service = new QuotaService(async () => { throw new ProbeError(kind); });
  expect((await service.read()).message).toBe(message);
});

test('retries failed probes without caching errors for a full minute', async () => {
  let now = 0;
  let count = 0;
  const service = new QuotaService(async () => {
    if (++count === 1) throw new Error('offline');
    return result;
  }, () => now);
  expect((await service.read()).status).toBe('error');
  now = 11000;
  expect((await service.read()).status).toBe('ready');
});

test('clears old quotas after logout', async () => {
  let now = 0;
  let loggedIn = true;
  const service = new QuotaService(async () => loggedIn ? result : { account: { account: null }, limits: {} }, () => now);
  expect((await service.read()).status).toBe('ready');
  loggedIn = false;
  now = 60000;
  const next = await service.read();
  expect(next.status).toBe('signed_out');
  expect(next.windows).toEqual([]);
});

test('aborts owned work when unloaded', async () => {
  let signal!: AbortSignal;
  const service = new QuotaService(async (input) => { signal = input; return result; });
  await service.read();
  service.cancel();
  expect(signal.aborted).toBe(true);
});

test('a cancelled generation cannot overwrite a new reader after reload', async () => {
  const finishes: Array<(value: ProbeResult) => void> = [];
  const service = new QuotaService(() => new Promise<ProbeResult>((resolve) => finishes.push(resolve)));
  const old = service.read();
  service.cancel();
  const current = service.read();
  finishes[1](result);
  expect((await current).status).toBe('ready');
  finishes[0]({ account: { account: null }, limits: {} });
  await old;
  expect((await service.read()).status).toBe('ready');
});
