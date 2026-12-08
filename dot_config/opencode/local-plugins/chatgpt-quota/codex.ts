import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { createInterface } from 'node:readline';

export class ProbeError extends Error {
  constructor(readonly kind: 'missing_cli' | 'timeout' | 'protocol' | 'aborted') {
    super(kind);
  }
}

export interface ProbeResult {
  account: unknown;
  limits: unknown;
}

export function probeCodex(signal: AbortSignal, timeoutMs = 12000, spawnProcess: typeof spawn = spawn): Promise<ProbeResult> {
  if (signal.aborted) return Promise.reject(new ProbeError('aborted'));
  return new Promise((resolve, reject) => {
    // Use Codex's own OAuth session. Never open or copy a credential file.
    // No thread or model request is created by these account-only methods.
    const child = spawnProcess('codex', ['app-server', '--listen', 'stdio://'], {
      cwd: homedir(),
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    const lines = createInterface({ input: child.stdout });
    let finished = false;
    let account: unknown;
    let bytes = 0;
    let stage = 0;
    const timer = setTimeout(() => finish(new ProbeError('timeout')), timeoutMs);
    const onAbort = () => finish(new ProbeError('aborted'));

    function finish(error?: ProbeError, result?: ProbeResult) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      lines.close();
      child.stdin.end();
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGTERM');
        const force = setTimeout(() => child.kill('SIGKILL'), 1000);
        force.unref();
        child.once('close', () => clearTimeout(force));
      }
      if (error) reject(error);
      else resolve(result!);
    }

    function send(id: number, method: string, params?: unknown) {
      child.stdin.write(`${JSON.stringify({ id, method, ...(params === undefined ? {} : { params }) })}\n`);
    }

    signal.addEventListener('abort', onAbort, { once: true });
    child.once('error', (error: NodeJS.ErrnoException) => {
      finish(new ProbeError(error.code === 'ENOENT' ? 'missing_cli' : 'protocol'));
    });
    child.stdin.on('error', () => finish(new ProbeError('protocol')));
    child.once('close', () => finish(new ProbeError('protocol')));
    child.stdout.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > 1024 * 1024) finish(new ProbeError('protocol'));
    });
    lines.on('line', (line) => {
      if (finished) return;
      let message: Record<string, any>;
      try {
        message = JSON.parse(line);
        if (!message || typeof message !== 'object') return;
      } catch {
        return;
      }
      if (message.id !== stage) return;
      if (message.error || !('result' in message)) return finish(new ProbeError('protocol'));
      if (stage === 0) {
        stage = 1;
        child.stdin.write(`${JSON.stringify({ method: 'initialized', params: {} })}\n`);
        send(1, 'account/read', { refreshToken: false });
      } else if (stage === 1) {
        account = message.result;
        if (message.result?.account?.type !== 'chatgpt') return finish(undefined, { account, limits: {} });
        stage = 2;
        send(2, 'account/rateLimits/read');
      } else {
        finish(undefined, { account, limits: message.result });
      }
    });
    send(0, 'initialize', {
      clientInfo: { name: 'opencode_quota_indicator', title: 'OpenCode quota indicator', version: '0.1.0' },
    });
    if (signal.aborted) onAbort();
  });
}
