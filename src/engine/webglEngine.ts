import { EFFECTS_LIST, FILTER_PRESETS } from '../data/presets';
import type {
  Adjustments,
  EffectKey,
  FilterPreset,
  StickerItem,
  TextOverlayConfig,
  TransitionType,
} from '../types/editor';

const VERTEX_SHADER = `
attribute vec2 p;
varying vec2 u;
void main() {
  u = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 u;
uniform sampler2D t;
uniform float sat, con, bri, fade, str, light, userCon, userSat, warmth, grain, vig, scr, leak, time, vhs, raw;
uniform vec3 tint;
uniform float glitch, crt, stat, lines, rgb, roll, flick, shake, dust, burn, pix, mirror, neg, frame, box, wipe, zoom, wave, kal, glow, duo;

float rnd(vec2 c) {
  return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 q = u;
  if (raw > 0.5 || (wipe > 0.002 && u.x < wipe)) {
    gl_FragColor = texture2D(t, q);
    return;
  }

  if (kal > 0.5) q = 0.5 - abs(q - 0.5);
  q = 0.5 + (q - 0.5) * (1.0 - zoom * 0.075 * (0.5 + 0.5 * sin(time * 4.2)));
  q.x += wave * 0.015 * sin(q.y * 18.0 + time * 3.2);
  if (mirror > 0.5 && q.x > 0.5) q.x = 1.0 - q.x;
  if (crt > 0.5) {
    vec2 d = q - 0.5;
    q = 0.5 + d * (0.94 + 0.24 * dot(d, d));
  }

  float edge = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
  q += shake * 0.0065 * vec2(sin(time * 31.0), cos(time * 43.0));

  float tk = floor(time * 8.0);
  float band = floor(q.y * 14.0);
  q.x += glitch * step(0.8, rnd(vec2(band, tk))) * (rnd(vec2(tk, band)) - 0.5) * 0.14;
  q.y = mix(q.y, fract(q.y + time * 0.18), roll);

  if (pix > 0.5) {
    q = (floor(q * vec2(120.0, 90.0)) + 0.5) / vec2(120.0, 90.0);
  }

  q.x += vhs * str * sin(q.y * 90.0 + time * 8.0) * 0.0012;

  vec3 o = texture2D(t, q).rgb;
  vec3 c = o;

  c.r = mix(c.r, texture2D(t, q + vec2(0.005, 0.0)).r, vhs);
  c.b = mix(c.b, texture2D(t, q - vec2(0.005, 0.0)).b, vhs);

  float split = rgb * 0.012 + glitch * 0.02 * step(0.7, rnd(vec2(tk, 3.0)));
  if (split > 0.0) {
    c.r = texture2D(t, q + vec2(split, 0.0)).r;
    c.b = texture2D(t, q - vec2(split, 0.0)).b;
  }

  // Preset + user color grading
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, sat);
  c = (c - 0.5) * con + 0.5 + bri;
  c *= tint;
  c = c * (1.0 - fade) + fade;
  c = mix(o, c, str);

  // User manual fine grading
  c += light;
  c = (c - 0.5) * userCon + 0.5;
  float l2 = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l2), c, userSat);
  c.r += warmth * 0.14;
  c.b -= warmth * 0.14;

  // Film grain, scratches, light leak, vignette
  float f = floor(time * 18.0);
  c += (rnd(u + fract(f * 0.137)) - 0.5) * grain * 0.35;
  float sx = rnd(vec2(f, 1.0));
  c += step(abs(u.x - sx), 0.0012) * step(0.5, rnd(vec2(f, 2.0))) * scr * 0.6;
  c += vec3(1.0, 0.42, 0.12) * leak * 0.52 * smoothstep(0.7, 0.0, distance(u, vec2(1.05, 0.7 + 0.3 * sin(time * 0.7))));
  c *= 1.0 - vig * smoothstep(0.3, 0.82, distance(u, vec2(0.5)));
  c *= 1.0 - vhs * str * 0.08 * step(0.5, fract(u.y * 240.0));

  // Stylized FX
  c += glow * 0.35 * max(texture2D(t, q + vec2(0.008, 0.008)).rgb + texture2D(t, q - vec2(0.008, 0.008)).rgb - 1.0, 0.0);
  c = mix(c, mix(vec3(0.1, 0.05, 0.35), vec3(1.0, 0.75, 0.35), dot(c, vec3(0.333))), duo);
  c = mix(c, 1.0 - c, neg);
  c = mix(c, vec3(rnd(u * 1.7 + fract(time * 3.1))), stat * 0.25);
  c *= 1.0 - lines * 0.3 * step(0.5, fract(u.y * 160.0));
  c *= 1.0 + flick * (rnd(vec2(f, 5.0)) - 0.5) * 0.18;

  vec2 cell = floor(u * vec2(90.0, 60.0));
  c = mix(c, vec3(0.05), dust * step(0.996, rnd(cell + fract(f * 0.31))));
  c += burn * vec3(1.0, 0.5, 0.15) * smoothstep(0.45, 0.0, distance(u, vec2(0.1 + 0.1 * sin(time), 0.5 + 0.5 * sin(time * 0.9))));

  vec2 e = abs(u - 0.5);
  if (frame > 0.5 && max(e.x - 0.44, e.y - 0.44) > 0.0) c = vec3(0.03);
  if (box > 0.5 && e.y > 0.39) c = vec3(0.0);
  if (wipe > 0.002 && abs(u.x - wipe) < 0.0035) c = vec3(1.0);

  gl_FragColor = vec4(clamp(c * edge, 0.0, 1.0), 1.0);
}
`;

export interface RenderParams {
  preset: FilterPreset;
  adjustments: Adjustments;
  activeEffects: Set<EffectKey>;
  timeSec: number;
  showOriginal: boolean;
  hideWipe?: boolean;
}

export class PuronoWebGLEngine {
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private uniforms = new Map<string, WebGLUniformLocation | null>();
  private texture: WebGLTexture | null;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', {
      preserveDrawingBuffer: true,
      antialias: false,
      alpha: false,
    });
    if (!gl) {
      throw new Error('WebGL is not supported in this browser.');
    }
    this.gl = gl;

    const prog = gl.createProgram();
    if (!prog) throw new Error('Unable to create WebGL program.');
    this.program = prog;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Unable to create WebGL shader.');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);
        throw new Error(`Shader compile error: ${log}`);
      }
      gl.attachShader(prog, shader);
    };

    compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  private getUniform(name: string): WebGLUniformLocation | null {
    if (!this.uniforms.has(name)) {
      this.uniforms.set(name, this.gl.getUniformLocation(this.program, name));
    }
    return this.uniforms.get(name) ?? null;
  }

  private set1f(name: string, value: number) {
    const loc = this.getUniform(name);
    if (loc) this.gl.uniform1f(loc, value);
  }

  public resize(width: number, height: number) {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
  }

  public paint(source: TexImageSource, params: RenderParams) {
    const { gl } = this;
    gl.useProgram(this.program);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);

    const { preset, adjustments, activeEffects, timeSec, showOriginal, hideWipe } = params;

    this.set1f('sat', preset.sat);
    this.set1f('con', preset.con);
    this.set1f('bri', preset.bri);
    this.set1f('fade', preset.fade);
    this.set1f('str', adjustments.strength / 100);
    this.set1f('light', ((adjustments.light - 50) / 50) * 0.28);
    this.set1f('userCon', 1 + ((adjustments.contrast - 50) / 50) * 0.55);
    this.set1f('userSat', 1 + ((adjustments.saturation - 50) / 50) * 0.9);
    this.set1f('warmth', (adjustments.warmth - 50) / 50);
    this.set1f('grain', adjustments.grain / 100);
    this.set1f('vig', adjustments.vignette / 100);
    this.set1f('scr', adjustments.scratch / 100);
    this.set1f('leak', adjustments.leak / 100);
    this.set1f('time', timeSec);
    this.set1f('vhs', preset.isVhs ? 1 : 0);
    this.set1f('raw', showOriginal ? 1 : 0);
    this.set1f('wipe', hideWipe ? 0 : adjustments.wipe / 100);

    for (const ef of EFFECTS_LIST) {
      this.set1f(ef.key, activeEffects.has(ef.key) ? 1 : 0);
    }

    const tintLoc = this.getUniform('tint');
    if (tintLoc) gl.uniform3f(tintLoc, preset.r, preset.g, preset.b);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  public renderFilterThumbnails(sourceCanvas: HTMLCanvasElement, adjustments: Adjustments): string[] {
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 112;
    thumbCanvas.height = 76;
    const tctx = thumbCanvas.getContext('2d');
    if (!tctx) return [];

    const emptyFx = new Set<EffectKey>();
    const results: string[] = [];
    for (const preset of FILTER_PRESETS) {
      this.paint(sourceCanvas, {
        preset,
        adjustments: {
          ...adjustments,
          strength: 100,
          grain: Math.min(25, adjustments.grain),
          scratch: 0,
          wipe: 0,
        },
        activeEffects: emptyFx,
        timeSec: 0,
        showOriginal: false,
        hideWipe: true,
      });
      tctx.drawImage(this.canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
      results.push(thumbCanvas.toDataURL('image/jpeg', 0.68));
    }
    return results;
  }
}

export interface OverlayDrawArgs {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  clipIndex: number;
  clipElapsed: number;
  clipRemaining: number;
  clipDuration: number;
  isPlayingOrExporting: boolean;
  textConfig: TextOverlayConfig;
  stickers: StickerItem[];
  recOverlay: boolean;
  transition: TransitionType;
  snapGuides?: { x: boolean; y: boolean };
}

export function drawStageOverlays(args: OverlayDrawArgs) {
  const {
    ctx,
    width,
    height,
    clipIndex,
    clipElapsed,
    clipRemaining,
    clipDuration,
    isPlayingOrExporting,
    textConfig,
    stickers,
    recOverlay,
    transition,
    snapGuides,
  } = args;

  const minDim = Math.min(width, height);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Stickers
  for (const st of stickers) {
    const sz = minDim * 0.14 * (st.scale || 1);
    ctx.font = `${sz}px sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.fillText(st.emoji, st.x * width, st.y * height);
  }

  // On-Video Caption
  if (textConfig.caption.trim()) {
    const fontSize = (minDim * textConfig.size) / 1000;
    let displayText = textConfig.caption;
    if (textConfig.style === 'type') {
      const chars = [...displayText];
      const visible = Math.max(1, Math.floor(Math.max(0, clipElapsed) * 11));
      displayText = chars.slice(0, visible).join('');
    }

    const x = textConfig.x * width;
    const y = textConfig.y * height;

    if (textConfig.style === 'retro') {
      ctx.font = `${fontSize}px 'Galada', cursive`;
    } else if (textConfig.style === 'cinema') {
      ctx.font = `600 ${fontSize * 0.85}px 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif`;
    } else {
      ctx.font = `600 ${fontSize}px 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif`;
    }

    if (textConfig.style === 'box') {
      const padX = fontSize * 0.7;
      const boxW = Math.min(width * 0.92, ctx.measureText(displayText).width + padX * 2);
      const boxH = fontSize * 1.55;
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(10, 10, 14, 0.74)';
      ctx.beginPath();
      ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, fontSize * 0.24);
      ctx.fill();
    } else if (textConfig.style === 'cinema') {
      const padX = fontSize * 0.9;
      const boxW = Math.min(width * 0.9, ctx.measureText(displayText).width + padX * 2);
      const boxH = fontSize * 1.5;
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.fillRect(x - boxW / 2, y - boxH / 2, boxW, boxH);
      ctx.fillStyle = '#ff3b6b';
      ctx.fillRect(x - boxW / 2, y - boxH / 2, 4, boxH);
    }

    ctx.fillStyle = textConfig.color;
    ctx.shadowColor = textConfig.style === 'neon' ? textConfig.color : 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = textConfig.style === 'neon' ? fontSize * 0.75 : 10;
    ctx.fillText(displayText, x, y, width * 0.92);
  }

  // Intro Title Card (first 2.5s of clip 0)
  if (textConfig.introTitle.trim() && clipIndex === 0 && clipElapsed >= 0 && clipElapsed < 2.5) {
    const fadeIn = Math.min(1, clipElapsed / 0.35);
    const fadeOut = Math.min(1, (2.5 - clipElapsed) / 0.45);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(0, 0, 0, ${0.56 * alpha})`;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = `rgba(245, 232, 200, ${alpha})`;
    ctx.font = `${minDim * 0.11}px 'Galada', 'Plus Jakarta Sans', cursive`;
    ctx.shadowColor = `rgba(0, 0, 0, ${0.75 * alpha})`;
    ctx.shadowBlur = 16;
    ctx.fillText(textConfig.introTitle, width / 2, height / 2, width * 0.88);
  }

  // REC Camcorder HUD
  if (recOverlay) {
    const z = minDim * 0.042;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 6;
    ctx.font = `600 ${z}px 'JetBrains Mono', monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Blinking red dot
    if (Math.floor(clipElapsed * 2) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(z * 1.5, z * 1.65, z * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    const sec = Math.max(0, clipElapsed);
    const mins = String(Math.floor(sec / 60)).padStart(2, '0');
    const secs = String(Math.floor(sec % 60)).padStart(2, '0');
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`REC ${mins}:${secs}`, z * 2.25, z * 1.98);
    ctx.fillText(new Date().toLocaleDateString('en-GB'), z * 1.25, height - z * 1.25);

    // Subtle viewfinder corner brackets
    const pad = z * 0.9;
    const arm = z * 1.2;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1.5, z * 0.08);
    ctx.beginPath();
    ctx.moveTo(pad, pad + arm); ctx.lineTo(pad, pad); ctx.lineTo(pad + arm, pad);
    ctx.moveTo(width - pad - arm, pad); ctx.lineTo(width - pad, pad); ctx.lineTo(width - pad, pad + arm);
    ctx.moveTo(pad, height - pad - arm); ctx.lineTo(pad, height - pad); ctx.lineTo(pad + arm, height - pad);
    ctx.moveTo(width - pad - arm, height - pad); ctx.lineTo(width - pad, height - pad); ctx.lineTo(width - pad, height - pad - arm);
    ctx.stroke();
  }

  // Transition fade between clips
  if (transition && isPlayingOrExporting) {
    const d = Math.max(0.12, Math.min(0.55, clipDuration / 5));
    const factor = 1 - Math.max(0, Math.min(1, clipElapsed / d, clipRemaining / d));
    if (factor > 0.005) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(${transition}, ${factor})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // Alignment snap guides during direct drag
  if (snapGuides?.x || snapGuides?.y) {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 59, 107, 0.85)';
    ctx.lineWidth = Math.max(1.5, minDim * 0.003);
    ctx.setLineDash([6, 6]);
    if (snapGuides.x) {
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.stroke();
    }
    if (snapGuides.y) {
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  ctx.restore();
}
