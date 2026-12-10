import type { FromWorker, ToWorker } from './worker';
import type { Codec, ProcessOptions } from './types';

/** Promise-based facade over the worker. The only engine API the React app needs. */
export class VideoEngine {
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  private nextId = 1;
  private listeners = new Map<number, (m: FromWorker) => void>();

  constructor() {
    this.worker.onmessage = (e: MessageEvent<FromWorker>) => this.listeners.get(e.data.id)?.(e.data);
  }

  private post(m: ToWorker) { this.worker.postMessage(m); }

  supportedCodecs(): Promise<Codec[]> {
    const id = this.nextId++;
    return new Promise((res) => {
      this.listeners.set(id, (m) => { if (m.type === 'codecs') { this.listeners.delete(id); res(m.codecs as Codec[]); } });
      this.post({ type: 'codecs', id });
    });
  }

  process(file: File, options: ProcessOptions, onProgress: (p: number) => void) {
    const id = this.nextId++;
    const result = new Promise<Blob>((res, rej) => {
      this.listeners.set(id, (m) => {
        if (m.type === 'progress') onProgress(m.progress);
        else if (m.type === 'done') { this.listeners.delete(id); res(m.blob); }
        else if (m.type === 'error') { this.listeners.delete(id); rej(Object.assign(new Error(m.message), { cancelled: m.cancelled })); }
      });
      this.post({ type: 'process', id, file, options });
    });
    return { result, cancel: () => this.post({ type: 'cancel', id }) };
  }

  terminate() { this.worker.terminate(); }
}
