import type { Lut3D } from './types';

export function parseCube(text: string): Lut3D {
  let size = 0;
  let domainMin: Lut3D['domainMin'] = [0, 0, 0];
  let domainMax: Lut3D['domainMax'] = [1, 1, 1];
  const values: number[] = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('TITLE')) continue;
    const [key, ...rest] = line.split(/\s+/);
    if (key === 'LUT_3D_SIZE') size = parseInt(rest[0], 10);
    else if (key === 'LUT_1D_SIZE') throw new Error('1D LUTs are not supported');
    else if (key === 'DOMAIN_MIN') domainMin = rest.map(Number) as Lut3D['domainMin'];
    else if (key === 'DOMAIN_MAX') domainMax = rest.map(Number) as Lut3D['domainMax'];
    else if (/^[-+\d.]/.test(key)) values.push(+key, +rest[0], +rest[1]);
  }
  if (!size) throw new Error('Missing LUT_3D_SIZE');
  if (values.length !== size ** 3 * 3) throw new Error(`Expected ${size ** 3} entries, got ${values.length / 3}`);
  return { size, data: new Float32Array(values), domainMin, domainMax };
}
