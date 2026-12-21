// Page side of the sandbox: one disposable Worker per run.
import type { ElSnap, ElSpec } from './sandbox-core';
import type { RawError } from './errors';

export interface LogLine {
  level: 'log' | 'warn' | 'error';
  text: string;
}
export interface RunResult {
  logs: LogLine[];
  error?: RawError;
  check?: unknown;
  dom: ElSnap[];
}
export interface RunOpts {
  code: string;
  check?: string;
  dom?: ElSpec[];
  mock?: Record<string, unknown>;
  timeoutMs?: number;
  onLog?: (l: LogLine) => void;
  onDom?: (s: ElSnap[]) => void;
  onAsyncError?: (e: RawError) => void;
}

// Prod: fixed path so it gets its own CSP. Dev: Vite serves the TS source.
const WORKER_URL = import.meta.env.DEV ? new URL('./exec-worker.ts', import.meta.url) : '/exec-worker.js';

export class Runner {
  private worker: Worker | null = null;
  private opts: RunOpts | null = null;
  private evTimer: ReturnType<typeof setTimeout> | undefined;

  stop(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  run(opts: RunOpts): Promise<RunResult> {
    this.stop();
    this.opts = opts;
    const w = new Worker(WORKER_URL, { type: 'module', name: 'kodeboom-sandbox' });
    this.worker = w;
    const res: RunResult = { logs: [], dom: [] };
    return new Promise((resolve) => {
      let finished = false;
      const finish = (extra: Partial<RunResult>) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        Object.assign(res, extra);
        // Keep the worker alive only if the level has a fake DOM with buttons to click.
        if (!opts.dom || opts.dom.length === 0 || res.error) this.stop();
        resolve(res);
      };
      const timer = setTimeout(() => {
        this.stop();
        finish({ error: { name: 'Timeout', message: 'El código tardó demasiado (¿bucle infinito?)' } });
      }, opts.timeoutMs ?? 2000);
      w.onmessage = (ev: MessageEvent) => {
        if (w !== this.worker && !finished) return;
        const m = ev.data as { type: string; [k: string]: unknown };
        switch (m.type) {
          case 'ready':
            w.postMessage({ type: 'run', code: opts.code, check: opts.check, dom: opts.dom, mock: opts.mock });
            break;
          case 'log': {
            const l = { level: m.level as LogLine['level'], text: String(m.text) };
            res.logs.push(l);
            opts.onLog?.(l);
            break;
          }
          case 'dom':
            res.dom = m.snap as ElSnap[];
            opts.onDom?.(res.dom);
            break;
          case 'done':
            finish({ error: m.error as RawError | undefined, check: m.check });
            break;
          case 'async-error':
            if (!finished) finish({ error: m.error as RawError });
            else opts.onAsyncError?.(m.error as RawError);
            break;
          case 'event-done':
            clearTimeout(this.evTimer);
            if (m.error) opts.onAsyncError?.(m.error as RawError);
            break;
        }
      };
      w.onerror = (ev) => {
        ev.preventDefault();
        finish({ error: { name: 'Error', message: ev.message || 'El sandbox no ha podido arrancar' } });
      };
    });
  }

  // Send a click/input to a live fake DOM; kills the worker if the handler hangs.
  event(kind: 'click' | 'input', id: string, value?: string): void {
    const w = this.worker;
    if (!w) return;
    clearTimeout(this.evTimer);
    this.evTimer = setTimeout(() => {
      this.stop();
      this.opts?.onAsyncError?.({ name: 'Timeout', message: 'El botón se ha quedado colgado (¿bucle infinito?)' });
    }, 1500);
    w.postMessage({ type: kind, id, value });
  }

  get alive(): boolean {
    return this.worker !== null;
  }
}
