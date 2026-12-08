import { probeCodex, ProbeError, type ProbeResult } from './codex.ts';
import { normalize, type Snapshot } from './model.ts';

export class QuotaService {
  private cached?: Snapshot;
  private expiresAt = 0;
  private pending?: Promise<Snapshot>;
  private controller?: AbortController;
  private generation = 0;

  constructor(
    private readonly probe: (signal: AbortSignal) => Promise<ProbeResult> = probeCodex,
    private readonly now: () => number = Date.now,
  ) {}

  read(): Promise<Snapshot> {
    if (this.cached && this.now() < this.expiresAt) return Promise.resolve(this.cached);
    if (this.pending) return this.pending;
    const generation = this.generation;
    const controller = this.controller = new AbortController();
    this.pending = (async () => {
      let snapshot: Snapshot;
      try {
        const result = await this.probe(controller.signal);
        snapshot = normalize(result.account, result.limits, this.now());
      } catch (error) {
        snapshot = {
          status: 'error', plan: null, windows: [], updatedAt: this.now(),
          message: error instanceof ProbeError && error.kind === 'missing_cli'
            ? 'Codex CLI no está instalado'
            : error instanceof ProbeError && error.kind === 'timeout'
              ? 'Consulta de Codex agotada'
              : 'No se pudo consultar Codex',
        };
      }
      if (generation === this.generation) {
        this.cached = snapshot;
        this.expiresAt = this.now() + (snapshot.status === 'error' ? 10000 : 55000);
      }
      return snapshot;
    })().finally(() => {
      if (generation === this.generation) this.pending = undefined;
    });
    return this.pending;
  }

  cancel(): void {
    this.generation++;
    this.controller?.abort();
    this.controller = undefined;
    this.pending = undefined;
    this.cached = undefined;
    this.expiresAt = 0;
  }
}

// Share cached account reads between location instances and connected TUIs.
const shared = new QuotaService();
let users = 0;
export function acquireService() {
  users++;
  let released = false;
  return {
    read: () => shared.read(),
    release: () => {
      if (released) return;
      released = true;
      if (--users === 0) shared.cancel();
    },
  };
}
