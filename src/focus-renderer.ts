// Adapted from Softfocus Astro. Keep idle flow below the entrance lettering.
export interface FocusSources {
  light: string;
  dark: string;
  mask: string;
}

export interface FocusFit {
  focus: [number, number];
  zoom: number;
}

export interface FocusRenderer {
  ready: Promise<void>;
  setDark: (dark: boolean) => void;
  setFit: (fit: FocusFit) => void;
  setFade: (start: number, end: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  startIntro: (at: number) => void;
  destroy: () => void;
}

interface Options {
  sources: FocusSources;
  dark: boolean;
  fit: FocusFit;
  reducedMotion: boolean;
  intro: boolean;
}

const MAX_DPR = 1;
const SIM_CELL = 6;
const MAX_SPEED = 3200;
const INTRO_MS = 2200;
const SWAP_MS = 800;

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const CURL = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uFlow;
uniform vec2 uTexel;
void main() {
  float l = texture(uFlow, vUv - vec2(uTexel.x, 0.0)).y;
  float r = texture(uFlow, vUv + vec2(uTexel.x, 0.0)).y;
  float b = texture(uFlow, vUv - vec2(0.0, uTexel.y)).x;
  float t = texture(uFlow, vUv + vec2(0.0, uTexel.y)).x;
  outColor = vec4(0.5 * ((r - l) - (t - b)), 0.0, 0.0, 1.0);
}`;

const UPDATE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uFlow;
uniform sampler2D uCurl;
uniform vec2 uTexel;
uniform vec2 uSize;
uniform float uDt;
uniform float uDecay;
uniform float uRelax;
uniform float uVorticity;
uniform vec2 uPointer;
uniform vec2 uPointerVelocity;
uniform float uPointerStrength;
uniform float uRadius;
uniform float uMaxSpeed;
uniform float uMaxShift;
void main() {
  vec2 v0 = texture(uFlow, vUv).xy;
  vec2 back = vUv - v0 * uDt / uSize;
  vec4 s = texture(uFlow, back);
  vec4 n = texture(uFlow, back + vec2(uTexel.x, 0.0))
    + texture(uFlow, back - vec2(uTexel.x, 0.0))
    + texture(uFlow, back + vec2(0.0, uTexel.y))
    + texture(uFlow, back - vec2(0.0, uTexel.y));
  s = mix(s, n * 0.25, vec4(0.2, 0.2, 0.32, 0.32));
  vec2 v = s.xy;
  vec2 shift = s.zw;
  float cl = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x;
  float cr = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x;
  float cb = texture(uCurl, vUv - vec2(0.0, uTexel.y)).x;
  float ct = texture(uCurl, vUv + vec2(0.0, uTexel.y)).x;
  float c = texture(uCurl, vUv).x;
  vec2 grad = vec2(abs(cr) - abs(cl), abs(ct) - abs(cb));
  grad /= length(grad) + 1e-4;
  v += vec2(grad.y, -grad.x) * c * uVorticity * uDt;
  v *= uDecay;
  vec2 d = vUv * uSize - uPointer;
  float g = exp(-dot(d, d) / (uRadius * uRadius)) * uPointerStrength;
  v += (uPointerVelocity - v) * g;
  float speed = length(v);
  if (speed > uMaxSpeed) v *= uMaxSpeed / speed;
  shift = (shift + v * uDt * 0.4) * uRelax;
  float reach = length(shift);
  if (reach > uMaxShift) shift *= uMaxShift / reach;
  outColor = vec4(v, shift);
}`;

const RENDER = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uLight;
uniform sampler2D uDark;
uniform sampler2D uFlow;
uniform vec2 uSize;
uniform vec2 uSimSize;
uniform float uDpr;
uniform vec2 uImageSize;
uniform vec2 uFocus;
uniform float uZoom;
uniform vec2 uParallax;
uniform float uIntro;
uniform float uMix;
uniform float uSwap;
uniform vec3 uTopLight;
uniform vec3 uTopDark;
uniform sampler2D uFloorLight;
uniform sampler2D uFloorDark;
uniform vec2 uFade;
uniform sampler2D uMask;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform vec2 uDepth;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float bayer(vec2 c) {
  int x = int(mod(c.x, 4.0));
  int y = int(mod(c.y, 4.0));
  int i = x + y * 4;
  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (m[i] + 0.5) / 16.0;
}

float noise(vec2 x) {
  vec2 i = floor(x);
  vec2 f = fract(x);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

vec2 coverUv(vec2 p) {
  vec2 uv = p / uSize;
  float sa = uSize.x / uSize.y;
  float ia = uImageSize.x / uImageSize.y;
  vec2 scale = sa > ia ? vec2(1.0, ia / sa) : vec2(sa / ia, 1.0);
  vec2 window = scale / (uZoom * (1.0 + 0.06 * (1.0 - uIntro)));
  vec2 center = vec2(
    window.x <= 1.0 ? clamp(uFocus.x, window.x * 0.5, 1.0 - window.x * 0.5) : 0.5,
    window.y <= 1.0 ? clamp(uFocus.y, window.y * 0.5, 1.0 - window.y * 0.5) : 1.0 - window.y * 0.5
  );
  return center + (uv - 0.5) * window + uParallax * min(window, vec2(1.0));
}

vec3 sampleImage(vec2 p) {
  vec2 uv = coverUv(p);
  vec2 safe = clamp(uv, vec2(0.001), vec2(0.999));
  vec3 light = textureLod(uLight, safe, 0.0).rgb;
  vec3 dark = textureLod(uDark, safe, 0.0).rgb;
  vec3 color = mix(light, dark, uMix);
  float above = smoothstep(0.03, -0.06, uv.y);
  if (above > 0.0) {
    vec3 top = mix(uTopLight, uTopDark, uMix);
    float grain = (hash(floor(p * uDpr) + 0.5) - 0.5) * mix(0.022, 0.012, uMix);
    color = mix(color, top + grain, above);
  }
  return color;
}

vec4 fieldAt(vec2 p) {
  vec2 uv = vec2(p.x / uSize.x, 1.0 - p.y / uSize.y);
  vec2 o = 2.5 / uSimSize;
  vec4 f = textureLod(uFlow, uv, 0.0) * 0.2
    + textureLod(uFlow, uv + vec2(o.x, 0.0), 0.0) * 0.1
    + textureLod(uFlow, uv - vec2(o.x, 0.0), 0.0) * 0.1
    + textureLod(uFlow, uv + vec2(0.0, o.y), 0.0) * 0.1
    + textureLod(uFlow, uv - vec2(0.0, o.y), 0.0) * 0.1
    + textureLod(uFlow, uv + o, 0.0) * 0.1
    + textureLod(uFlow, uv - o, 0.0) * 0.1
    + textureLod(uFlow, uv + vec2(o.x, -o.y), 0.0) * 0.1
    + textureLod(uFlow, uv + vec2(-o.x, o.y), 0.0) * 0.1;
  return vec4(f.x, -f.y, f.z, -f.w);
}

vec2 flowAt(vec2 p) {
  vec2 v = textureLod(uFlow, vec2(p.x / uSize.x, 1.0 - p.y / uSize.y), 0.0).xy;
  vec2 d = vec2(v.x, -v.y) * 0.075;
  float l = length(d);
  return l > 240.0 ? d * 240.0 / l : d;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  float smear = pow(1.0 - uIntro, 2.3) + uSwap * 0.55;
  vec2 extra = vec2(-uSize.x * 0.2 * smear, 0.0);
  vec4 field = fieldAt(p);
  vec2 shift = field.zw;
  vec2 disp = field.xy * 0.075;
  float len = length(disp);
  if (len > 240.0) disp *= 240.0 / len;
  disp += extra;
  len = length(disp);
  vec2 origin = p - shift;

  vec3 color;
  if (len < 0.4) {
    color = sampleImage(origin);
  } else {
    float streak = smoothstep(8.0, 120.0, len);
    vec2 q = origin - disp * 0.24;
    vec3 acc = vec3(0.0);
    float total = 0.0;
    for (int i = 0; i < 16; i++) {
      float t = float(i) / 15.0;
      float w = (1.0 - t * 0.7) * (0.8 + 0.2 * cos(6.2832 * t * 3.0));
      vec3 s = sampleImage(q);
      float l = dot(s, vec3(0.299, 0.587, 0.114));
      vec3 vivid = clamp(vec3(l) + (s - vec3(l)) * 1.9, 0.0, 1.0) * (1.0 + 0.35 * t);
      s = mix(s, vivid, streak * smoothstep(0.1, 0.9, t));
      acc += s * w;
      total += w;
      q -= (flowAt(q) + extra) / 15.0;
    }
    color = clamp(acc / total, 0.0, 1.0);
    vec2 dir = disp / len;
    float split = min(len * 0.022, 2.2);
    float k = smoothstep(10.0, 70.0, len) * 0.55;
    vec3 base = sampleImage(origin);
    color.r += (sampleImage(origin + dir * split).r - base.r) * k;
    color.b += (sampleImage(origin - dir * split).b - base.b) * k;
    color = clamp(color, 0.0, 1.0);
  }

  float near = 0.0;
  if (uPointerActive > 0.001) {
    vec2 dpt = p - uPointer;
    near = uPointerActive * exp(-dot(dpt, dpt) / 26000.0);
  }
  float cell = 7.0;
  vec2 grid = p + uDepth;
  vec2 cid = floor(grid / cell);
  vec2 f = fract(grid / cell) - 0.5;
  vec2 center = (cid + 0.5) * cell - uDepth;
  float mask = textureLod(uMask, clamp(coverUv(center), 0.0, 1.0), 0.0).r;
  // Keep the lights shimmering at rest, and develop pixels under the pointer.
  mask = max(mask, near * 0.72);
  if (mask > 0.01) {
    vec2 at = center - shift;
    vec3 src = (sampleImage(at + vec2(-1.75, -1.75)) + sampleImage(at + vec2(1.75, 1.75))) * 0.5;
    float lum = dot(src, vec3(0.299, 0.587, 0.114));
    float chroma = max(max(src.r, src.g), src.b) - min(min(src.r, src.g), src.b);
    float value = mix(
      clamp(chroma * 3.2 + (1.0 - lum) * 0.42 - 0.1, 0.0, 1.0),
      clamp((lum - 0.5) * 1.1 + 0.5, 0.0, 1.0),
      uMix
    );
    float pick = hash(cid * 1.31 + 7.7);
    float level = hash(cid * 2.17 + 14.1);
    value = max(value, near * (0.58 + pick * 0.35));
    float coverage = mix(0.34, 0.8, near);
    float threshold = mix(0.4, 0.18, near);
    float density = clamp(coverage * mix(1.0, 0.25 + value * 1.25, 0.6), 0.0, 1.0);
    float show = smoothstep(pick - 0.14, pick + 0.14, density)
      * smoothstep(threshold, threshold + 0.24, value);
    float b = bayer(cid) * 0.7 + 0.02;
    float ordered = smoothstep(b - 0.14, b + 0.14, value + near * 0.25);
    float alpha = show * ordered * mix(1.0, 0.25 + 0.75 * level, 0.7) * 0.92;
    float wave = 0.5 + 0.5 * sin(uTime * (0.35 + level * 0.55) + pick * 6.2832);
    alpha *= 1.0 - 0.22 * wave;
    alpha *= smoothstep(0.05, 0.6, mask);
    float blur = (1.0 - near * 0.65) * (0.45 + 0.55 * hash(cid * 0.73 + 3.0));
    float edge = max(abs(f.x), abs(f.y));
    float crisp = 1.0 - smoothstep(0.22, 0.4, edge);
    float blob = exp(-dot(f, f) * 7.0) * 0.85;
    float body = mix(crisp, blob, blur);
    float halo = exp(-dot(f, f) * 3.2) * mix(0.25, 0.5, blur) * uMix;
    float peak = max(max(src.r, src.g), max(src.b, 0.08));
    vec3 tint = src / peak;
    vec3 ink = mix(tint * 0.78, mix(mix(tint, vec3(1.0), 0.08), vec3(1.0), 0.5), uMix);
    float under = mask * 0.45 * uMix;
    color = mix(color, color * 0.58, under);
    color = color * (1.0 - alpha * body) + ink * alpha * (body + halo);
  }

  float fade = smoothstep(uFade.x, uFade.y, p.y);
  if (fade > 0.0) {
    float u = clamp(coverUv(p).x, 0.0, 1.0);
    vec3 floorColor = mix(
      textureLod(uFloorLight, vec2(u, 0.5), 0.0).rgb,
      textureLod(uFloorDark, vec2(u, 0.5), 0.0).rgb,
      uMix
    );
    color = mix(color, floorColor, fade * fade * (3.0 - 2.0 * fade));
  }

  outColor = vec4(color, 1.0);
}`;

function compile(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface Program {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

function link(
  gl: WebGL2RenderingContext,
  vertex: WebGLShader,
  source: string,
  names: string[],
): Program | null {
  const fragment = compile(gl, gl.FRAGMENT_SHADER, source);
  const program = gl.createProgram();
  if (!fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, "aPos");
  gl.linkProgram(program);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of names)
    uniforms[name] = gl.getUniformLocation(program, name);
  return { program, uniforms };
}

interface Target {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
}

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function topColor(image: HTMLImageElement): [number, number, number] {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 4;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [0.5, 0.5, 0.5];
  ctx.drawImage(
    image,
    0,
    0,
    image.naturalWidth,
    Math.max(2, Math.round(image.naturalHeight * 0.03)),
    0,
    0,
    64,
    4,
  );
  const data = ctx.getImageData(0, 0, 64, 4).data;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i] ?? 0;
    g += data[i + 1] ?? 0;
    b += data[i + 2] ?? 0;
  }
  const count = data.length / 4;
  return [r / count / 255, g / count / 255, b / count / 255];
}

const FLOOR_SIZE = 256;

function floorProfile(image: HTMLImageElement): Uint8Array {
  const rows = 8;
  const canvas = document.createElement("canvas");
  canvas.width = FLOOR_SIZE;
  canvas.height = rows;
  const out = new Uint8Array(FLOOR_SIZE * 4);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return out.fill(128);
  const h = image.naturalHeight;
  ctx.drawImage(
    image,
    0,
    Math.round(h * 0.9),
    image.naturalWidth,
    Math.round(h * 0.095),
    0,
    0,
    FLOOR_SIZE,
    rows,
  );
  const data = ctx.getImageData(0, 0, FLOOR_SIZE, rows).data;
  const cols: Array<[number, number, number]> = [];
  for (let x = 0; x < FLOOR_SIZE; x++) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let y = 0; y < rows; y++) {
      const i = (y * FLOOR_SIZE + x) * 4;
      r += data[i] ?? 0;
      g += data[i + 1] ?? 0;
      b += data[i + 2] ?? 0;
    }
    cols.push([r / rows, g / rows, b / rows]);
  }
  const lum = cols.map(([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114);
  const sorted = [...lum].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length * 0.6)] ?? 128;
  const valid = lum.map((l) => l >= median * 0.72);
  const filled = cols.map((c) => [...c] as [number, number, number]);
  for (let x = 0; x < FLOOR_SIZE; x++) {
    if (valid[x]) continue;
    let left = x - 1;
    while (left >= 0 && !valid[left]) left--;
    let right = x + 1;
    while (right < FLOOR_SIZE && !valid[right]) right++;
    const a = left >= 0 ? cols[left] : undefined;
    const b = right < FLOOR_SIZE ? cols[right] : undefined;
    const t = a && b ? (x - left) / (right - left) : 0;
    const from = a ?? b ?? [128, 128, 128];
    const to = b ?? a ?? [128, 128, 128];
    filled[x] = [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
    ];
  }
  const radius = 14;
  for (let x = 0; x < FLOOR_SIZE; x++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let k = -radius; k <= radius; k++) {
      const c = filled[Math.min(FLOOR_SIZE - 1, Math.max(0, x + k))];
      if (!c) continue;
      r += c[0];
      g += c[1];
      b += c[2];
      n++;
    }
    out[x * 4] = r / n;
    out[x * 4 + 1] = g / n;
    out[x * 4 + 2] = b / n;
    out[x * 4 + 3] = 255;
  }
  return out;
}

export function createFocusRenderer(
  canvas: HTMLCanvasElement,
  options: Options,
): FocusRenderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "default",
  });
  if (!gl) return null;
  if (!gl.getExtension("EXT_color_buffer_float")) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, VERT);
  if (!vertex) return null;
  const curlProgram = link(gl, vertex, CURL, ["uFlow", "uTexel"]);
  const updateProgram = link(gl, vertex, UPDATE, [
    "uFlow",
    "uCurl",
    "uTexel",
    "uSize",
    "uDt",
    "uDecay",
    "uRelax",
    "uVorticity",
    "uPointer",
    "uPointerVelocity",
    "uPointerStrength",
    "uRadius",
    "uMaxSpeed",
    "uMaxShift",
  ]);
  const renderProgram = link(gl, vertex, RENDER, [
    "uLight",
    "uDark",
    "uFlow",
    "uSize",
    "uSimSize",
    "uDpr",
    "uImageSize",
    "uFocus",
    "uZoom",
    "uParallax",
    "uIntro",
    "uMix",
    "uSwap",
    "uTopLight",
    "uTopDark",
    "uFloorLight",
    "uFloorDark",
    "uFade",
    "uMask",
    "uTime",
    "uPointer",
    "uPointerActive",
    "uDepth",
  ]);
  if (!curlProgram || !updateProgram || !renderProgram) return null;

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const makeTarget = (width: number, height: number): Target | null => {
    const texture = gl.createTexture();
    const framebuffer = gl.createFramebuffer();
    if (!texture || !framebuffer) return null;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      width,
      height,
      0,
      gl.RGBA,
      gl.HALF_FLOAT,
      null,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, framebuffer };
  };
  const freeTarget = (target: Target | null): void => {
    if (!target) return;
    gl.deleteTexture(target.texture);
    gl.deleteFramebuffer(target.framebuffer);
  };

  const textures = { light: gl.createTexture(), dark: gl.createTexture() };
  const floors = { light: gl.createTexture(), dark: gl.createTexture() };
  const uploadFloor = (key: "light" | "dark", pixels: Uint8Array): void => {
    gl.bindTexture(gl.TEXTURE_2D, floors[key]);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      FLOOR_SIZE,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const maskTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, maskTexture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 255]),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const maskImage = new Image();
  maskImage.onload = () => {
    if (state.destroyed) return;
    gl.bindTexture(gl.TEXTURE_2D, maskTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      maskImage,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!state.running) draw(0);
  };
  uploadFloor("light", new Uint8Array(FLOOR_SIZE * 4).fill(230));
  uploadFloor("dark", new Uint8Array(FLOOR_SIZE * 4).fill(20));
  const loaded = { light: false, dark: false };
  const tops = {
    light: [0.82, 0.84, 0.85] as [number, number, number],
    dark: [0.04, 0.05, 0.06] as [number, number, number],
  };
  let imageSize: [number, number] = [16, 9];

  const state = {
    fit: options.fit,
    fade: [1e5, 1e5 + 1] as [number, number],
    reducedMotion: options.reducedMotion,
    ready: false,
    introAt: (options.intro ? null : -Infinity) as number | null,
    running: false,
    visible: true,
    pageVisible: document.visibilityState !== "hidden",
    destroyed: false,
    mix: options.dark ? 1 : 0,
    mixFrom: options.dark ? 1 : 0,
    mixTo: options.dark ? 1 : 0,
    mixAt: -1,
  };

  let width = 1;
  let height = 1;
  let dpr = 1;
  let simW = 1;
  let simH = 1;
  let flow: [Target | null, Target | null] = [null, null];
  let curl: Target | null = null;
  let frameId = 0;
  let last = 0;
  let time = 0;

  const pointer = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    lastX: 0,
    lastY: 0,
    has: false,
    moved: 0,
    idle: 3,
  };
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  let pointerActive = 0;

  const resize = (): void => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    // Limit the cost of the full-screen shader on large displays.
    dpr = Math.min(
      window.devicePixelRatio || 1,
      MAX_DPR,
      Math.sqrt(1600000 / (width * height)),
    );
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const nextW = Math.max(8, Math.ceil(width / SIM_CELL));
    const nextH = Math.max(8, Math.ceil(height / SIM_CELL));
    if (nextW !== simW || nextH !== simH || !flow[0]) {
      simW = nextW;
      simH = nextH;
      freeTarget(flow[0]);
      freeTarget(flow[1]);
      freeTarget(curl);
      flow = [makeTarget(simW, simH), makeTarget(simW, simH)];
      curl = makeTarget(simW, simH);
    }
    if (!state.running) draw(0);
  };

  const pass = (target: Target | null, w: number, h: number): void => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null);
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const simulate = (dt: number): void => {
    const [read, write] = flow;
    if (!read || !write || !curl) return;

    gl.useProgram(curlProgram.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, read.texture);
    gl.uniform1i(curlProgram.uniforms.uFlow!, 0);
    gl.uniform2f(curlProgram.uniforms.uTexel!, 1 / simW, 1 / simH);
    pass(curl, simW, simH);

    const cx = width * state.fit.focus[0];
    const cy = height * 0.69;
    const reachX = width * 0.2;
    const reachY = height * 0.14;
    let px = pointer.x;
    let py = pointer.y;
    let vx = pointer.vx;
    let vy = pointer.vy;
    let strength = pointer.has
      ? Math.min(1, Math.hypot(vx, vy) / 60) * 0.62
      : 0;
    const auto = Math.min(1, Math.max(0, (pointer.idle - 2.6) / 2));
    if (auto > 0) {
      const t = time * 0.55;
      const ax = cx + Math.cos(t) * reachX;
      const ay = cy + Math.sin(t * 1.37) * reachY;
      const avx = -Math.sin(t) * reachX * 0.55;
      const avy = Math.cos(t * 1.37) * reachY * 0.55 * 1.37;
      px = px * (1 - auto) + ax * auto;
      py = py * (1 - auto) + ay * auto;
      vx = vx * (1 - auto) + avx * 2.4 * auto;
      vy = vy * (1 - auto) + avy * 2.4 * auto;
      strength = strength * (1 - auto) + 0.05 * auto;
    }

    gl.useProgram(updateProgram.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, read.texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, curl.texture);
    const u = updateProgram.uniforms;
    gl.uniform1i(u.uFlow!, 0);
    gl.uniform1i(u.uCurl!, 1);
    gl.uniform2f(u.uTexel!, 1 / simW, 1 / simH);
    gl.uniform2f(u.uSize!, width, height);
    gl.uniform1f(u.uDt!, dt);
    gl.uniform1f(u.uDecay!, Math.exp(-dt * 1.45));
    gl.uniform1f(u.uRelax!, Math.exp(-dt * 1.5));
    gl.uniform1f(u.uVorticity!, 26);
    gl.uniform2f(u.uPointer!, px, height - py);
    gl.uniform2f(u.uPointerVelocity!, vx, -vy);
    gl.uniform1f(u.uPointerStrength!, strength);
    gl.uniform1f(u.uRadius!, Math.max(70, Math.min(width, height) * 0.13));
    gl.uniform1f(u.uMaxSpeed!, MAX_SPEED);
    gl.uniform1f(u.uMaxShift!, Math.min(width, height) * 0.075);
    pass(write, simW, simH);
    flow = [write, read];
  };

  const introProgress = (now: number): number => {
    if (state.reducedMotion) return 1;
    if (state.introAt === null) return 0;
    return Math.min(1, Math.max(0, (now - state.introAt) / INTRO_MS));
  };

  const swapState = (now: number): { mix: number; swap: number } => {
    if (state.mixAt < 0 || state.reducedMotion) {
      return { mix: state.mixTo, swap: 0 };
    }
    const t = Math.min(1, Math.max(0, (now - state.mixAt) / SWAP_MS));
    if (t >= 1) state.mixAt = -1;
    return {
      mix: state.mixFrom + (state.mixTo - state.mixFrom) * easeOut(t),
      swap: Math.sin(Math.PI * t),
    };
  };

  const render = (now: number): void => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (!state.ready || !flow[0]) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    const { mix, swap } = swapState(now);
    state.mix = mix;
    gl.useProgram(renderProgram.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(
      gl.TEXTURE_2D,
      loaded.light ? textures.light : textures.dark,
    );
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, loaded.dark ? textures.dark : textures.light);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, flow[0].texture);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, floors.light);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, floors.dark);
    const u = renderProgram.uniforms;
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, maskTexture);
    gl.uniform1i(u.uFloorLight!, 3);
    gl.uniform1i(u.uFloorDark!, 4);
    gl.uniform1i(u.uMask!, 5);
    gl.uniform1f(u.uTime!, time);
    gl.uniform2f(u.uPointer!, pointer.x, pointer.y);
    gl.uniform1f(u.uPointerActive!, pointerActive);
    gl.uniform2f(
      u.uDepth!,
      parallax.x * width * 0.7,
      parallax.y * height * 0.7,
    );
    gl.uniform2f(u.uFade!, state.fade[0], state.fade[1]);
    gl.uniform1i(u.uLight!, 0);
    gl.uniform1i(u.uDark!, 1);
    gl.uniform1i(u.uFlow!, 2);
    gl.uniform2f(u.uSize!, width, height);
    gl.uniform2f(u.uSimSize!, simW, simH);
    gl.uniform1f(u.uDpr!, dpr);
    gl.uniform2f(u.uImageSize!, imageSize[0], imageSize[1]);
    gl.uniform2f(u.uFocus!, state.fit.focus[0], state.fit.focus[1]);
    gl.uniform1f(u.uZoom!, state.fit.zoom);
    gl.uniform2f(u.uParallax!, parallax.x, parallax.y);
    gl.uniform1f(u.uIntro!, introProgress(now));
    gl.uniform1f(u.uMix!, mix);
    gl.uniform1f(u.uSwap!, swap);
    gl.uniform3f(u.uTopLight!, tops.light[0], tops.light[1], tops.light[2]);
    gl.uniform3f(u.uTopDark!, tops.dark[0], tops.dark[1], tops.dark[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const draw = (dt: number): void => {
    const now = performance.now();
    if (!state.reducedMotion && dt > 0) {
      time += dt;
      pointer.idle += dt;
      parallax.x += (parallax.tx - parallax.x) * Math.min(1, dt * 3);
      parallax.y += (parallax.ty - parallax.y) * Math.min(1, dt * 3);
      pointerActive +=
        ((pointer.has ? 1 : 0) - pointerActive) * Math.min(1, dt * 3.5);
      simulate(dt);
      pointer.vx *= Math.exp(-dt * 10);
      pointer.vy *= Math.exp(-dt * 10);
    }
    render(now);
  };

  const tick = (now: number): void => {
    frameId = requestAnimationFrame(tick);
    if (now - pointer.moved > 1800 && state.mixAt < 0 && now - last < 32)
      return;
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    draw(dt);
  };

  const start = (): void => {
    if (
      state.running ||
      state.reducedMotion ||
      !state.ready ||
      !state.visible ||
      !state.pageVisible ||
      state.destroyed
    )
      return;
    state.running = true;
    last = performance.now();
    frameId = requestAnimationFrame(tick);
  };
  const stop = (): void => {
    state.running = false;
    cancelAnimationFrame(frameId);
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (!state.visible || !state.ready || !event.isPrimary) return;
    if (
      event.target instanceof Element &&
      event.target.closest("a,button,header")
    ) {
      onPointerLeave();
      return;
    }
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) * width) / box.width;
    const y = ((event.clientY - box.top) * height) / box.height;
    if (y < 0 || y > height || x < 0 || x > width) {
      onPointerLeave();
      return;
    }
    window.clearTimeout(releaseTimer);
    start();
    if (!pointer.has) {
      pointer.lastX = x;
      pointer.lastY = y;
      pointer.has = true;
    }
    const stamp = performance.now();
    const elapsed = Math.max(8, stamp - pointer.moved) / 1000;
    pointer.moved = stamp;
    pointer.vx += ((x - pointer.lastX) / elapsed - pointer.vx) * 0.6;
    pointer.vy += ((y - pointer.lastY) / elapsed - pointer.vy) * 0.6;
    if (event.type === "pointerdown") {
      pointerActive = 1;
      pointer.vx = 360;
      pointer.vy = -170;
    }
    pointer.x = x;
    pointer.y = y;
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.idle = 0;
    parallax.tx = (x / Math.max(width, 1) - 0.5) * -0.025;
    parallax.ty = (y / Math.max(height, 1) - 0.5) * -0.025;
  };
  const onPointerLeave = (): void => {
    pointer.has = false;
    parallax.tx = 0;
    parallax.ty = 0;
  };
  // Native panning can cancel a pointer immediately. Let the impulse decay
  // without capturing the gesture or blocking scroll, pinch or link activation.
  let releaseTimer = 0;
  const onRelease = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || !pointer.has) return;
    window.clearTimeout(releaseTimer);
    releaseTimer = window.setTimeout(onPointerLeave, 300);
  };
  const onVisibility = (): void => {
    state.pageVisible = document.visibilityState !== "hidden";
    if (state.pageVisible) start();
    else stop();
  };

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(canvas);
  const viewObserver = new IntersectionObserver(
    (entries) => {
      state.visible = entries[entries.length - 1]?.isIntersecting ?? true;
      if (state.visible) start();
      else stop();
    },
    { rootMargin: "120px" },
  );
  viewObserver.observe(canvas);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onRelease, { passive: true });
  window.addEventListener("pointercancel", onRelease, { passive: true });
  window.addEventListener("blur", onPointerLeave);
  document.documentElement.addEventListener("pointerleave", onPointerLeave);
  document.addEventListener("visibilitychange", onVisibility);
  resize();

  const load = (key: "light" | "dark"): Promise<void> =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      const upload = (): void => {
        if (state.destroyed) return;
        gl.bindTexture(gl.TEXTURE_2D, textures[key]);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGB,
          gl.RGB,
          gl.UNSIGNED_BYTE,
          image,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        imageSize = [image.naturalWidth, image.naturalHeight];
        tops[key] = topColor(image);
        uploadFloor(key, floorProfile(image));
        loaded[key] = true;
        if (!state.running) draw(0);
        resolve();
      };
      image.onload = () => {
        image.decode().then(upload, upload);
      };
      image.onerror = () => reject(new Error(key));
      image.src = options.sources[key];
    });

  if (options.sources.mask) maskImage.src = options.sources.mask;
  const first = options.dark ? "dark" : "light";
  const second = options.dark ? "light" : "dark";
  let secondStarted = false;
  const loadSecond = (): void => {
    if (
      secondStarted ||
      state.destroyed ||
      options.sources.light === options.sources.dark
    )
      return;
    secondStarted = true;
    void load(second).catch(() => undefined);
  };
  const ready = load(first).then(() => {
    if (state.destroyed) return;
    state.ready = true;
    draw(0);
    start();
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(loadSecond, { timeout: 4000 });
    } else {
      window.setTimeout(loadSecond, 2500);
    }
  });

  return {
    ready,
    setDark(dark) {
      if ((dark ? "dark" : "light") === second) loadSecond();
      const target = dark ? 1 : 0;
      if (target === state.mixTo) return;
      state.mixFrom = state.mix;
      state.mixTo = target;
      state.mixAt = performance.now();
      if (!state.running) draw(0);
    },
    setFit(fit) {
      state.fit = fit;
      if (!state.running) draw(0);
    },
    setFade(start, end) {
      state.fade = [start, end];
      if (!state.running) draw(0);
    },
    setReducedMotion(reduced) {
      state.reducedMotion = reduced;
      if (reduced) {
        stop();
        draw(0);
      } else {
        start();
      }
    },
    startIntro(at) {
      state.introAt = at;
      if (!state.running) draw(0);
    },
    destroy() {
      state.destroyed = true;
      stop();
      resizeObserver.disconnect();
      viewObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.clearTimeout(releaseTimer);
      window.removeEventListener("pointerdown", onPointerMove);
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onRelease);
      window.removeEventListener("blur", onPointerLeave);
      document.documentElement.removeEventListener(
        "pointerleave",
        onPointerLeave,
      );
      document.removeEventListener("visibilitychange", onVisibility);
      freeTarget(flow[0]);
      freeTarget(flow[1]);
      freeTarget(curl);
      gl.deleteTexture(textures.light);
      gl.deleteTexture(textures.dark);
      gl.deleteTexture(floors.light);
      gl.deleteTexture(floors.dark);
      gl.deleteTexture(maskTexture);
      gl.deleteBuffer(quad);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(curlProgram.program);
      gl.deleteProgram(updateProgram.program);
      gl.deleteProgram(renderProgram.program);
      gl.deleteShader(vertex);
    },
  };
}
