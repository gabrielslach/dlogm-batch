export type Codec = 'avc' | 'hevc';

export interface Lut3D {
  size: number;
  /** RGB floats, red-fastest (matches .cube + WebGL 3D texture layout). length = size^3 * 3 */
  data: Float32Array;
  domainMin: [number, number, number];
  domainMax: [number, number, number];
}

/** Everything serialisable, so it can cross the worker boundary. */
export interface ProcessOptions {
  lutText: string;
  codec: Codec;
  bitrate: number; // bits per second
  /** 0..1 blend between source and graded image. */
  strength?: number;
}
