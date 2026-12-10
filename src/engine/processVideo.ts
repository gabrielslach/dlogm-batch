import {
  ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, canEncodeVideo,
} from 'mediabunny';
import { parseCube } from './lut';
import { GlRenderer } from './renderer';
import type { Codec, ProcessOptions } from './types';

export interface ProcessHandle {
  result: Promise<Blob>;
  cancel: () => Promise<void>;
}

/**
 * Demux -> WebCodecs decode -> WebGL LUT -> WebCodecs encode -> MP4 mux.
 * Audio is passed through/transcoded by mediabunny. Pure function of its inputs;
 * runs on the main thread or inside a Worker.
 */
export function processVideo(
  file: Blob,
  opts: ProcessOptions,
  onProgress?: (p: number) => void,
): ProcessHandle {
  let conversion: Conversion | undefined;
  let renderer: GlRenderer | undefined;
  let cancelled = false;

  const result = (async () => {
    const lut = parseCube(opts.lutText);
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
    const canvas = new OffscreenCanvas(2, 2);
    renderer = new GlRenderer(canvas, lut);
    const strength = opts.strength ?? 1;

    conversion = await Conversion.init({
      input,
      output,
      video: {
        codec: opts.codec,
        bitrate: opts.bitrate,
        // Called once per decoded frame, already rotated to display orientation.
        process: (sample) => {
          const frame = sample.toVideoFrame();
          try {
            renderer!.render(frame, sample.displayWidth, sample.displayHeight, { strength });
          } finally {
            frame.close();
          }
          return canvas;
        },
      },
    });
    if (!conversion.isValid) throw new Error('This file or codec combination cannot be converted on this device.');
    conversion.onProgress = (p) => onProgress?.(p);
    await conversion.execute();
    if (cancelled) throw new DOMException('Cancelled', 'AbortError');
    return new Blob([(output.target as BufferTarget).buffer!], { type: 'video/mp4' });
  })().finally(() => renderer?.dispose());

  return {
    result,
    cancel: async () => { cancelled = true; await conversion?.cancel(); },
  };
}

export async function getSupportedCodecs(): Promise<Codec[]> {
  const out: Codec[] = [];
  for (const c of ['avc', 'hevc'] as const) if (await canEncodeVideo(c)) out.push(c);
  return out;
}
