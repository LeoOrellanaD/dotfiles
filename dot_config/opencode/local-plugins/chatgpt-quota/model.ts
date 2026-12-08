export interface QuotaWindow {
  bucket: string;
  durationMinutes: number;
  remainingPercent: number;
  resetsAt: number | null;
}

export interface Snapshot {
  status: 'ready' | 'signed_out' | 'unavailable' | 'error';
  plan: string | null;
  windows: QuotaWindow[];
  updatedAt: number;
  message: string;
}

export type Tone = 'success' | 'warning' | 'error' | 'muted';

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function label(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 40) || null;
}

export function normalize(accountResult: unknown, limitsResult: unknown, now = Date.now()): Snapshot {
  const account = record(record(accountResult).account);
  const plan = label(account.planType);
  const base = { plan, windows: [], updatedAt: now };
  if (!account.type) return { ...base, status: 'signed_out', message: 'Inicia sesión en Codex' };
  if (account.type !== 'chatgpt') {
    return { ...base, status: 'unavailable', message: 'Codex no usa una cuenta ChatGPT' };
  }

  const limits = record(limitsResult);
  const buckets = Object.entries(record(limits.rateLimitsByLimitId));
  const entries = buckets.length ? buckets : [['codex', limits.rateLimits] as const];
  const windows: QuotaWindow[] = [];
  let detectedPlan = plan;
  for (const [id, value] of entries) {
    const bucket = record(value);
    detectedPlan ??= label(bucket.planType);
    for (const key of ['primary', 'secondary']) {
      const window = record(bucket[key]);
      const used = window.usedPercent;
      const minutes = window.windowDurationMins;
      if (typeof used !== 'number' || !Number.isFinite(used)
        || typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) continue;
      const reset = window.resetsAt;
      windows.push({
        bucket: label(bucket.limitName) ?? label(id) ?? 'codex',
        durationMinutes: minutes,
        remainingPercent: Math.max(0, Math.min(100, 100 - used)),
        resetsAt: typeof reset === 'number' && Number.isFinite(reset) && reset > 0 ? reset * 1000 : null,
      });
    }
  }
  return {
    status: windows.length ? 'ready' : 'unavailable',
    plan: detectedPlan,
    windows,
    updatedAt: now,
    message: windows.length ? '' : 'OpenAI no publica cuotas para esta cuenta',
  };
}

export function windowLabel(minutes: number): string {
  if (minutes === 10080) return 'Semanal';
  if (minutes % 1440 === 0) return `${minutes / 1440} d`;
  if (minutes % 60 === 0) return `${minutes / 60} h`;
  return `${minutes} min`;
}

function countdown(reset: number, now: number): string {
  const minutes = Math.max(1, Math.ceil((reset - now) / 60000));
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)} d ${Math.floor(minutes % 1440 / 60)} h`;
  if (minutes >= 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `${minutes} min`;
}

export function indicator(snapshot: Snapshot | null, now = Date.now(), disconnected = false): { text: string; tone: Tone } {
  if (!snapshot) return {
    text: disconnected ? 'ChatGPT · Codex sin conexión' : 'ChatGPT · consultando cuota…',
    tone: disconnected ? 'warning' : 'muted',
  };
  const plan = snapshot.plan ? snapshot.plan.charAt(0).toUpperCase() + snapshot.plan.slice(1) : '';
  const prefix = `ChatGPT${plan ? ` ${plan}` : ''}`;
  if (snapshot.status !== 'ready') return {
    text: `${prefix} · ${snapshot.message}`,
    tone: snapshot.status === 'error' ? 'warning' : 'muted',
  };

  const stale = disconnected || now - snapshot.updatedAt > 120000;
  const multipleBuckets = new Set(snapshot.windows.map((window) => window.bucket)).size > 1;
  const parts = snapshot.windows.map((window) => {
    const name = `${multipleBuckets ? `${window.bucket} ` : ''}${windowLabel(window.durationMinutes)}`;
    const reset = window.resetsAt;
    // A reset time passing is not proof that the quota was replenished.
    if (reset !== null && reset <= now) return `${name}: por actualizar`;
    return `${name}: ${Math.floor(window.remainingPercent)}% libre${reset === null ? '' : ` ↻ ${countdown(reset, now)}`}`;
  });
  const expired = snapshot.windows.some((window) => window.resetsAt !== null && window.resetsAt <= now);
  const remaining = Math.min(...snapshot.windows.map((window) => window.remainingPercent));
  return {
    text: `${prefix} · ${parts.join(' · ')}${stale ? ' · sin actualizar' : ''}`,
    tone: stale || expired ? 'warning' : remaining <= 10 ? 'error' : remaining <= 25 ? 'warning' : 'success',
  };
}
