"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type MutableRefObject,
} from "react";
const cn = (...classes: (string | undefined)[]) => classes.filter(Boolean).join(" ");

export type ParallaxCarouselTheme = "auto" | "light" | "dark";

export interface ParallaxCarouselProps {
  images: string[];
  alts?: string[];
  imageWidth?: number;
  imageHeight?: number;
  gap?: number;
  parallaxIntensity?: number;
  uvScale?: number;
  lerp?: number;
  wheelSensitivity?: number;
  dragSensitivity?: number;
  loop?: boolean;
  snap?: boolean;
  fit?: boolean;
  borderRadius?: number;
  autoplaySpeed?: number;
  pauseOnHover?: boolean;
  hoverLean?: number;
  showProgress?: boolean;
  enableKeyboard?: boolean;
  theme?: ParallaxCarouselTheme;
  onIndexChange?: (index: number) => void;
  onUnavailable?: () => void;
  onImageClick?: (index: number) => void;
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

export interface ParallaxCarouselRef {
  step: (direction: number) => void;
  scrollToIndex: (index: number) => void;
  reset: () => void;
}

interface Settings {
  images: string[];
  imageWidth: number;
  imageHeight: number;
  gap: number;
  parallaxIntensity: number;
  uvScale: number;
  lerp: number;
  wheelSensitivity: number;
  dragSensitivity: number;
  loop: boolean;
  snap: boolean;
  fit: boolean;
  borderRadius: number;
  autoplaySpeed: number;
  pauseOnHover: boolean;
  hoverLean: number;
  enableKeyboard: boolean;
  theme: ParallaxCarouselTheme;
  reduced: boolean;
}

interface Controller {
  sync: () => void;
  step: (direction: number) => void;
  scrollToIndex: (index: number) => void;
  reset: () => void;
  destroy: () => void;
}

interface Slide {
  src: string;
  image: HTMLImageElement | null;
  texture: WebGLTexture | null;
  width: number;
  height: number;
  shown: number;
  hover: number;
  leanX: number;
  leanY: number;
}

type Mode = "idle" | "drag" | "glide" | "spring" | "follow";

type Rgb = [number, number, number];

const DRAG_SMOOTHING = 0.014;
const MAX_SPEED = 6000;
const EDGE_SPRING = 12;
const SNAP_SPRING = 10;
const HOVER_TIME = 0.24;
const LEAN_TIME = 0.12;
const FADE_TIME = 0.32;
const AUTOPLAY_TIME = 0.45;

const VERTEX_SHADER = `#version 300 es
uniform vec2 uCanvas;
uniform vec2 uCenter;
uniform vec2 uExtent;
out vec2 vLocal;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  vLocal = corner * uExtent;
  vec2 point = uCenter + vLocal;
  gl_Position = vec4(point.x / uCanvas.x * 2.0 - 1.0, 1.0 - point.y / uCanvas.y * 2.0, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D uMap;
uniform vec2 uSize;
uniform vec4 uWindow;
uniform float uRadius;
uniform float uImage;
uniform vec3 uBase;
uniform vec4 uRing;
uniform vec4 uEdge;
uniform float uRingGap;
in vec2 vLocal;
out vec4 outColor;

float roundedBox(vec2 p, vec2 extent, float radius) {
  vec2 d = abs(p) - extent + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}

void main() {
  vec2 extent = uSize * 0.5;
  float radius = min(uRadius, min(extent.x, extent.y));
  float d = roundedBox(vLocal, extent, radius);
  float body = clamp(0.5 - d, 0.0, 1.0);
  vec2 uv = uWindow.xy + (vLocal / uSize + 0.5) * uWindow.zw;
  vec4 photo = texture(uMap, uv, -0.35) * uImage;
  vec3 tint = uBase * (1.0 - photo.a) + photo.rgb;
  float edge = clamp(1.0 - abs(d + 0.75), 0.0, 1.0) * uEdge.a;
  tint = mix(tint, uEdge.rgb, edge);
  vec4 color = vec4(tint, 1.0) * body;
  float ringRadius = radius + uRingGap + 1.0;
  float ringDistance = abs(roundedBox(vLocal, extent + uRingGap + 1.0, ringRadius)) - 1.0;
  float ring = clamp(0.5 - ringDistance, 0.0, 1.0) * uRing.a;
  outColor = color + vec4(uRing.rgb, 1.0) * ring * (1.0 - color.a);
}
`;

const subscribeToMotion = (notify: () => void) => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

const readMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const wrap = (value: number, size: number) => ((value % size) + size) % size;

const band = (over: number, size: number) => (1 - 1 / ((over * 0.55) / size + 1)) * size;

const unband = (shown: number, size: number) => {
  const ratio = Math.min(shown / size, 0.98);
  return (size / 0.55) * (ratio / (1 - ratio));
};

const parseRgb = (value: string): Rgb | null => {
  const match = value.match(/[\d.]+/g);
  if (!match || match.length < 3) return null;
  return [Number(match[0]) / 255, Number(match[1]) / 255, Number(match[2]) / 255];
};

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

function createController(
  root: HTMLDivElement,
  canvas: HTMLCanvasElement,
  progress: HTMLDivElement | null,
  settingsRef: MutableRefObject<Settings>,
  select: (index: number) => void,
  change: (index: number) => void,
  unavailable: () => void,
): Controller {
  let lastCenter = -1;
  const doc = root.ownerDocument;
  const win = doc.defaultView ?? window;
  const names = ["uCanvas", "uCenter", "uExtent", "uMap", "uSize", "uWindow", "uRadius", "uImage", "uBase", "uRing", "uEdge", "uRingGap"] as const;
  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let blank: WebGLTexture | null = null;
  let anisotropy: { ext: EXT_texture_filter_anisotropic; max: number } | null = null;
  let maxTexture = 4096;
  let uniform = {} as Record<(typeof names)[number], WebGLUniformLocation | null>;
  let slides: Slide[] = [];
  let width = 0;
  let height = 0;
  let dpr = 1;
  let planeW = 0;
  let planeH = 0;
  let stride = 1;
  let radius = 0;
  let pos = 0;
  let target = 0;
  let velocity = 0;
  let goal = 0;
  let omega = SNAP_SPRING;
  let auto = 0;
  let mode: Mode = "idle";
  let raf = 0;
  let last = 0;
  let destroyed = false;
  let visible = true;
  let dark = true;
  let base: Rgb = [0.106, 0.106, 0.11];
  let ink: Rgb = [0.98, 0.98, 0.98];
  let ring = 0;
  let focused = false;
  let pointerId = -1;
  let pressX = 0;
  let pressY = 0;
  let originX = 0;
  let originRaw = 0;
  let dragging = false;
  let caught = false;
  let hovering = false;
  let pointerX = -1;
  let pointerY = -1;
  let cursor = "";
  let history: [number, number][] = [];
  let wheelTimer = 0;
  let wheelOrigin = 0;
  let dirty = true;
  let measured = false;

  const now = () => win.performance.now();

  const count = () => slides.length;

  const range = (): [number, number] => {
    const span = Math.max(0, (count() - 1) * stride);
    const inset = width / 2 - planeW / 2 - Math.max(16, stride - planeW);
    const low = inset;
    const high = span - inset;
    return low > high ? [span / 2, span / 2] : [low, high];
  };

  const looping = () => settingsRef.current.loop && count() > 0;

  const followTime = () => {
    const amount = clamp(settingsRef.current.lerp, 0.005, 0.95);
    return -1 / (60 * Math.log(1 - amount));
  };

  const glideTime = () => clamp(0.026 / clamp(settingsRef.current.lerp, 0.005, 0.95), 0.12, 0.9);

  const shownPos = (raw: number) => {
    if (looping()) return raw;
    const [low, high] = range();
    if (raw < low) return low - band(low - raw, Math.max(width, 1));
    if (raw > high) return high + band(raw - high, Math.max(width, 1));
    return raw;
  };

  const rawPos = (shown: number) => {
    if (looping()) return shown;
    const [low, high] = range();
    if (shown < low) return low - unband(low - shown, Math.max(width, 1));
    if (shown > high) return high + unband(shown - high, Math.max(width, 1));
    return shown;
  };

  const bounded = (value: number) => {
    if (looping()) return value;
    const [low, high] = range();
    return clamp(value, low, high);
  };

  const upload = (slide: Slide) => {
    if (!gl || !slide.image || slide.texture) return;
    const image = slide.image;
    let source: TexImageSource = image;
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    if (longest > maxTexture) {
      const scale = maxTexture / longest;
      const scaled = doc.createElement("canvas");
      scaled.width = Math.max(1, Math.floor(image.naturalWidth * scale));
      scaled.height = Math.max(1, Math.floor(image.naturalHeight * scale));
      scaled.getContext("2d")?.drawImage(image, 0, 0, scaled.width, scaled.height);
      source = scaled;
    }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, anisotropy.max));
    gl.generateMipmap(gl.TEXTURE_2D);
    slide.texture = texture;
    slide.width = image.naturalWidth || 1;
    slide.height = image.naturalHeight || 1;
  };

  const setup = () => {
    gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return;
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const next = vertex && fragment ? gl.createProgram() : null;
    if (!vertex || !fragment || !next) {
      gl = null;
      return;
    }
    gl.attachShader(next, vertex);
    gl.attachShader(next, fragment);
    gl.linkProgram(next);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(next, gl.LINK_STATUS)) {
      gl = null;
      return;
    }
    program = next;
    const context = gl;
    uniform = Object.fromEntries(names.map((name) => [name, context.getUniformLocation(next, name)])) as typeof uniform;
    vao = gl.createVertexArray();
    const ext = gl.getExtension("EXT_texture_filter_anisotropic");
    anisotropy = ext ? { ext, max: gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number } : null;
    maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    blank = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    slides.forEach((slide) => {
      slide.texture = null;
      upload(slide);
    });
  };

  const load = (slide: Slide) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      if (destroyed || !slides.includes(slide)) return;
      slide.image = image;
      upload(slide);
      if (settingsRef.current.reduced) slide.shown = 1;
      dirty = true;
      wake();
    };
    image.src = slide.src;
  };

  const syncSlides = () => {
    const sources = settingsRef.current.images;
    const kept = new Map(slides.map((slide) => [slide.src, slide]));
    const next = sources.map((src) => {
      const found = kept.get(src);
      if (found) {
        kept.delete(src);
        return found;
      }
      const slide: Slide = { src, image: null, texture: null, width: 1, height: 1, shown: 0, hover: 0, leanX: 0, leanY: 0 };
      load(slide);
      return slide;
    });
    kept.forEach((slide) => {
      if (gl && slide.texture) gl.deleteTexture(slide.texture);
    });
    slides = next;
  };

  const readTheme = () => {
    const settings = settingsRef.current;
    if (settings.theme === "auto") {
      const rgb = parseRgb(win.getComputedStyle(root).color);
      dark = rgb ? 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.5 : true;
    } else {
      dark = settings.theme === "dark";
    }
    base = dark ? [0.106, 0.106, 0.11] : [0.925, 0.925, 0.933];
    ink = dark ? [0.98, 0.98, 0.98] : [0.04, 0.04, 0.04];
    root.style.setProperty("--pc-ink", dark ? "#FAFAFA" : "#0A0A0A");
    dirty = true;
  };

  const measure = () => {
    const settings = settingsRef.current;
    const previous = stride;
    width = root.clientWidth;
    height = root.clientHeight;
    dpr = Math.min(win.devicePixelRatio || 1, 2);
    const w = Math.max(1, settings.imageWidth);
    const h = Math.max(1, settings.imageHeight);
    const scale = settings.fit ? Math.min(1, Math.max(height - 48, 40) / h, Math.max(width * 0.86, 40) / w) : 1;
    planeW = w * scale;
    planeH = h * scale;
    radius = Math.max(0, settings.borderRadius) * scale;
    stride = Math.max(1, planeW + Math.max(0, settings.gap) * scale);
    if (previous !== stride && previous > 1) {
      const factor = stride / previous;
      pos *= factor;
      target *= factor;
      goal *= factor;
      velocity *= factor;
    }
    if (!measured && width > 0) {
      measured = true;
      if (!looping()) pos = target = goal = range()[0];
    } else if (!looping() && mode === "idle") {
      pos = bounded(pos);
      target = pos;
    }
    const cw = Math.max(1, Math.round(width * dpr));
    const ch = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    dirty = true;
  };

  const planeAt = (localX: number, localY: number) => {
    const x = localX - width / 2;
    const y = localY - height / 2;
    if (Math.abs(y) > planeH / 2) return -1;
    const n = count();
    for (let i = 0; i < n; i++) {
      const offset = offsetOf(i);
      if (Math.abs(x - offset) <= planeW / 2) return i;
    }
    return -1;
  };

  const offsetOf = (index: number) => {
    let offset = index * stride - pos;
    if (looping()) {
      const strip = count() * stride;
      offset = wrap(offset + strip / 2, strip) - strip / 2;
    }
    return offset;
  };

  const centerIndex = () => {
    const n = count();
    if (!n) return -1;
    const index = Math.round(pos / stride);
    return looping() ? wrap(index, n) : clamp(index, 0, n - 1);
  };

  const draw = () => {
    if (progress) {
      const [low, high] = range();
      progress.style.transform = `scaleX(${high > low ? clamp((pos - low) / (high - low), 0, 1).toFixed(4) : "1"})`;
    }
    if (!gl || !program || gl.isContextLost()) return;
    const settings = settingsRef.current;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(uniform.uMap, 0);
    gl.uniform2f(uniform.uCanvas, canvas.width, canvas.height);
    gl.uniform3f(uniform.uBase, base[0], base[1], base[2]);
    gl.uniform4f(uniform.uEdge, dark ? 1 : 0, dark ? 1 : 0, dark ? 1 : 0, dark ? 0.07 : 0.08);
    const intensity = Math.max(0, settings.parallaxIntensity);
    const reach = Math.min(Math.max(0, settings.uvScale), (width / 2 + planeW / 2) / Math.max(width, 1));
    const travel = reach * intensity;
    const center = centerIndex();
    const ringGap = 3 * dpr;
    gl.uniform1f(uniform.uRingGap, ringGap);
    const n = count();
    for (let i = 0; i < n; i++) {
      const slide = slides[i];
      const offset = offsetOf(i);
      if (Math.abs(offset) > width / 2 + planeW / 2 + 8) continue;
      const norm = clamp(offset / Math.max(width, 1), -settings.uvScale, settings.uvScale);
      const planeAspect = planeW / planeH;
      const imageAspect = slide.width / slide.height;
      const coverW = Math.max(1, imageAspect / planeAspect);
      const coverH = Math.max(1, planeAspect / imageAspect);
      const zoom = Math.max(1, (1 + 2 * travel) / coverW) * (1 + 0.045 * slide.hover * Math.max(0, settings.hoverLean));
      const spanX = coverW * zoom;
      const spanY = coverH * zoom;
      const slackX = Math.max(0, (spanX - 1) / 2);
      const slackY = Math.max(0, (spanY - 1) / 2);
      const shiftX = clamp(norm * intensity + slide.leanX, -slackX, slackX);
      const shiftY = clamp(slide.leanY, -slackY, slackY);
      const scaleX = 1 / spanX;
      const scaleY = 1 / spanY;
      gl.uniform2f(uniform.uCenter, (width / 2 + offset) * dpr, (height / 2) * dpr);
      // Give adjacent photos a little depth as they slide out of focus.
      const distance = Math.min(1, Math.abs(offset)/stride);
      const depth = settings.reduced ? 1 : 1 - .075 * distance * distance;
      gl.uniform2f(uniform.uSize, planeW * dpr, planeH * depth * dpr);
      gl.uniform2f(uniform.uExtent, (planeW / 2) * dpr + ringGap + 4, (planeH / 2) * dpr + ringGap + 4);
      gl.uniform4f(uniform.uWindow, 0.5 - (0.5 + shiftX) * scaleX, 0.5 - (0.5 + shiftY) * scaleY, scaleX, scaleY);
      gl.uniform1f(uniform.uRadius, radius * dpr);
      gl.uniform1f(uniform.uImage, slide.texture ? slide.shown * (1 - .24 * distance * distance) : 0);
      const ringAmount = i === center ? ring : 0;
      gl.uniform4f(uniform.uRing, ink[0] * ringAmount, ink[1] * ringAmount, ink[2] * ringAmount, ringAmount);
      gl.bindTexture(gl.TEXTURE_2D, slide.texture ?? blank);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };

  const springTo = (destination: number, thrown = false) => {
    const settings = settingsRef.current;
    const end = bounded(destination);
    if (settings.reduced) {
      pos = target = goal = end;
      velocity = 0;
      mode = "idle";
      dirty = true;
      wake();
      return;
    }
    const distance = end - pos;
    omega = SNAP_SPRING;
    if (Math.abs(distance) > 0.5 && velocity !== 0 && Math.sign(distance) === Math.sign(velocity)) {
      const rate = Math.abs(velocity / distance);
      const floor = SNAP_SPRING * clamp(1 - Math.abs(velocity) / 1500, 0, 1);
      omega = thrown ? clamp(SNAP_SPRING, rate, Math.max(rate * 2, floor)) : Math.max(SNAP_SPRING, rate);
    }
    goal = end;
    mode = "spring";
    wake();
  };

  const release = (speed: number) => {
    const settings = settingsRef.current;
    velocity = speed;
    if (settings.snap && count() > 0) {
      // A quick flick advances by one photo, even on a narrow phone.
      const projected = target + clamp(speed * glideTime(), -stride * .55, stride * .55);
      springTo(Math.round(projected / stride) * stride, true);
      return;
    }
    if (settings.reduced) {
      pos = bounded(pos);
      target = pos;
      velocity = 0;
      mode = "idle";
      dirty = true;
      wake();
      return;
    }
    mode = "glide";
    wake();
  };

  const scrollToIndex = (index: number) => {
    const n = count();
    if (!n) return;
    let destination = clamp(Math.round(index), 0, n - 1) * stride;
    if (looping()) {
      const strip = n * stride;
      destination = pos + (wrap(destination - pos + strip / 2, strip) - strip / 2);
    }
    if (mode === "follow") {
      win.clearTimeout(wheelTimer);
      velocity = (target - pos) / followTime();
    } else if (mode !== "spring" && mode !== "glide") {
      velocity = 0;
    }
    springTo(destination);
  };

  const step = (direction: number) => {
    const n = count();
    if (!n) return;
    const from = (mode === "spring" ? goal : mode === "follow" ? target : pos) / stride;
    const index = direction > 0 ? Math.floor(from + 0.001) + 1 : Math.ceil(from - 0.001) - 1;
    if (!looping()) {
      scrollToIndex(index);
      return;
    }
    if (mode === "follow") {
      win.clearTimeout(wheelTimer);
      velocity = (target - pos) / followTime();
    } else if (mode !== "spring" && mode !== "glide") {
      velocity = 0;
    }
    springTo(index * stride);
  };

  const frame = (time: number) => {
    raf = 0;
    if (destroyed || !visible) {
      last = 0;
      return;
    }
    const dt = last ? Math.min((time - last) / 1000, 1 / 20) : 1 / 60;
    last = time;
    const settings = settingsRef.current;
    const before = pos;
    let busy = false;
    const paused =
      settings.reduced ||
      settings.autoplaySpeed === 0 ||
      (settings.pauseOnHover && hovering) ||
      focused ||
      mode === "drag" ||
      pointerId !== -1 ||
      (!looping() && pos >= range()[1] - 0.5);
    const autoGoal = paused ? 0 : settings.autoplaySpeed;
    if (auto !== autoGoal) {
      auto = settings.reduced ? autoGoal : autoGoal + (auto - autoGoal) * Math.exp(-dt / AUTOPLAY_TIME);
      if (Math.abs(auto - autoGoal) < 0.05) auto = autoGoal;
    }
    if (mode === "drag") {
      const ease = settings.reduced ? 1 : 1 - Math.exp(-dt / DRAG_SMOOTHING);
      pos += (target - pos) * ease;
      if (Math.abs(target - pos) < 0.01) pos = target;
      else busy = true;
    } else if (mode === "glide") {
      const tau = glideTime();
      const [low, high] = range();
      let left = dt;
      while (left > 1e-6) {
        const h = Math.min(left, 1 / 240);
        left -= h;
        if (!looping() && (pos < low || pos > high)) {
          const edge = pos < low ? low : high;
          velocity += (-EDGE_SPRING * EDGE_SPRING * (pos - edge) - 2 * EDGE_SPRING * velocity) * h;
        } else {
          velocity *= Math.exp(-h / tau);
        }
        pos += velocity * h;
      }
      const inside = looping() || (pos >= low - 0.25 && pos <= high + 0.25);
      if (inside && Math.abs(velocity) < 4) {
        pos = bounded(pos);
        target = pos;
        velocity = 0;
        mode = "idle";
      } else {
        busy = true;
      }
    } else if (mode === "spring") {
      let left = dt;
      while (left > 1e-6) {
        const h = Math.min(left, 1 / 240);
        left -= h;
        velocity += (omega * omega * (goal - pos) - 2 * omega * velocity) * h;
        pos += velocity * h;
      }
      if (Math.abs(goal - pos) < 0.05 && Math.abs(velocity) < 2) {
        pos = target = goal;
        velocity = 0;
        mode = "idle";
      } else {
        busy = true;
      }
    } else if (mode === "follow") {
      const ease = settings.reduced ? 1 : 1 - Math.exp(-dt / followTime());
      pos += (target - pos) * ease;
      if (Math.abs(target - pos) < 0.02) pos = target;
      else busy = true;
    }
    if (auto !== 0 && (mode === "idle" || mode === "follow")) {
      const move = auto * dt;
      pos += move;
      target += move;
      if (!looping()) {
        const high = range()[1];
        if (pos > high) {
          pos = target = high;
          auto = 0;
        }
      }
      busy = true;
    }
    if (auto !== autoGoal) busy = true;
    if (pos !== before) dirty = true;
    const hoveredIndex = mode === "idle" || mode === "follow" ? (pointerX >= 0 ? planeAt(pointerX, pointerY) : -1) : -1;
    const n = count();
    for (let i = 0; i < n; i++) {
      const slide = slides[i];
      const hoverGoal = i === hoveredIndex && !settings.reduced && settings.hoverLean > 0 ? 1 : 0;
      let leanXGoal = 0;
      let leanYGoal = 0;
      if (hoverGoal) {
        const lx = clamp((pointerX - width / 2 - offsetOf(i)) / planeW, -0.5, 0.5);
        const ly = clamp((pointerY - height / 2) / planeH, -0.5, 0.5);
        const strength = Math.max(0, settings.hoverLean);
        leanXGoal = lx * 0.05 * strength;
        leanYGoal = ly * 0.03 * strength;
      }
      const shownGoal = slide.texture ? 1 : 0;
      if (slide.shown !== shownGoal) {
        slide.shown = settings.reduced ? shownGoal : shownGoal + (slide.shown - shownGoal) * Math.exp(-dt / FADE_TIME);
        if (Math.abs(slide.shown - shownGoal) < 0.003) slide.shown = shownGoal;
        dirty = true;
        busy = true;
      }
      if (slide.hover !== hoverGoal) {
        slide.hover = hoverGoal + (slide.hover - hoverGoal) * Math.exp(-dt / HOVER_TIME);
        if (Math.abs(slide.hover - hoverGoal) < 0.002) slide.hover = hoverGoal;
        dirty = true;
        busy = true;
      }
      if (slide.leanX !== leanXGoal || slide.leanY !== leanYGoal) {
        const keep = Math.exp(-dt / (hoverGoal ? LEAN_TIME : HOVER_TIME));
        slide.leanX = leanXGoal + (slide.leanX - leanXGoal) * keep;
        slide.leanY = leanYGoal + (slide.leanY - leanYGoal) * keep;
        if (Math.abs(slide.leanX - leanXGoal) < 0.0002 && Math.abs(slide.leanY - leanYGoal) < 0.0002) {
          slide.leanX = leanXGoal;
          slide.leanY = leanYGoal;
        }
        dirty = true;
        busy = true;
      }
    }
    const ringGoal = focused ? 1 : 0;
    if (ring !== ringGoal) {
      ring = settings.reduced ? ringGoal : ringGoal + (ring - ringGoal) * Math.exp(-dt / 0.12);
      if (Math.abs(ring - ringGoal) < 0.01) ring = ringGoal;
      dirty = true;
      busy = true;
    }
    const nextCursor = dragging ? "grabbing" : hoveredIndex >= 0 && hoveredIndex !== centerIndex() ? "pointer" : "";
    if (nextCursor !== cursor) {
      cursor = nextCursor;
      root.style.cursor = nextCursor;
    }
    if (dirty) {
      const center = centerIndex();
      if (center >= 0 && center !== lastCenter) {
        lastCenter = center;
        change(center);
      }
      draw();
      dirty = false;
    }
    if (busy) wake();
    else last = 0;
  };

  const wake = () => {
    if (!raf && !destroyed && visible) raf = win.requestAnimationFrame(frame);
  };

  const speedFrom = (time: number) => {
    const recent = history.filter((entry) => time - entry[0] <= 100);
    if (recent.length < 2 || time - recent[recent.length - 1][0] > 80) return 0;
    const first = recent[0];
    const final = recent[recent.length - 1];
    const span = Math.max((final[0] - first[0]) / 1000, 0.012);
    return clamp((final[1] - first[1]) / span, -MAX_SPEED, MAX_SPEED);
  };

  const onDown = (event: PointerEvent) => {
    if (pointerId !== -1 || (event.pointerType === "mouse" && event.button !== 0)) return;
    pointerId = event.pointerId;
    pressX = event.clientX;
    pressY = event.clientY;
    dragging = false;
    caught = false;
    if (mode === "glide" || mode === "spring" || mode === "follow") {
      const speed = mode === "follow" ? (target - pos) / followTime() : velocity;
      caught = Math.abs(speed) > 30;
      win.clearTimeout(wheelTimer);
      target = pos;
      velocity = 0;
      mode = "drag";
    }
    auto = 0;
    wake();
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== "touch") {
      const rect = root.getBoundingClientRect();
      pointerX = event.clientX - rect.left;
      pointerY = event.clientY - rect.top;
    }
    if (event.pointerId !== pointerId) {
      wake();
      return;
    }
    if (!dragging) {
      const threshold = event.pointerType === "mouse" ? 3 : 6;
      if (Math.hypot(event.clientX - pressX, event.clientY - pressY) < threshold) return;
      // Let a vertical gesture pass to the document before capturing a swipe.
      if (Math.abs(event.clientY - pressY) >= Math.abs(event.clientX - pressX)) {
        pointerId = -1;
        if (mode === "drag") release(0);
        return;
      }
      dragging = true;
      mode = "drag";
      originX = pressX;
      originRaw = rawPos(pos);
      target = pos;
      velocity = 0;
      history = [];
      root.setAttribute("data-dragging", "");
      try {
        root.setPointerCapture(pointerId);
      } catch {}
    }
    target = shownPos(originRaw - (event.clientX - originX) * settingsRef.current.dragSensitivity);
    history.push([now(), target]);
    if (history.length > 24) history.shift();
    wake();
  };

  const finish = (event: PointerEvent, cancelled: boolean) => {
    if (event.pointerId !== pointerId) return;
    pointerId = -1;
    const settings = settingsRef.current;
    if (dragging) {
      dragging = false;
      root.removeAttribute("data-dragging");
      if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId);
      release(cancelled || settings.reduced ? 0 : speedFrom(now()));
      return;
    }
    const held = caught;
    caught = false;
    if (mode === "drag") release(0);
    if (cancelled || held) return;
    const rect = root.getBoundingClientRect();
    const index = planeAt(event.clientX - rect.left, event.clientY - rect.top);
    if (index < 0) return;
    if (index === centerIndex()) {
      select(index);
      return;
    }
    scrollToIndex(index);
  };

  const onUp = (event: PointerEvent) => finish(event, false);
  const onCancel = (event: PointerEvent) => finish(event, true);
  const onLost = (event: PointerEvent) => {
    if (event.target === root && event.pointerId === pointerId) finish(event, true);
  };

  const onEnter = (event: PointerEvent) => {
    if (event.pointerType !== "touch") hovering = true;
    wake();
  };

  const onLeave = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    hovering = false;
    pointerX = -1;
    pointerY = -1;
    wake();
  };

  const endWheel = () => {
    if (mode !== "follow") return;
    if (settingsRef.current.snap) {
      velocity = (target - pos) / followTime();
      const direction = Math.sign(target - wheelOrigin);
      const index = direction > 0 ? Math.ceil(target / stride - 0.1) : direction < 0 ? Math.floor(target / stride + 0.1) : Math.round(target / stride);
      springTo(index * stride, true);
    }
  };

  const onWheel = (event: WheelEvent) => {
    const settings = settingsRef.current;
    if (settings.wheelSensitivity <= 0 || event.ctrlKey || dragging || pointerId !== -1) return;
    let dx = event.deltaX;
    let dy = event.deltaY;
    if (event.deltaMode === 1) {
      dx *= 16;
      dy *= 16;
    } else if (event.deltaMode === 2) {
      dx *= width;
      dy *= height;
    }
    // Leave vertical wheel gestures to the page.
    if (Math.abs(dx) <= Math.abs(dy)) return;
    const delta = dx;
    if (!delta) return;
    const base = mode === "follow" ? target : pos;
    const next = bounded(base + delta * settings.wheelSensitivity);
    if (Math.abs(next - base) < 0.5 && !looping()) return;
    event.preventDefault();
    if (mode !== "follow") {
      wheelOrigin = mode === "spring" ? goal : pos;
      velocity = 0;
    }
    target = next;
    mode = "follow";
    if (settings.reduced) pos = target;
    win.clearTimeout(wheelTimer);
    wheelTimer = win.setTimeout(endWheel, 150);
    wake();
  };

  const onKey = (event: KeyboardEvent) => {
    if (!settingsRef.current.enableKeyboard || event.altKey || event.metaKey || event.ctrlKey) return;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => step(-1),
      ArrowRight: () => step(1),
      Home: () => scrollToIndex(0),
      End: () => scrollToIndex(count() - 1),
      Enter: () => {
        const index = centerIndex();
        if (index >= 0) select(index);
      },
    };
    const run = keys[event.key];
    if (!run || ((event.key === "Home" || event.key === "End") && looping())) return;
    event.preventDefault();
    run();
  };

  const onFocus = () => {
    focused = root.matches(":focus-visible");
    wake();
  };

  const onBlur = () => {
    focused = false;
    wake();
  };

  const onDragStart = (event: Event) => event.preventDefault();

  const onVisibility = () => {
    last = 0;
    if (!doc.hidden) wake();
  };

  const onContextLost = (event: Event) => {
    event.preventDefault();
    unavailable();
    gl = null;
    program = null;
    slides.forEach((slide) => {
      slide.texture = null;
    });
  };

  const onContextRestored = () => {
    setup();
    dirty = true;
    wake();
  };

  setup();
  if (!program) unavailable();
  syncSlides();
  readTheme();
  measure();

  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerup", onUp);
  root.addEventListener("pointercancel", onCancel);
  root.addEventListener("lostpointercapture", onLost);
  root.addEventListener("pointerenter", onEnter);
  root.addEventListener("pointerleave", onLeave);
  if (settingsRef.current.wheelSensitivity > 0) root.addEventListener("wheel", onWheel, { passive: false });
  root.addEventListener("keydown", onKey);
  root.addEventListener("focus", onFocus);
  root.addEventListener("blur", onBlur);
  root.addEventListener("dragstart", onDragStart);
  doc.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  const resizeObserver = new ResizeObserver(() => {
    measure();
    wake();
  });
  resizeObserver.observe(root);

  const intersection = new IntersectionObserver(
    ([entry]) => {
      visible = entry?.isIntersecting ?? true;
      last = 0;
      if (visible) {
        dirty = true;
        wake();
      }
    },
    { threshold: [0, 0.5] },
  );
  intersection.observe(root);

  const themeObserver = new MutationObserver(() => {
    readTheme();
    wake();
  });
  themeObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });

  wake();

  return {
    sync: () => {
      syncSlides();
      readTheme();
      measure();
      wake();
    },
    step,
    scrollToIndex,
    reset: () => {
      win.clearTimeout(wheelTimer);
      pos = target = goal = looping() ? 0 : range()[0];
      velocity = 0;
      mode = "idle";
      dirty = true;
      wake();
    },
    destroy: () => {
      destroyed = true;
      if (raf) win.cancelAnimationFrame(raf);
      win.clearTimeout(wheelTimer);
      resizeObserver.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onCancel);
      root.removeEventListener("lostpointercapture", onLost);
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("keydown", onKey);
      root.removeEventListener("focus", onFocus);
      root.removeEventListener("blur", onBlur);
      root.removeEventListener("dragstart", onDragStart);
      doc.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      if (gl) {
        const context = gl;
        slides.forEach((slide) => {
          if (slide.texture) context.deleteTexture(slide.texture);
        });
        if (blank) context.deleteTexture(blank);
        if (vao) context.deleteVertexArray(vao);
        if (program) context.deleteProgram(program);
      }
    },
  };
}

const ParallaxCarousel = forwardRef<ParallaxCarouselRef, ParallaxCarouselProps>(
  (
    {
      images,
      alts,
      imageWidth = 420,
      imageHeight = 560,
      gap = 32,
      parallaxIntensity = 0.4,
      uvScale = 0.85,
      lerp = 0.08,
      wheelSensitivity = 1,
      dragSensitivity = 1,
      loop = false,
      snap = false,
      fit = true,
      borderRadius = 16,
      autoplaySpeed = 0,
      pauseOnHover = true,
      hoverLean = 1,
      showProgress = true,
      enableKeyboard = true,
      theme = "auto",
      onImageClick,
      onIndexChange,
      onUnavailable,
      ariaLabel = "Parallax carousel",
      className,
      style,
    },
    ref,
  ) => {
    const rootRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const progressRef = useRef<HTMLDivElement>(null);
    const controllerRef = useRef<Controller | null>(null);
    const clickRef = useRef(onImageClick);
    const callbacks = useRef({onIndexChange,onUnavailable});
    const reduced = useSyncExternalStore(subscribeToMotion, readMotion, () => false);
    const progressShown = showProgress && !loop;

    const settings: Settings = {
      images,
      imageWidth,
      imageHeight,
      gap,
      parallaxIntensity,
      uvScale,
      lerp,
      wheelSensitivity,
      dragSensitivity,
      loop,
      snap,
      fit,
      borderRadius,
      autoplaySpeed,
      pauseOnHover,
      hoverLean,
      enableKeyboard,
      theme,
      reduced,
    };
    const settingsRef = useRef(settings);

    useEffect(() => {
      settingsRef.current = settings;
      clickRef.current = onImageClick;
      callbacks.current = {onIndexChange,onUnavailable};
      controllerRef.current?.sync();
    });

    useEffect(() => {
      const root = rootRef.current;
      const canvas = canvasRef.current;
      if (!root || !canvas) return;
      const controller = createController(root, canvas, progressRef.current, settingsRef, (index) => clickRef.current?.(index), (index) => callbacks.current.onIndexChange?.(index), () => callbacks.current.onUnavailable?.());
      controllerRef.current = controller;
      return () => {
        controller.destroy();
        controllerRef.current = null;
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        step: (direction: number) => controllerRef.current?.step(direction),
        scrollToIndex: (index: number) => controllerRef.current?.scrollToIndex(index),
        reset: () => controllerRef.current?.reset(),
      }),
      [],
    );

    return (
      <div
        ref={rootRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={ariaLabel}
        tabIndex={enableKeyboard ? 0 : undefined}
        className={cn(
          "relative h-full w-full cursor-grab touch-pan-y overflow-hidden outline-none select-none [-webkit-tap-highlight-color:transparent] data-[dragging]:cursor-grabbing",
          className,
        )}
        style={style}
      >
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 block h-full w-full" />
        <ul className="sr-only">
          {images.map((src, index) => (
            <li key={`${index}-${src}`}>{alts?.[index] ?? `Image ${index + 1} of ${images.length}`}</li>
          ))}
        </ul>
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute bottom-4 left-1/2 h-0.5 w-32 -translate-x-1/2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--pc-ink,currentColor)_14%,transparent)]",
            !progressShown && "hidden",
          )}
        >
          <div
            ref={progressRef}
            className="h-full w-full origin-left rounded-full bg-[color-mix(in_oklab,var(--pc-ink,currentColor)_78%,transparent)]"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      </div>
    );
  },
);

ParallaxCarousel.displayName = "ParallaxCarousel";

export { ParallaxCarousel };
export default ParallaxCarousel;
