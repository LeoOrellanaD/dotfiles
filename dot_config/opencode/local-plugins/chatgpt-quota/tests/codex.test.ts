import { expect, mock, test } from 'bun:test';
import type { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { probeCodex } from '../codex.ts';

function transport(options: { account?: unknown; fail?: boolean; silent?: boolean; missing?: boolean } = {}) {
  const requests: Array<{ id?: number; method: string }> = [];
  const child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(), stdout: new PassThrough(),
    exitCode: null, signalCode: null,
    kill: mock(() => { queueMicrotask(() => child.emit('close')); return true; }),
  });
  const account = options.account === undefined ? { type: 'chatgpt', planType: 'plus' } : options.account;
  child.stdin.on('data', (data: Buffer) => {
    const request = JSON.parse(data.toString());
    requests.push(request);
    if (options.silent || request.id === undefined) return;
    const result = request.id === 0 ? {} : request.id === 1 ? { account } : { rateLimits: {} };
    queueMicrotask(() => child.stdout.write(`${JSON.stringify(options.fail
      ? { id: request.id, error: { code: -1, message: 'Bearer SECRET' } }
      : { id: request.id, result })}\n`));
  });
  const spawnProcess = mock(() => {
    if (options.missing) queueMicrotask(() => child.emit('error', Object.assign(new Error('missing'), { code: 'ENOENT' })));
    return child;
  });
  return { child, requests, spawnProcess: spawnProcess as unknown as typeof spawn };
}

test('uses only the official account methods and closes its owned process', async () => {
  const mockTransport = transport();
  const result = await probeCodex(new AbortController().signal, 1000, mockTransport.spawnProcess);
  expect(result.account).toEqual({ account: { type: 'chatgpt', planType: 'plus' } });
  expect(mockTransport.requests.map((request) => request.method)).toEqual([
    'initialize', 'initialized', 'account/read', 'account/rateLimits/read',
  ]);
  expect(mockTransport.child.kill).toHaveBeenCalledWith('SIGTERM');
});

test.each([null, { type: 'apiKey' }])('skips quota requests when ChatGPT is not connected: %s', async (account) => {
  const mockTransport = transport({ account });
  await probeCodex(new AbortController().signal, 1000, mockTransport.spawnProcess);
  expect(mockTransport.requests.map((request) => request.method)).not.toContain('account/rateLimits/read');
});

test('handles a missing Codex executable', async () => {
  const mockTransport = transport({ missing: true, silent: true });
  await expect(probeCodex(new AbortController().signal, 1000, mockTransport.spawnProcess)).rejects.toMatchObject({ kind: 'missing_cli' });
});

test('sanitizes protocol failures rather than propagating response bodies', async () => {
  const mockTransport = transport({ fail: true });
  await expect(probeCodex(new AbortController().signal, 1000, mockTransport.spawnProcess)).rejects.toMatchObject({ message: 'protocol' });
});

test('terminates a stalled subprocess on timeout', async () => {
  const mockTransport = transport({ silent: true });
  await expect(probeCodex(new AbortController().signal, 10, mockTransport.spawnProcess)).rejects.toMatchObject({ kind: 'timeout' });
  expect(mockTransport.child.kill).toHaveBeenCalled();
});

test('supports cancellation before spawning and during a request', async () => {
  const controller = new AbortController();
  const mockTransport = transport({ silent: true });
  const pending = probeCodex(controller.signal, 1000, mockTransport.spawnProcess);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ kind: 'aborted' });
  await expect(probeCodex(controller.signal, 1000, mockTransport.spawnProcess)).rejects.toMatchObject({ kind: 'aborted' });
  expect(mockTransport.child.kill).toHaveBeenCalledTimes(1);
});
