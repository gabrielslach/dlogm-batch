/// <reference lib="webworker" />
import { getSupportedCodecs, processVideo, type ProcessHandle } from './processVideo';
import type { ProcessOptions } from './types';

export type ToWorker =
  | { type: 'process'; id: number; file: File; options: ProcessOptions }
  | { type: 'cancel'; id: number }
  | { type: 'codecs'; id: number };
export type FromWorker =
  | { type: 'progress'; id: number; progress: number }
  | { type: 'done'; id: number; blob: Blob }
  | { type: 'codecs'; id: number; codecs: string[] }
  | { type: 'error'; id: number; message: string; cancelled?: boolean };

const jobs = new Map<number, ProcessHandle>();
const send = (m: FromWorker) => postMessage(m);

onmessage = async (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === 'cancel') return void jobs.get(m.id)?.cancel();
  if (m.type === 'codecs') return send({ type: 'codecs', id: m.id, codecs: await getSupportedCodecs() });
  try {
    const h = processVideo(m.file, m.options, (progress) => send({ type: 'progress', id: m.id, progress }));
    jobs.set(m.id, h);
    send({ type: 'done', id: m.id, blob: await h.result });
  } catch (err) {
    const cancelled = (err as Error).name === 'AbortError';
    send({ type: 'error', id: m.id, message: (err as Error).message, cancelled });
  } finally {
    jobs.delete(m.id);
  }
};
