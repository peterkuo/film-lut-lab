'use strict';

const _nodeStocks = (typeof require !== 'undefined' && typeof module !== 'undefined' && typeof FILM_STOCK_MAP === 'undefined')
  ? require('./film-stocks.js')
  : null;
const getStockList = () => (_nodeStocks ? _nodeStocks.FILM_STOCKS : FILM_STOCKS);
const getStockMap = () => (_nodeStocks ? _nodeStocks.FILM_STOCK_MAP : FILM_STOCK_MAP);
const getDefaultGrade = () => (_nodeStocks ? _nodeStocks.DEFAULT_GRADE : DEFAULT_GRADE);

/**
 * Film LUT Lab — Dual-backend color grading engine (WebGL1 primary + Canvas 2D fallback)
 * plus client-side .cube 3D LUT generator & EXIF-aware photo loader.
 * Zero external dependencies, iOS Safari memory-safe.
 */

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function filmCurveChannel(x, toe, shoulder, gamma, lift, gain) {
  let v = clamp01(x);
  // Subtle shadow toe lift
  v = v + toe * (1 - v) * Math.pow(1 - v, 2.0);
  // Soft highlight shoulder roll-off
  v = v - shoulder * v * Math.pow(v, 3.0);
  v = Math.pow(clamp01(v), gamma);
  v = lift + v * (gain - lift);
  return clamp01(v);
}

/**
 * Pure CPU film color transform mirroring the WebGL1 fragment shader.
 * Used for .cube 3D LUT generation and Canvas 2D software fallback.
 */
function evalFilmColor(rIn, gIn, bIn, grade, stockObj) {
  const s = stockObj || getStockMap()[grade.stock] || getStockList()[0];
  let r = clamp01(rIn);
  let g = clamp01(gIn);
  let b = clamp01(bIn);

  // 1. Exposure (EV stops)
  const expScale = Math.pow(2, grade.exposure || 0);
  r *= expScale;
  g *= expScale;
  b *= expScale;

  // 2. Temperature & Tint
  const warm = (grade.warmth || 0) / 50;
  const tint = (grade.tint || 0) / 50;
  r *= 1 + warm * 0.16 + tint * 0.04;
  g *= 1 - tint * 0.09;
  b *= 1 - warm * 0.16 + tint * 0.04;

  // 3. Shadows & Highlights recovery
  const lumPre = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const shAmt = (grade.shadows || 0) / 50;
  const hiAmt = (grade.highlights || 0) / 50;
  const shWeight = Math.pow(1 - clamp01(lumPre), 2.2);
  const hiWeight = Math.pow(clamp01(lumPre), 2.2);
  const toneShift = shAmt * 0.22 * shWeight + hiAmt * 0.22 * hiWeight;
  r = clamp01(r + toneShift);
  g = clamp01(g + toneShift);
  b = clamp01(b + toneShift);

  const origR = r, origG = g, origB = b;

  // 4. Stock 3x3 Color Matrix
  const m = s.matrix;
  let mr = clamp01(m[0] * r + m[1] * g + m[2] * b);
  let mg = clamp01(m[3] * r + m[4] * g + m[5] * b);
  let mb = clamp01(m[6] * r + m[7] * g + m[8] * b);

  // 5. Stock H&D per-channel characteristic curve
  mr = filmCurveChannel(mr, s.toe[0], s.shoulder[0], s.gamma[0], s.lift[0], s.gain[0]);
  mg = filmCurveChannel(mg, s.toe[1], s.shoulder[1], s.gamma[1], s.lift[1], s.gain[1]);
  mb = filmCurveChannel(mb, s.toe[2], s.shoulder[2], s.gamma[2], s.lift[2], s.gain[2]);

  // 6. Split toning (shadow / highlight tint)
  const lumMid = 0.2126 * mr + 0.7152 * mg + 0.0722 * mb;
  const sMask = Math.pow(1 - lumMid, 2.0);
  const hMask = Math.pow(lumMid, 2.0);
  mr = clamp01(mr + s.shadowTint[0] * sMask + s.highlightTint[0] * hMask);
  mg = clamp01(mg + s.shadowTint[1] * sMask + s.highlightTint[1] * hMask);
  mb = clamp01(mb + s.shadowTint[2] * sMask + s.highlightTint[2] * hMask);

  // 7. Film contrast S-curve pivot
  const cTotal = (s.contrastBias || 0) + (grade.contrast || 0) / 100 * 0.75;
  if (Math.abs(cTotal) > 0.0001) {
    const k = Math.max(0.4, 1 + cTotal * 1.15);
    const applyC = v => {
      const shifted = v - 0.5;
      const sc = shifted / Math.pow(1 + Math.abs(shifted) * 0.65 * Math.abs(cTotal), 0.5);
      return clamp01(0.5 + sc * k);
    };
    mr = applyC(mr);
    mg = applyC(mg);
    mb = applyC(mb);
  }

  // 8. Saturation (stock scale + user slider)
  const satUser = 1 + (grade.saturation || 0) / 50 * 0.7;
  const satTotal = Math.max(0, s.satScale * satUser);
  const lOut = 0.2126 * mr + 0.7152 * mg + 0.0722 * mb;
  mr = clamp01(lOut + (mr - lOut) * satTotal);
  mg = clamp01(lOut + (mg - lOut) * satTotal);
  mb = clamp01(lOut + (mb - lOut) * satTotal);

  // 9. Fade (matte black floor lift)
  const fadeAmt = (grade.fade || 0) / 50 * 0.16;
  if (fadeAmt > 0) {
    mr = fadeAmt + mr * (1 - fadeAmt * 0.75);
    mg = fadeAmt + mg * (1 - fadeAmt * 0.75);
    mb = fadeAmt + mb * (1 - fadeAmt * 0.75);
  }

  // 10. Blend with original according to strength
  const st = clamp01((grade.strength ?? 100) / 100);
  return [
    clamp01(origR + (mr - origR) * st),
    clamp01(origG + (mg - origG) * st),
    clamp01(origB + (mb - origB) * st)
  ];
}

function buildCubeLUT(grade, size = 17) {
  const s = getStockMap()[grade.stock] || getStockList()[0];
  const title = `Film LUT Lab ${s.code}`;
  const lines = [
    `TITLE "${title}"`,
    '# Generated locally by Film LUT Lab (MIT License)',
    `LUT_3D_SIZE ${size}`,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0'
  ];
  const denom = size - 1;
  // .cube format iterates R fastest, then G, then B
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const [ro, go, bo] = evalFilmColor(r / denom, g / denom, b / denom, grade, s);
        lines.push(`${ro.toFixed(6)} ${go.toFixed(6)} ${bo.toFixed(6)}`);
      }
    }
  }
  return lines.join('\n') + '\n';
}

const VERTEX_SHADER_CODE = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_CODE = `
precision mediump float;
varying vec2 vUv;

uniform sampler2D uTex;
uniform vec2 uTexel;
uniform vec2 uResolution;
uniform float uCompare;
uniform float uSplit;

uniform float uStrength;
uniform float uExposure;
uniform float uContrast;
uniform float uWarmth;
uniform float uTint;
uniform float uFade;
uniform float uHighlights;
uniform float uShadows;
uniform float uSaturation;
uniform float uGrain;
uniform float uGrainSize;
uniform float uVignette;
uniform float uLeak;
uniform float uLeakMode;
uniform float uHalation;

uniform mat3 uMatrix;
uniform vec3 uGamma;
uniform vec3 uToe;
uniform vec3 uShoulder;
uniform vec3 uLift;
uniform vec3 uGain;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform float uSatScale;
uniform float uContrastBias;
uniform float uSeed;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 filmCurve(vec3 x) {
  vec3 v = clamp(x, 0.0, 1.0);
  v = v + uToe * (1.0 - v) * (1.0 - v) * (1.0 - v);
  v = v - uShoulder * v * v * v * v;
  v = pow(clamp(v, 0.0, 1.0), uGamma);
  return clamp(uLift + v * (uGain - uLift), 0.0, 1.0);
}

vec3 applyContrast(vec3 c, float ct) {
  float k = max(0.4, 1.0 + ct * 1.15);
  vec3 shifted = c - 0.5;
  vec3 sc = shifted / sqrt(1.0 + abs(shifted) * 0.65 * abs(ct));
  return clamp(0.5 + sc * k, 0.0, 1.0);
}

vec3 sampleLeak(vec2 uv, float mode) {
  vec3 col = vec3(0.0);
  if (mode > 0.5 && mode < 1.5) {
    // Amber Left
    float d = 1.0 - smoothstep(0.0, 0.58, uv.x);
    float v = smoothstep(0.0, 0.5, uv.y) * smoothstep(1.0, 0.35, uv.y) * 0.65 + 0.35;
    col = vec3(1.0, 0.44, 0.12) * d * d * v;
  } else if (mode >= 1.5 && mode < 2.5) {
    // Rose Corner
    float d = 1.0 - smoothstep(0.0, 0.85, length(uv - vec2(1.0, 0.08)));
    col = vec3(1.0, 0.28, 0.36) * d * d * 0.9;
  } else if (mode >= 2.5 && mode < 3.5) {
    // Warm Band
    float b = exp(-pow((uv.x - 0.26) / 0.13, 2.0));
    float b2 = exp(-pow((uv.x - 0.78) / 0.10, 2.0)) * 0.45;
    col = vec3(1.0, 0.52, 0.18) * b + vec3(0.95, 0.28, 0.14) * b2;
  } else if (mode >= 3.5) {
    // Prism Edge
    float e = 1.0 - smoothstep(0.0, 0.45, uv.y);
    float r = exp(-pow((uv.x - 0.18) / 0.22, 2.0));
    float g = exp(-pow((uv.x - 0.42) / 0.20, 2.0));
    float bl = exp(-pow((uv.x - 0.66) / 0.22, 2.0));
    col = (vec3(1.0, 0.3, 0.2) * r + vec3(0.95, 0.75, 0.25) * g + vec3(0.3, 0.62, 1.0) * bl) * e;
  }
  return col;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 baseCol = texture2D(uTex, uv).rgb;

  // Original bypass for Hold Compare or Left side of Split Wipe
  if (uCompare > 0.5 || (uSplit >= 0.0 && vUv.x < uSplit)) {
    gl_FragColor = vec4(baseCol, 1.0);
    return;
  }

  vec3 c = baseCol * exp2(uExposure);

  // Temperature & Tint
  float warm = uWarmth / 50.0;
  float tint = uTint / 50.0;
  c.r *= 1.0 + warm * 0.16 + tint * 0.04;
  c.g *= 1.0 - tint * 0.09;
  c.b *= 1.0 - warm * 0.16 + tint * 0.04;

  // Shadows & Highlights recovery
  float lumPre = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float shW = pow(1.0 - clamp(lumPre, 0.0, 1.0), 2.2);
  float hiW = pow(clamp(lumPre, 0.0, 1.0), 2.2);
  c = clamp(c + (uShadows / 50.0) * 0.22 * shW + (uHighlights / 50.0) * 0.22 * hiW, 0.0, 1.0);
  vec3 orig = c;

  // Stock matrix + curve + split toning
  vec3 gCol = clamp(uMatrix * c, 0.0, 1.0);
  gCol = filmCurve(gCol);
  float lumMid = dot(gCol, vec3(0.2126, 0.7152, 0.0722));
  float sMask = (1.0 - lumMid) * (1.0 - lumMid);
  float hMask = lumMid * lumMid;
  gCol = clamp(gCol + uShadowTint * sMask + uHighlightTint * hMask, 0.0, 1.0);

  // Contrast
  float cTotal = uContrastBias + (uContrast / 100.0) * 0.75;
  if (abs(cTotal) > 0.0001) {
    gCol = applyContrast(gCol, cTotal);
  }

  // Saturation
  float satTotal = max(0.0, uSatScale * (1.0 + (uSaturation / 50.0) * 0.7));
  float lOut = dot(gCol, vec3(0.2126, 0.7152, 0.0722));
  gCol = clamp(mix(vec3(lOut), gCol, satTotal), 0.0, 1.0);

  // Fade
  float fadeAmt = (uFade / 50.0) * 0.16;
  if (fadeAmt > 0.0) {
    gCol = fadeAmt + gCol * (1.0 - fadeAmt * 0.75);
  }

  // Blend strength
  vec3 outCol = mix(orig, gCol, clamp(uStrength, 0.0, 1.0));

  // Halation (multi-tap crimson-orange highlight bloom)
  if (uHalation > 0.001) {
    vec2 stepUv = uTexel * 5.0;
    vec3 glow = vec3(0.0);
    glow += max(texture2D(uTex, uv + vec2(stepUv.x, 0.0)).rgb - 0.66, 0.0);
    glow += max(texture2D(uTex, uv - vec2(stepUv.x, 0.0)).rgb - 0.66, 0.0);
    glow += max(texture2D(uTex, uv + vec2(0.0, stepUv.y)).rgb - 0.66, 0.0);
    glow += max(texture2D(uTex, uv - vec2(0.0, stepUv.y)).rgb - 0.66, 0.0);
    stepUv *= 2.1;
    glow += max(texture2D(uTex, uv + vec2(stepUv.x, stepUv.y)).rgb - 0.68, 0.0);
    glow += max(texture2D(uTex, uv + vec2(-stepUv.x, stepUv.y)).rgb - 0.68, 0.0);
    glow += max(texture2D(uTex, uv + vec2(stepUv.x, -stepUv.y)).rgb - 0.68, 0.0);
    glow += max(texture2D(uTex, uv + vec2(-stepUv.x, -stepUv.y)).rgb - 0.68, 0.0);
    float bright = dot(glow / 8.0, vec3(0.35, 0.45, 0.20));
    vec3 halCol = vec3(1.0, 0.22, 0.08) * bright * (uHalation * 1.9);
    outCol = 1.0 - (1.0 - outCol) * (1.0 - clamp(halCol, 0.0, 0.9));
  }

  // Light leak (screen blend)
  if (uLeak > 0.001 && uLeakMode > 0.5) {
    vec3 leakCol = sampleLeak(uv, uLeakMode) * (uLeak * 0.92);
    outCol = 1.0 - (1.0 - outCol) * (1.0 - clamp(leakCol, 0.0, 0.95));
  }

  // Organic film grain (weighted toward shadows/midtones)
  if (uGrain > 0.001) {
    float gScale = uGrainSize < 0.5 ? 1.0 : (uGrainSize < 1.5 ? 1.65 : 2.55);
    vec2 cell = floor((uv * uResolution) / gScale);
    float n1 = hash12(cell + uSeed);
    float n2 = hash12(cell * 1.37 + uSeed + 17.3);
    float noise = ((n1 + n2) - 1.0);
    float lG = dot(outCol, vec3(0.2126, 0.7152, 0.0722));
    float weight = 0.35 + 0.65 * (1.0 - abs(lG - 0.42) * 1.6);
    float amp = uGrain * 0.145 * max(0.2, weight);
    outCol = clamp(outCol + vec3(noise * amp), 0.0, 1.0);
  }

  // Optical vignette
  if (uVignette > 0.001) {
    vec2 d = (uv - 0.5) * vec2(1.12, 1.0);
    float vig = smoothstep(0.32, 0.95, length(d));
    outCol *= 1.0 - vig * vig * uVignette * 0.78;
  }

  gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || 'Shader compile error';
    gl.deleteShader(sh);
    throw Error(log);
  }
  return sh;
}

class FilmEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.mode = '2d';
    this.gl = null;
    this.program = null;
    this.texture = null;
    this.uniforms = {};
    this.source = null;
    this.sourceWidth = 0;
    this.sourceHeight = 0;
    this.seed = 42.17;
    this.contextLost = false;

    this._initWebGL();
  }

  _initWebGL() {
    try {
      const gl = this.canvas.getContext('webgl', {
        preserveDrawingBuffer: true,
        premultipliedAlpha: false,
        antialias: false
      }) || this.canvas.getContext('experimental-webgl', { preserveDrawingBuffer: true });
      if (!gl) return;

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_CODE);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_CODE);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        throw Error('Program link failed');
      }
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const posLoc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.useProgram(prog);
      const names = [
        'uTex', 'uTexel', 'uResolution', 'uCompare', 'uSplit',
        'uStrength', 'uExposure', 'uContrast', 'uWarmth', 'uTint', 'uFade',
        'uHighlights', 'uShadows', 'uSaturation', 'uGrain', 'uGrainSize',
        'uVignette', 'uLeak', 'uLeakMode', 'uHalation',
        'uMatrix', 'uGamma', 'uToe', 'uShoulder', 'uLift', 'uGain',
        'uShadowTint', 'uHighlightTint', 'uSatScale', 'uContrastBias', 'uSeed'
      ];
      for (const name of names) {
        this.uniforms[name] = gl.getUniformLocation(prog, name);
      }

      this.gl = gl;
      this.program = prog;
      this.buffer = buf;
      this.mode = 'webgl';
    } catch {
      this.gl = null;
      this.mode = '2d';
    }
  }

  setSource(imgCanvasOrBitmap, width, height) {
    this.source = imgCanvasOrBitmap;
    this.sourceWidth = width || imgCanvasOrBitmap.width;
    this.sourceHeight = height || imgCanvasOrBitmap.height;
    this.canvas.width = this.sourceWidth;
    this.canvas.height = this.sourceHeight;

    if (this.mode === 'webgl' && this.gl && !this.contextLost) {
      const gl = this.gl;
      if (this.texture) gl.deleteTexture(this.texture);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgCanvasOrBitmap);
      this.texture = tex;
    }
  }

  render(grade, opts = {}) {
    if (!this.source) return;
    const compare = Boolean(opts.compare);
    const split = typeof opts.split === 'number' ? opts.split : -1;
    const stock = getStockMap()[grade.stock] || getStockList()[0];

    if (this.mode === 'webgl' && this.gl && this.texture && !this.contextLost) {
      const gl = this.gl;
      const u = this.uniforms;
      gl.viewport(0, 0, this.sourceWidth, this.sourceHeight);
      gl.useProgram(this.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.uniform1i(u.uTex, 0);
      gl.uniform2f(u.uTexel, 1 / Math.max(1, this.sourceWidth), 1 / Math.max(1, this.sourceHeight));
      gl.uniform2f(u.uResolution, this.sourceWidth, this.sourceHeight);
      gl.uniform1f(u.uCompare, compare ? 1 : 0);
      gl.uniform1f(u.uSplit, split);

      gl.uniform1f(u.uStrength, grade.strength / 100);
      gl.uniform1f(u.uExposure, grade.exposure);
      gl.uniform1f(u.uContrast, grade.contrast);
      gl.uniform1f(u.uWarmth, grade.warmth);
      gl.uniform1f(u.uTint, grade.tint);
      gl.uniform1f(u.uFade, grade.fade);
      gl.uniform1f(u.uHighlights, grade.highlights);
      gl.uniform1f(u.uShadows, grade.shadows);
      gl.uniform1f(u.uSaturation, grade.saturation);
      gl.uniform1f(u.uGrain, grade.grain / 100);
      gl.uniform1f(u.uGrainSize, grade.grainSize);
      gl.uniform1f(u.uVignette, grade.vignette / 100);
      gl.uniform1f(u.uLeak, grade.leak / 100);
      gl.uniform1f(u.uLeakMode, grade.leakMode);
      gl.uniform1f(u.uHalation, grade.halation / 100);

      // Transpose row-major stock matrix to WebGL column-major mat3
      const m = stock.matrix;
      gl.uniformMatrix3fv(u.uMatrix, false, new Float32Array([
        m[0], m[3], m[6],
        m[1], m[4], m[7],
        m[2], m[5], m[8]
      ]));
      gl.uniform3fv(u.uGamma, stock.gamma);
      gl.uniform3fv(u.uToe, stock.toe);
      gl.uniform3fv(u.uShoulder, stock.shoulder);
      gl.uniform3fv(u.uLift, stock.lift);
      gl.uniform3fv(u.uGain, stock.gain);
      gl.uniform3fv(u.uShadowTint, stock.shadowTint);
      gl.uniform3fv(u.uHighlightTint, stock.highlightTint);
      gl.uniform1f(u.uSatScale, stock.satScale);
      gl.uniform1f(u.uContrastBias, stock.contrastBias);
      gl.uniform1f(u.uSeed, this.seed);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }

    this._render2DFallback(this.canvas, this.source, this.sourceWidth, this.sourceHeight, grade, stock, compare, split);
  }

  _render2DFallback(targetCanvas, source, w, h, grade, stock, compare, split) {
    targetCanvas.width = w;
    targetCanvas.height = h;
    const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, w, h);
    if (compare) return;

    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const splitX = split >= 0 ? Math.floor(split * w) : -1;
    const grainAmt = (grade.grain || 0) / 100;
    const gScale = grade.grainSize === 0 ? 1 : (grade.grainSize === 1 ? 2 : 3);
    const vigAmt = (grade.vignette || 0) / 100;
    const halAmt = (grade.halation || 0) / 100;

    // Fast 3D-quantized color lookup per pixel via evalFilmColor
    const rowStep = w * 4;
    for (let y = 0; y < h; y++) {
      const ny = y / Math.max(1, h - 1);
      const dy = (ny - 0.5);
      for (let x = 0; x < w; x++) {
        if (splitX >= 0 && x < splitX) continue;
        const idx = y * rowStep + x * 4;
        let [r, g, b] = evalFilmColor(data[idx] / 255, data[idx + 1] / 255, data[idx + 2] / 255, grade, stock);

        // Simple light leak screen blend
        if (grade.leak > 0 && grade.leakMode > 0) {
          const nx = x / Math.max(1, w - 1);
          const lStr = grade.leak / 100 * 0.92;
          let lr = 0, lg = 0, lb = 0;
          if (grade.leakMode === 1) {
            const d = Math.max(0, 1 - nx / 0.58);
            const k = d * d * lStr;
            lr = 1 * k; lg = 0.44 * k; lb = 0.12 * k;
          } else if (grade.leakMode === 2) {
            const dist = Math.hypot(nx - 1, ny - 0.08);
            const d = Math.max(0, 1 - dist / 0.85);
            const k = d * d * 0.9 * lStr;
            lr = 1 * k; lg = 0.28 * k; lb = 0.36 * k;
          } else if (grade.leakMode === 3) {
            const b1 = Math.exp(-Math.pow((nx - 0.26) / 0.13, 2)) * lStr;
            const b2 = Math.exp(-Math.pow((nx - 0.78) / 0.10, 2)) * 0.45 * lStr;
            lr = b1 + 0.95 * b2; lg = 0.52 * b1 + 0.28 * b2; lb = 0.18 * b1 + 0.14 * b2;
          } else if (grade.leakMode === 4) {
            const e = Math.max(0, 1 - ny / 0.45) * lStr;
            const cr = Math.exp(-Math.pow((nx - 0.18) / 0.22, 2));
            const cg = Math.exp(-Math.pow((nx - 0.42) / 0.20, 2));
            const cb = Math.exp(-Math.pow((nx - 0.66) / 0.22, 2));
            lr = (cr + 0.95 * cg + 0.3 * cb) * e;
            lg = (0.3 * cr + 0.75 * cg + 0.62 * cb) * e;
            lb = (0.2 * cr + 0.25 * cg + cb) * e;
          }
          r = 1 - (1 - r) * (1 - clamp01(lr));
          g = 1 - (1 - g) * (1 - clamp01(lg));
          b = 1 - (1 - b) * (1 - clamp01(lb));
        }

        // Grain
        if (grainAmt > 0.001) {
          const cx = Math.floor(x / gScale);
          const cy = Math.floor(y / gScale);
          const h1 = Math.sin(cx * 127.1 + cy * 311.7 + this.seed) * 43758.5453;
          const n = (h1 - Math.floor(h1)) * 2 - 1;
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const wt = Math.max(0.2, 0.35 + 0.65 * (1 - Math.abs(lum - 0.42) * 1.6));
          const delta = n * grainAmt * 0.13 * wt;
          r = clamp01(r + delta);
          g = clamp01(g + delta);
          b = clamp01(b + delta);
        }

        // Vignette
        if (vigAmt > 0.001) {
          const nx = x / Math.max(1, w - 1) - 0.5;
          const dist = Math.hypot(nx * 1.12, dy);
          const t = clamp01((dist - 0.32) / 0.63);
          const smooth = t * t * (3 - 2 * t);
          const f = 1 - smooth * smooth * vigAmt * 0.78;
          r *= f; g *= f; b *= f;
        }

        data[idx] = Math.round(r * 255);
        data[idx + 1] = Math.round(g * 255);
        data[idx + 2] = Math.round(b * 255);
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle soft red-orange highlight bloom fallback for halation
    if (halAmt > 0.02) {
      const glow = document.createElement('canvas');
      const gw = Math.max(16, Math.round(w / 10));
      const gh = Math.max(16, Math.round(h / 10));
      glow.width = gw; glow.height = gh;
      const gctx = glow.getContext('2d');
      gctx.drawImage(source, 0, 0, gw, gh);
      const gd = gctx.getImageData(0, 0, gw, gh);
      for (let i = 0; i < gd.data.length; i += 4) {
        const lm = (gd.data[i] * 0.3 + gd.data[i + 1] * 0.5 + gd.data[i + 2] * 0.2) / 255;
        const bval = Math.max(0, (lm - 0.68) / 0.32);
        gd.data[i] = 255;
        gd.data[i + 1] = 68;
        gd.data[i + 2] = 24;
        gd.data[i + 3] = Math.round(bval * halAmt * 185);
      }
      gctx.putImageData(gd, 0, 0);
      ctx.save();
      if (splitX >= 0) {
        ctx.beginPath();
        ctx.rect(splitX, 0, w - splitX, h);
        ctx.clip();
      }
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(glow, 0, 0, w, h);
      ctx.restore();
    }
  }

  renderThumbnail(source, stockId, size = 84) {
    const thumb = document.createElement('canvas');
    thumb.width = size;
    thumb.height = Math.round(size * 0.72);
    const stock = getStockMap()[stockId] || getStockList()[0];
    const previewGrade = {
      ...getDefaultGrade(),
      stock: stockId,
      strength: stock.defaults.strength,
      grain: Math.min(28, stock.defaults.grain),
      vignette: Math.min(28, stock.defaults.vignette),
      halation: stock.defaults.halation,
      fade: stock.defaults.fade
    };
    const ctx = thumb.getContext('2d');
    const sw = source.width || source.naturalWidth || 1;
    const sh = source.height || source.naturalHeight || 1;
    const scale = Math.max(thumb.width / sw, thumb.height / sh);
    const dw = sw * scale, dh = sh * scale;
    const tmp = document.createElement('canvas');
    tmp.width = thumb.width; tmp.height = thumb.height;
    tmp.getContext('2d').drawImage(source, (thumb.width - dw) / 2, (thumb.height - dh) / 2, dw, dh);
    this._render2DFallback(thumb, tmp, thumb.width, thumb.height, previewGrade, stock, false, -1);
    return thumb.toDataURL('image/jpeg', 0.82);
  }

  exportToCanvas(fullSource, fullW, fullH, grade, maxSide) {
    let tw = fullW, th = fullH;
    const limit = Math.min(4096, maxSide > 0 ? maxSide : 4096);
    const largest = Math.max(tw, th);
    if (largest > limit) {
      const ratio = limit / largest;
      tw = Math.max(1, Math.round(tw * ratio));
      th = Math.max(1, Math.round(th * ratio));
    }

    const scaled = document.createElement('canvas');
    scaled.width = tw; scaled.height = th;
    scaled.getContext('2d').drawImage(fullSource, 0, 0, tw, th);

    const out = document.createElement('canvas');
    out.width = tw; out.height = th;

    // Render using temporary engine instance (keeps live preview untouched)
    const expEngine = new FilmEngine(out);
    expEngine.seed = this.seed;
    expEngine.setSource(scaled, tw, th);
    expEngine.render(grade, { compare: false, split: -1 });
    expEngine.dispose();

    // Composite quartz date stamp onto a 2D canvas if enabled
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = tw; finalCanvas.height = th;
    const fctx = finalCanvas.getContext('2d');
    fctx.drawImage(out, 0, 0);
    if (grade.dateStamp) drawQuartzDateStamp(fctx, tw, th);
    return finalCanvas;
  }

  dispose() {
    if (this.gl) {
      if (this.texture) this.gl.deleteTexture(this.texture);
      if (this.buffer) this.gl.deleteBuffer(this.buffer);
      if (this.program) this.gl.deleteProgram(this.program);
      this.texture = null;
      this.buffer = null;
      this.program = null;
    }
  }
}

function getQuartzDateString(dateObj = new Date()) {
  const yy = String(dateObj.getFullYear()).slice(-2);
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getDate()).padStart(2, '0');
  return `'${yy} ${mm} ${dd}`;
}

function drawQuartzDateStamp(ctx, w, h, label = getQuartzDateString()) {
  const fontSize = Math.max(14, Math.round(Math.min(w, h) * 0.042));
  ctx.save();
  ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  const x = w - Math.round(fontSize * 1.15);
  const y = h - Math.round(fontSize * 0.9);
  ctx.shadowColor = 'rgba(255, 76, 18, 0.85)';
  ctx.shadowBlur = Math.round(fontSize * 0.42);
  ctx.fillStyle = '#ff8b38';
  ctx.fillText(label, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd59c';
  ctx.fillText(label, x, y);
  ctx.restore();
}

async function decodePhotoFile(file, maxSide = 1440) {
  if (!file || !/^image\//i.test(file.type || '') && !/\.(jpe?g|png|webp|avif|bmp|gif)$/i.test(file.name || '')) {
    throw Error('UNSUPPORTED_IMAGE');
  }
  let source = null;
  let naturalW = 0, naturalH = 0;
  try {
    if (typeof createImageBitmap === 'function') {
      const bm = await createImageBitmap(file, { imageOrientation: 'from-image' });
      source = bm;
      naturalW = bm.width;
      naturalH = bm.height;
    }
  } catch { /* fall back to Image element */ }

  if (!source) {
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(Error('DECODE_FAILED'));
        el.setAttribute('src', objUrl);
      });
      source = img;
      naturalW = img.naturalWidth;
      naturalH = img.naturalHeight;
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  // Create safe downsampled canvas copies (export cap 4096px, preview cap maxSide)
  const makeScaled = cap => {
    const largest = Math.max(naturalW, naturalH);
    const scale = largest > cap ? cap / largest : 1;
    const w = Math.max(1, Math.round(naturalW * scale));
    const h = Math.max(1, Math.round(naturalH * scale));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(source, 0, 0, w, h);
    return { canvas: c, width: w, height: h };
  };

  const full = makeScaled(Math.min(4096, Math.max(naturalW, naturalH)));
  const preview = makeScaled(maxSide);
  if (typeof source.close === 'function') {
    try { source.close(); } catch {}
  }
  return { full, preview, originalWidth: naturalW, originalHeight: naturalH };
}

if (typeof module !== 'undefined') {
  module.exports = {
    evalFilmColor,
    buildCubeLUT,
    getQuartzDateString,
    FilmEngine
  };
}
