import type { Lut3D } from './types';

const VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * Extension point: add new grading steps by inserting GLSL between "src" and "out".
 * (For multi-pass effects, chain additional programs in GlRenderer.render.)
 */
const FRAG = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVideo;
uniform sampler3D uLut;
uniform float uSize;
uniform vec3 uDomMin;
uniform vec3 uDomMax;
uniform float uStrength;
void main() {
  vec3 src = texture(uVideo, vUv).rgb;
  vec3 n = clamp((src - uDomMin) / (uDomMax - uDomMin), 0.0, 1.0);
  vec3 uvw = n * ((uSize - 1.0) / uSize) + 0.5 / uSize; // texel-centre mapping
  vec3 graded = texture(uLut, uvw).rgb;
  outColor = vec4(mix(src, graded, uStrength), 1.0);
}`;

export interface RenderParams { strength: number }

export class GlRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private videoTex: WebGLTexture;
  private lutTex: WebGLTexture;
  private u: Record<string, WebGLUniformLocation | null> = {};

  constructor(readonly canvas: OffscreenCanvas, lut: Lut3D) {
    const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.program = this.link(VERT, FRAG);
    for (const n of ['uVideo', 'uLut', 'uSize', 'uDomMin', 'uDomMax', 'uStrength'])
      this.u[n] = gl.getUniformLocation(this.program, n);

    this.videoTex = this.makeTexture(gl.TEXTURE_2D);
    this.lutTex = this.makeTexture(gl.TEXTURE_3D);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB16F, lut.size, lut.size, lut.size, 0, gl.RGB, gl.FLOAT, lut.data);

    gl.useProgram(this.program);
    gl.uniform1i(this.u.uVideo, 0);
    gl.uniform1i(this.u.uLut, 1);
    gl.uniform1f(this.u.uSize, lut.size);
    gl.uniform3fv(this.u.uDomMin, lut.domainMin);
    gl.uniform3fv(this.u.uDomMax, lut.domainMax);
  }

  render(source: VideoFrame | ImageBitmap | OffscreenCanvas, width: number, height: number, p: RenderParams) {
    const gl = this.gl;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.uniform1f(this.u.uStrength, p.strength);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private makeTexture(target: number) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(target, t);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(target, w, gl.CLAMP_TO_EDGE);
    return t;
  }

  private link(vs: string, fs: string) {
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader error');
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link error');
    return prog;
  }
}
