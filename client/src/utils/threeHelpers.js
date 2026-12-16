// client/src/utils/threeHelpers.js
// High-craft Procedural PBR textures, merged/instanced architectural furniture & AABB collision engine
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------------- GEOMETRY MERGE UTILITY ----------------

export function safeMergeGeometries(geometries) {
  const normalized = geometries.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Keep only position, normal, uv so attributes match identically
    Object.keys(g.attributes).forEach((key) => {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    });
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged;
}

function configureTexture(tex, { repeatX = 1, repeatY = 1, srgb = true, maxAnisotropy = 8 } = {}) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

// ---------------- PROCEDURAL PBR TEXTURES ----------------

export function createWoodTextures(dark = false, maxAnisotropy = 8) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  // Rich natural oak (light) or roasted walnut (dark)
  const plankColors = dark
    ? ['#543520', '#4c2f1b', '#5d3b24', '#4a2e1a']
    : ['#c69a6b', '#bd8f5f', '#cc9f70', '#b88959'];

  for (let p = 0; p < 4; p += 1) {
    ctx.fillStyle = plankColors[p];
    ctx.fillRect(0, p * 128, size, 128);
  }
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = dark ? '#b8b8b8' : '#a8a8a8';
  rctx.fillRect(0, 0, size, size);

  // Organic layered cathedral wood grain
  for (let i = 0; i < 360; i += 1) {
    const y = (i / 360) * size;
    const waveFreq = 0.011 + ((i * 7) % 5) * 0.0022;
    const waveAmp = 2.0 + ((i * 13) % 7) * 0.65;
    const alpha = 0.04 + ((i * 19) % 10) * 0.0095;
    const isDarkStreak = i % 3 !== 0;

    ctx.strokeStyle = isDarkStreak
      ? dark
        ? `rgba(22, 10, 4, ${alpha * 1.35})`
        : `rgba(74, 42, 16, ${alpha})`
      : dark
      ? `rgba(148, 104, 68, ${alpha * 0.55})`
      : `rgba(255, 232, 200, ${alpha * 0.7})`;
    ctx.lineWidth = 0.8 + (i % 3) * 0.7;

    bctx.strokeStyle = isDarkStreak ? 'rgba(42,42,42,0.22)' : 'rgba(182,182,182,0.16)';
    bctx.lineWidth = ctx.lineWidth;

    rctx.strokeStyle = isDarkStreak ? 'rgba(220,220,220,0.22)' : 'rgba(130,130,130,0.18)';
    rctx.lineWidth = ctx.lineWidth;

    const drawPath = (target) => {
      target.beginPath();
      target.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        const dy = Math.sin(x * waveFreq + i * 0.52) * waveAmp + Math.cos(x * 0.005 + i) * 1.1;
        target.lineTo(x, y + dy);
      }
      target.stroke();
    };
    drawPath(ctx);
    drawPath(bctx);
    drawPath(rctx);
  }

  // Subtle natural wood knots
  for (let k = 0; k < 4; k += 1) {
    const kx = 70 + ((k * 137) % 370);
    const ky = 42 + k * 128 + ((k * 23) % 40);
    const kGrad = ctx.createRadialGradient(kx, ky, 1, kx, ky, 18);
    kGrad.addColorStop(0, dark ? 'rgba(20,9,3,0.42)' : 'rgba(82,48,20,0.24)');
    kGrad.addColorStop(0.6, dark ? 'rgba(35,16,6,0.18)' : 'rgba(110,70,34,0.1)');
    kGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = kGrad;
    ctx.beginPath();
    ctx.ellipse(kx, ky, 22, 9, 0.06 * (k - 1.5), 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine plank joinery seams (darkened color + recessed bump + matte roughness)
  for (let y = 128; y < size; y += 128) {
    ctx.strokeStyle = dark ? 'rgba(16,8,3,0.42)' : 'rgba(72,42,18,0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    bctx.strokeStyle = '#202020';
    bctx.lineWidth = 2.5;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();

    rctx.strokeStyle = '#f2f2f2';
    rctx.lineWidth = 3;
    rctx.beginPath();
    rctx.moveTo(0, y);
    rctx.lineTo(size, y);
    rctx.stroke();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), { srgb: true, maxAnisotropy }),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), { srgb: false, maxAnisotropy }),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), { srgb: false, maxAnisotropy }),
  };
}

export function createWoodTexture(dark = false, maxAnisotropy = 8) {
  return createWoodTextures(dark, maxAnisotropy).map;
}

export function createFabricTextures(maxAnisotropy = 8) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  cctx.fillStyle = '#e0e0e0';
  cctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#7f7f7f';
  bctx.fillRect(0, 0, size, size);

  // Fine breathable ergonomic mesh-weave fabric pattern
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const warp = ((x / 4 + y / 4) % 2 === 0);
      cctx.fillStyle = warp ? '#d2d2d2' : '#ececec';
      cctx.fillRect(x, y, 3, 2);
      cctx.fillStyle = warp ? '#e8e8e8' : '#cbcbcb';
      cctx.fillRect(x + 1, y + 2, 2, 2);

      bctx.fillStyle = warp ? '#4c4c4c' : '#c8c8c8';
      bctx.fillRect(x, y, 3, 2);
      bctx.fillStyle = warp ? '#bcbcbc' : '#565656';
      bctx.fillRect(x + 1, y + 2, 2, 2);
    }
  }

  // Subtle fabric micro-heathering
  for (let i = 0; i < 650; i += 1) {
    const px = (i * 89) % size;
    const py = (i * 151) % size;
    cctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    cctx.fillRect(px, py, 2, 2);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), {
      repeatX: 4,
      repeatY: 4,
      srgb: true,
      maxAnisotropy,
    }),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), {
      repeatX: 4,
      repeatY: 4,
      srgb: false,
      maxAnisotropy,
    }),
  };
}

export function createTiledFloorTextures(isDark, maxAnisotropy = 8) {
  const size = 1024;
  const tileN = 4;
  const step = size / tileN;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  // Warm architectural honed limestone / terrazzo tiles (balanced evening slate in Dark Mode!)
  const baseTiles = isDark
    ? ['#222c3d', '#263144', '#1f2838', '#293549', '#242e40']
    : ['#e2d9cb', '#dcd2c2', '#e5ddd0', '#d8cebd', '#dfd6c7'];

  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  for (let r = 0; r < tileN; r += 1) {
    for (let c = 0; c < tileN; c += 1) {
      const tx = c * step;
      const ty = r * step;
      const tone = baseTiles[(r * 5 + c * 3) % baseTiles.length];
      ctx.fillStyle = tone;
      ctx.fillRect(tx, ty, step, step);

      // Subtle stone sheen variation per tile (honed satin porcelain)
      const rVal = isDark ? 128 + ((r * 7 + c * 11) % 28) : 138 + ((r * 7 + c * 11) % 24);
      rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rctx.fillRect(tx, ty, step, step);

      // Soft organic mineral veins inside each tile
      ctx.save();
      ctx.beginPath();
      ctx.rect(tx + 3, ty + 3, step - 6, step - 6);
      ctx.clip();
      for (let v = 0; v < 4; v += 1) {
        const vx = tx + ((r * 71 + c * 43 + v * 61) % step);
        const vy = ty + ((r * 37 + c * 83 + v * 47) % step);
        const rad = 36 + ((v * 29 + r * 13) % 54);
        const vg = ctx.createRadialGradient(vx, vy, 2, vx, vy, rad);
        vg.addColorStop(
          0,
          isDark ? 'rgba(148,163,184,0.032)' : 'rgba(130,112,88,0.048)'
        );
        vg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = vg;
        ctx.fillRect(tx, ty, step, step);
      }
      ctx.restore();
    }
  }

  // Fine terrazzo/limestone mineral speckles
  for (let i = 0; i < 4200; i += 1) {
    const sx = (i * 193 + (i % 7) * 11) % size;
    const sy = (i * 389 + (i % 5) * 17) % size;
    const s = i % 9 === 0 ? 3 : 2;
    ctx.fillStyle = isDark
      ? i % 3 === 0
        ? 'rgba(255,255,255,0.022)'
        : 'rgba(6,10,18,0.06)'
      : i % 3 === 0
      ? 'rgba(255,252,245,0.14)'
      : 'rgba(104,88,66,0.048)';
    ctx.fillRect(sx, sy, s, s);
  }

  // Realistic recessed grout lines + crisp micro-bevel highlight
  const groutColor = isDark ? 'rgba(8,12,20,0.88)' : 'rgba(140,126,108,0.58)';
  for (let i = 0; i <= size; i += step) {
    ctx.strokeStyle = groutColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();

    // Subtle tile edge highlight
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,250,240,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(i + 3, 0);
    ctx.lineTo(i + 3, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i + 3);
    ctx.lineTo(size, i + 3);
    ctx.stroke();

    // Recessed grout in bumpMap
    bctx.strokeStyle = '#1d1d1d';
    bctx.lineWidth = 5;
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i, size);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, i);
    bctx.lineTo(size, i);
    bctx.stroke();

    // Matte grout in roughnessMap
    rctx.strokeStyle = '#f5f5f5';
    rctx.lineWidth = 6;
    rctx.beginPath();
    rctx.moveTo(i, 0);
    rctx.lineTo(i, size);
    rctx.stroke();
    rctx.beginPath();
    rctx.moveTo(0, i);
    rctx.lineTo(size, i);
    rctx.stroke();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), {
      repeatX: 11,
      repeatY: 7.7,
      srgb: true,
      maxAnisotropy,
    }),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), {
      repeatX: 11,
      repeatY: 7.7,
      srgb: false,
      maxAnisotropy,
    }),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), {
      repeatX: 11,
      repeatY: 7.7,
      srgb: false,
      maxAnisotropy,
    }),
  };
}

export function createTiledFloorTexture(isDark, maxAnisotropy = 8) {
  return createTiledFloorTextures(isDark, maxAnisotropy).map;
}

export function createPlasterWallTexture(isDark, maxAnisotropy = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = isDark ? '#283346' : '#e0d8cb';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i += 1) {
    const x = (i * 67) % size;
    const y = (i * 131) % size;
    ctx.fillStyle = isDark
      ? i % 2 === 0
        ? 'rgba(255,255,255,0.018)'
        : 'rgba(0,0,0,0.04)'
      : i % 2 === 0
      ? 'rgba(255,250,242,0.08)'
      : 'rgba(110,95,78,0.04)';
    ctx.fillRect(x, y, 3, 2);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), {
    repeatX: 8,
    repeatY: 2,
    srgb: true,
    maxAnisotropy,
  });
}

export function createAcousticPanelTexture(maxAnisotropy = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#333b48';
  ctx.fillRect(0, 0, size, size);

  // Architectural vertical micro-ribbed acoustic felt
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(15, 20, 28, 0.36)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x + 2, 0, 1, size);
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect((i * 53) % size, (i * 97) % size, 2, 2);
  }
  return configureTexture(new THREE.CanvasTexture(canvas), {
    repeatX: 3,
    repeatY: 1,
    srgb: true,
    maxAnisotropy,
  });
}

export function createCampusLawnTexture(isDark, maxAnisotropy = 8) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isDark ? '#14271d' : '#5e8b57';
  ctx.fillRect(0, 0, size, size);

  // Soft natural grass color mottling
  for (let i = 0; i < 28; i += 1) {
    const cx = (i * 97) % size;
    const cy = (i * 163) % size;
    const rad = 45 + (i % 4) * 28;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(
      0,
      isDark
        ? i % 2 === 0
          ? 'rgba(30,64,45,0.35)'
          : 'rgba(10,22,16,0.35)'
        : i % 2 === 0
        ? 'rgba(122,166,96,0.32)'
        : 'rgba(62,108,60,0.28)'
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine grass blade strokes
  for (let i = 0; i < 4500; i += 1) {
    const x = (i * 113) % size;
    const y = (i * 227) % size;
    ctx.fillStyle = isDark
      ? i % 2 === 0
        ? 'rgba(48,96,64,0.22)'
        : 'rgba(8,18,12,0.26)'
      : i % 2 === 0
      ? 'rgba(154,196,118,0.22)'
      : 'rgba(46,84,44,0.2)';
    ctx.fillRect(x, y, 2, 5);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), {
    repeatX: 12,
    repeatY: 12,
    srgb: true,
    maxAnisotropy,
  });
}

/**
 * Baked soft contact-shadow AO decal (radial or rounded rect) for photorealistic grounding!
 */
export function createContactShadowTexture(shape = 'radial') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  if (shape === 'rect') {
    // Layered soft rounded rectangle blur for tables, counters, bookshelves
    for (let i = 14; i >= 1; i -= 1) {
      const pad = 10 + (14 - i) * 3.2;
      const r = 24;
      const alpha = 0.032 + (14 - i) * 0.004;
      ctx.fillStyle = `rgba(12, 14, 18, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(size - pad - r, pad);
      ctx.quadraticCurveTo(size - pad, pad, size - pad, pad + r);
      ctx.lineTo(size - pad, size - pad - r);
      ctx.quadraticCurveTo(size - pad, size - pad, size - pad - r, size - pad);
      ctx.lineTo(pad + r, size - pad);
      ctx.quadraticCurveTo(pad, size - pad, pad, size - pad - r);
      ctx.lineTo(pad, pad + r);
      ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2 - 4);
    grad.addColorStop(0.0, 'rgba(10, 12, 16, 0.56)');
    grad.addColorStop(0.45, 'rgba(10, 12, 16, 0.28)');
    grad.addColorStop(0.78, 'rgba(10, 12, 16, 0.08)');
    grad.addColorStop(1.0, 'rgba(10, 12, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft warm golden sunlight pool cast on floor through the panoramic CỬA SỔ windows
 */
export function createSunbeamFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, 'rgba(255, 232, 182, 0.36)');
  grad.addColorStop(0.55, 'rgba(255, 224, 162, 0.16)');
  grad.addColorStop(1.0, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Window mullion shadow bands for realistic architectural light shafts
  ctx.globalCompositeOperation = 'destination-out';
  for (let x = 64; x < 512; x += 64) {
    const mg = ctx.createLinearGradient(x - 7, 0, x + 7, 0);
    mg.addColorStop(0, 'rgba(0,0,0,0)');
    mg.addColorStop(0.5, 'rgba(0,0,0,0.65)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(x - 7, 0, 14, 256);
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Fast tileable 2D value-noise FBM for photorealistic volumetric cumulus clouds
function hash2D(ix, iy, periodX) {
  const x = ((ix % periodX) + periodX) % periodX;
  const n = Math.sin(x * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x, y, periodX) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, periodX);
  const b = hash2D(ix + 1, iy, periodX);
  const c = hash2D(ix, iy + 1, periodX);
  const d = hash2D(ix + 1, iy + 1, periodX);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbmCloud(x, y, periodX) {
  let val = 0;
  let amp = 0.52;
  let freq = 1;
  for (let o = 0; o < 5; o += 1) {
    val += amp * valueNoise2D(x * freq, y * freq, periodX * freq);
    freq *= 2;
    amp *= 0.5;
  }
  return val;
}

export function createSkyDomeTexture(isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  if (isDark) {
    grad.addColorStop(0.0, '#040917');
    grad.addColorStop(0.24, '#0b1838');
    grad.addColorStop(0.45, '#192a52');
    grad.addColorStop(0.53, '#253861');
    grad.addColorStop(0.62, '#141f38');
    grad.addColorStop(1.0, '#080d1a');
  } else {
    // Crisp photographic deep-cerulean zenith -> radiant sunlit horizon (matches dramatic reference sky!)
    grad.addColorStop(0.0, '#124ca6');
    grad.addColorStop(0.2, '#2d75cf');
    grad.addColorStop(0.39, '#76b5ee');
    grad.addColorStop(0.49, '#dcecf8');
    grad.addColorStop(0.54, '#f5eee2');
    grad.addColorStop(0.62, '#c8d6c4');
    grad.addColorStop(1.0, '#6c8867');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1024);

  if (isDark) {
    // Rich multi-magnitude starry night sky
    for (let i = 0; i < 900; i += 1) {
      const sx = (i * 547 + (i % 13) * 19) % 2048;
      const sy = (i * 199 + (i % 7) * 11) % 480;
      const r = i % 11 === 0 ? 2.2 : i % 3 === 0 ? 1.35 : 0.8;
      const alpha = 0.22 + ((i * 17) % 78) / 100;
      ctx.fillStyle = i % 5 === 0 ? `rgba(195,222,255,${alpha})` : `rgba(255,248,232,${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Luminous moon disc + atmospheric silver-blue halo
    const moonGrad = ctx.createRadialGradient(1040, 275, 10, 1040, 275, 175);
    moonGrad.addColorStop(0, 'rgba(255,252,240,0.98)');
    moonGrad.addColorStop(0.14, 'rgba(230,240,255,0.62)');
    moonGrad.addColorStop(0.45, 'rgba(135,175,240,0.16)');
    moonGrad.addColorStop(1, 'rgba(135,175,240,0)');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(860, 100, 360, 360);
  } else {
    // Radiant sunlit afternoon solar corona
    const sunGrad = ctx.createRadialGradient(1320, 310, 16, 1320, 310, 380);
    sunGrad.addColorStop(0, 'rgba(255,253,235,1.0)');
    sunGrad.addColorStop(0.18, 'rgba(255,238,195,0.64)');
    sunGrad.addColorStop(0.5, 'rgba(255,222,168,0.18)');
    sunGrad.addColorStop(1, 'rgba(255,222,168,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(940, 0, 760, 720);
  }

  // Real directional-lit 5-octave FBM towering cumulus clouds (crisp bright tops + dramatic silver-blue shadowed bellies!)
  const cw = 512;
  const ch = 256;
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = cw;
  cloudCanvas.height = ch;
  const cctx = cloudCanvas.getContext('2d');
  const img = cctx.createImageData(cw, ch);
  const data = img.data;
  const periodX = 8;

  for (let py = 0; py < ch; py += 1) {
    const v = py / ch; // 0 = zenith, 0.5 = horizon
    if (v > 0.54) continue;
    // Perspective squash near horizon + natural cumulus altitude band (0.08..0.50)
    const bandFade =
      Math.min(1, Math.max(0, (v - 0.04) / 0.14)) *
      Math.min(1, Math.max(0, (0.53 - v) / 0.08));
    if (bandFade <= 0.001) continue;

    for (let px = 0; px < cw; px += 1) {
      const u = px / cw;
      // Warp coordinates slightly for billowing towering cumulus shapes
      const nx = u * periodX;
      const ny = Math.pow(v * 2.0, 1.35) * 4.4;
      const raw = fbmCloud(nx, ny, periodX);
      const coverage = isDark ? 0.58 : 0.49;
      let density = Math.max(0, (raw - coverage) / (1 - coverage));
      density = Math.min(1, Math.pow(density, 0.78) * 1.45 * bandFade);
      if (density <= 0.01) continue;

      // Sample slightly toward upper-sun direction to compute realistic volumetric self-shadowing!
      const litSample = fbmCloud(nx + 0.14, ny - 0.18, periodX);
      const thickness = Math.max(0, Math.min(1, (litSample - raw) * 3.4 + (1 - v * 1.3) * 0.45));
      // 1 = sunlit bright rim, 0 = deep shaded cloud underside
      const sunLit = Math.max(0, Math.min(1, 0.85 - thickness * 0.78 - (v > 0.36 ? (v - 0.36) * 0.8 : 0)));

      const idx = (py * cw + px) * 4;
      if (isDark) {
        data[idx] = Math.round(32 + sunLit * 58);
        data[idx + 1] = Math.round(46 + sunLit * 70);
        data[idx + 2] = Math.round(78 + sunLit * 86);
        data[idx + 3] = Math.round(density * 110);
      } else {
        // Warm sunlit ivory-white tops (255,253,248) vs dramatic slate-blue shadowed bellies (126,144,174)
        data[idx] = Math.round(126 + sunLit * 129);
        data[idx + 1] = Math.round(142 + sunLit * 111);
        data[idx + 2] = Math.round(172 + sunLit * 78);
        data[idx + 3] = Math.round(Math.min(255, density * 245));
      }
    }
  }
  cctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cloudCanvas, 0, 0, 2048, 1024);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Real alpha-tested painted leafy branch cluster texture (eliminates smooth plastic balloon trees!)
 * variant: 'green' | 'sunlit' | 'blossom' | 'hedge'
 */
export function createFoliageClusterTexture(variant = 'green') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Fine dark woody twig skeleton in center
  ctx.strokeStyle = '#3b2516';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 224);
  ctx.quadraticCurveTo(124, 150, 128, 86);
  ctx.moveTo(126, 165);
  ctx.lineTo(74, 118);
  ctx.moveTo(128, 155);
  ctx.lineTo(182, 112);
  ctx.moveTo(128, 118);
  ctx.lineTo(94, 68);
  ctx.moveTo(128, 115);
  ctx.lineTo(164, 66);
  ctx.stroke();

  const palettes = {
    green: ['#1b4328', '#245834', '#2f6f41', '#3f874c', '#579f55'],
    sunlit: ['#255732', '#357441', '#488f4c', '#63ab57', '#84c265'],
    blossom: ['#8c2215', '#b5321e', '#d94826', '#ef6330', '#f58c3d', '#2b5e38'],
    hedge: ['#173c24', '#215130', '#2b663b', '#3a7c47', '#4c9253'],
  };
  const colors = palettes[variant] || palettes.green;
  const leafCount = variant === 'hedge' ? 140 : 115;

  for (let i = 0; i < leafCount; i += 1) {
    // Organic radial distribution with ragged leafy edges
    const ang = (i * 2.39996) + ((i % 7) * 0.08);
    const r = Math.sqrt((i + 0.5) / leafCount) * (variant === 'hedge' ? 104 : 98);
    const lx = 128 + Math.cos(ang) * r + Math.sin(i * 13) * 8;
    const ly = 124 + Math.sin(ang) * r * 0.92 + Math.cos(i * 17) * 8;
    const lw = variant === 'blossom' ? 13 + (i % 6) * 2.4 : 15 + (i % 7) * 2.8;
    const lh = variant === 'blossom' ? 7 + (i % 4) * 1.6 : 8 + (i % 5) * 1.8;

    // Brighter sunlit leaves on top/outer rim, deeper shadow leaves inside!
    const lightBias = (1 - ly / 256) * 0.65 + (r / 110) * 0.35;
    const ci = Math.min(colors.length - 1, Math.floor(lightBias * colors.length + ((i % 3) - 1) * 0.4));
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang + ((i % 5) - 2) * 0.35);
    ctx.fillStyle = colors[Math.max(0, ci)];
    ctx.beginPath();
    ctx.moveTo(-lw, 0);
    ctx.quadraticCurveTo(0, -lh, lw, 0);
    ctx.quadraticCurveTo(0, lh, -lw, 0);
    ctx.fill();

    // Fine central leaf midrib highlight on larger foreground leaves
    if (i % 3 === 0) {
      ctx.strokeStyle = 'rgba(255,255,220,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-lw * 0.7, 0);
      ctx.lineTo(lw * 0.65, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBarkTextures(maxAnisotropy = 8) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#573e2b';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i += 1) {
    const x = (i * 19 + (i % 5) * 3) % size;
    const dark = i % 2 === 0;
    ctx.strokeStyle = dark ? 'rgba(32,20,12,0.48)' : 'rgba(130,104,80,0.28)';
    ctx.lineWidth = 2 + (i % 4);
    bctx.strokeStyle = dark ? '#2c2c2c' : '#c8c8c8';
    bctx.lineWidth = ctx.lineWidth;

    const drawCrack = (t) => {
      t.beginPath();
      t.moveTo(x, 0);
      for (let y = 0; y <= size; y += 32) {
        t.lineTo(x + Math.sin(y * 0.04 + i) * 5, y);
      }
      t.stroke();
    };
    drawCrack(ctx);
    drawCrack(bctx);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), { repeatX: 2, repeatY: 3, srgb: true, maxAnisotropy }),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), { repeatX: 2, repeatY: 3, srgb: false, maxAnisotropy }),
  };
}

/**
 * Woven architectural ribbed carpet textures (for zone runners & welcome mat!)
 */
export function createCarpetTextures(baseHex = '#9f1239', maxAnisotropy = 8) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Ribbed loop-pile carpet weave lines
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y, size, 2);
    bctx.fillStyle = y % 8 === 0 ? '#404040' : '#c4c4c4';
    bctx.fillRect(0, y, size, 2);
  }
  for (let i = 0; i < 3200; i += 1) {
    const px = (i * 83) % size;
    const py = (i * 157) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(px, py, 2, 2);
    bctx.fillStyle = i % 2 === 0 ? '#b0b0b0' : '#555555';
    bctx.fillRect(px, py, 2, 2);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), { repeatX: 4, repeatY: 2, srgb: true, maxAnisotropy }),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), { repeatX: 4, repeatY: 2, srgb: false, maxAnisotropy }),
  };
}

export function createWelcomeMatTexture(maxAnisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Heavy black rubber beveled rim
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 512, 256);

  // Deep PTIT crimson ribbed carpet insert
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(16, 16, 480, 224);
  for (let y = 16; y < 240; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(16, y, 480, 2);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 456, 200);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 44px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SEAT PTIT', 256, 108);
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.fillText('WELCOME TO PTIT LIBRARY', 256, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createPowerOutletTopTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');

  // Matte brushed charcoal aluminum desktop power hub plate
  ctx.fillStyle = '#1e242e';
  ctx.fillRect(0, 0, 256, 112);
  ctx.strokeStyle = '#3c4657';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 104);

  // 2 Universal 3-prong power sockets
  [54, 134].forEach((sx) => {
    ctx.fillStyle = '#11151c';
    ctx.beginPath();
    ctx.arc(sx, 56, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#05070a';
    // Left/right slots + center ground
    ctx.fillRect(sx - 13, 46, 6, 18);
    ctx.fillRect(sx + 7, 46, 6, 18);
    ctx.beginPath();
    ctx.arc(sx, 71, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // USB-A (blue tongue) + USB-C port
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(184, 30, 26, 14);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(187, 34, 20, 4);

  ctx.fillStyle = '#0b0e14';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(188, 56, 18, 9, 4) : ctx.fillRect(188, 56, 18, 9);
  ctx.fill();

  // Red rocker switch + glowing emerald LED indicator
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(222, 34, 18, 28);
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(231, 78, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOpenBookPageTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  // Warm cream paper with subtle center binding crease shadow
  ctx.fillStyle = '#f8f3e6';
  ctx.fillRect(0, 0, 512, 384);
  const crease = ctx.createLinearGradient(0, 0, 512, 0);
  crease.addColorStop(0, 'rgba(90,72,48,0.12)');
  crease.addColorStop(0.08, 'rgba(90,72,48,0)');
  crease.addColorStop(0.92, 'rgba(90,72,48,0)');
  crease.addColorStop(1, 'rgba(90,72,48,0.16)');
  ctx.fillStyle = crease;
  ctx.fillRect(0, 0, 512, 384);

  // Chapter header + realistic paragraph lines + math/architecture diagram!
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(36, 34, 240, 12);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(36, 54, 90, 4);

  ctx.fillStyle = '#475569';
  for (let i = 0; i < 11; i += 1) {
    const w = 360 + ((i * 37) % 85);
    ctx.fillRect(36, 76 + i * 16, Math.min(430, w), 5);
  }

  // Printed diagram box at bottom
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 266, 210, 84);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(56, 336);
  ctx.quadraticCurveTo(118, 272, 165, 312);
  ctx.quadraticCurveTo(205, 342, 236, 282);
  ctx.stroke();

  // Notes next to diagram
  ctx.fillStyle = '#64748b';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(272, 274 + i * 15, 175 - (i % 2) * 35, 5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBookSpineTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ececec';
  ctx.fillRect(0, 0, 128, 256);

  // Subtle cloth hardcover grain
  for (let i = 0; i < 800; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect((i * 37) % 128, (i * 71) % 256, 2, 2);
  }
  // Classic library spine gold/cream header bands + white call-number sticker near bottom!
  ctx.fillStyle = 'rgba(255,245,210,0.65)';
  ctx.fillRect(0, 28, 128, 10);
  ctx.fillRect(0, 44, 128, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, 72, 128, 52);
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillRect(16, 198, 96, 30);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMonitorScreenTexture(variant = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // High-DPI crisp developer/student UI
  ctx.fillStyle = variant === 1 ? '#0b1324' : '#0f172a';
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 30);
  ['#ef4444', '#f59e0b', '#22c55e'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(18 + i * 18, 15, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px monospace';
  ctx.fillText(variant === 1 ? 'seatptit.edu.vn/analytics' : 'SeatMap3D.jsx — PTIT Study Hub', 76, 19);

  if (variant === 1) {
    ctx.fillStyle = '#131d33';
    ctx.fillRect(16, 44, 224, 256);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(256, 44, 240, 118);
    ctx.fillRect(256, 176, 240, 124);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(32, 64, 138, 12);
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < 8; i += 1) {
      ctx.fillRect(32, 92 + i * 24, 176 - (i % 3) * 38, 7);
    }
    ['#34d399', '#38bdf8', '#f59e0b', '#fb7185', '#a78bfa', '#2dd4bf'].forEach((col, i) => {
      const h = 28 + ((i * 19) % 62);
      ctx.fillStyle = col;
      ctx.fillRect(276 + i * 34, 148 - h, 20, h);
    });
  } else {
    ctx.fillStyle = '#0c1220';
    ctx.fillRect(0, 30, 88, 290);
    for (let s = 0; s < 8; s += 1) {
      ctx.fillStyle = s === 1 ? '#38bdf8' : '#334155';
      ctx.fillRect(14, 48 + s * 28, 56, 8);
    }
    const lineColors = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#94a3b8'];
    for (let i = 0; i < 13; i += 1) {
      ctx.fillStyle = lineColors[(i + variant * 2) % lineColors.length];
      const indent = (i % 3) * 20;
      const w = 96 + ((i * 67 + variant * 31) % 240);
      ctx.fillRect(108 + indent, 46 + i * 20, w, 7);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignboardTexture(title, subtitle, { bg = '#111827', accent = '#c8102e', textColor = '#ffffff' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Clean architectural red PTIT accent bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 26, 256);
  ctx.fillRect(26, 240, 998, 16);

  ctx.fillStyle = textColor;
  ctx.font = '800 76px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 524, 108);

  if (subtitle) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 32px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle, 524, 184);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlazaPavingTextures(isDark, maxAnisotropy = 8) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  const tones = isDark
    ? ['#283244', '#2e394d', '#242d3d', '#313d52']
    : ['#cfc7b9', '#c6beb0', '#d5cdc0', '#bfb7a9'];

  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  // Staggered running-bond granite architectural plaza pavers
  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r += 1) {
    const offset = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c += 1) {
      const x = c * cw + offset;
      const y = r * rh;
      ctx.fillStyle = tones[(r * 3 + Math.abs(c) * 5) % tones.length];
      ctx.fillRect(x, y, cw, rh);

      ctx.strokeStyle = isDark ? 'rgba(10,14,22,0.72)' : 'rgba(115,106,94,0.48)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);

      bctx.strokeStyle = '#262626';
      bctx.lineWidth = 3;
      bctx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
    }
  }

  for (let i = 0; i < 2400; i += 1) {
    const px = (i * 131) % size;
    const py = (i * 257) % size;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.02)' : 'rgba(85,78,68,0.05)';
    ctx.fillRect(px, py, 2, 2);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), {
      repeatX: 12,
      repeatY: 8,
      srgb: true,
      maxAnisotropy,
    }),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), {
      repeatX: 12,
      repeatY: 8,
      srgb: false,
      maxAnisotropy,
    }),
  };
}

export function createAsphaltRoadTexture(isDark, maxAnisotropy = 8) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Sun-weathered pale asphalt (like reference street photo!) in daytime, deep rain-sleek slate at night
  ctx.fillStyle = isDark ? '#1d2431' : '#767b84';
  ctx.fillRect(0, 0, size, size);

  // Subtle dark tire-wear lane tracks along X
  [145, 205, 305, 365].forEach((ty) => {
    const tg = ctx.createLinearGradient(0, ty - 22, 0, ty + 22);
    tg.addColorStop(0, 'rgba(0,0,0,0)');
    tg.addColorStop(0.5, isDark ? 'rgba(5,8,14,0.28)' : 'rgba(38,42,48,0.18)');
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(0, ty - 22, size, 44);
  });

  // Crisp blue pedestrian shoulder lane strips (iconic street aesthetic from reference photo!)
  ctx.fillStyle = isDark ? '#1c3b57' : '#5386b0';
  ctx.fillRect(0, 0, size, 44);
  ctx.fillRect(0, size - 44, size, 44);

  // Fine weathered asphalt aggregate noise + hairline micro-cracks
  for (let i = 0; i < 8500; i += 1) {
    const x = (i * 173 + (i % 11) * 7) % size;
    const y = (i * 317 + (i % 7) * 13) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = isDark ? 'rgba(0,0,0,0.35)' : 'rgba(42,46,52,0.26)';
  ctx.lineWidth = 1.2;
  for (let c = 0; c < 6; c += 1) {
    let cx = 40 + c * 80;
    let cy = 90 + (c * 53) % 300;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s += 1) {
      cx += 14 + (s % 3) * 6;
      cy += ((s + c) % 2 === 0 ? 1 : -1) * 9;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Crisp painted white shoulder edge lines + slightly weathered dashed center line
  ctx.fillStyle = isDark ? 'rgba(226,232,240,0.58)' : 'rgba(250,252,255,0.88)';
  ctx.fillRect(0, 44, size, 9);
  ctx.fillRect(0, size - 53, size, 9);

  ctx.fillStyle = isDark ? 'rgba(250,204,21,0.62)' : 'rgba(255,252,240,0.88)';
  ctx.fillRect(34, size / 2 - 5, 196, 10);
  ctx.fillRect(290, size / 2 - 5, 196, 10);

  return configureTexture(new THREE.CanvasTexture(canvas), {
    repeatX: 6,
    repeatY: 1,
    srgb: true,
    maxAnisotropy,
  });
}

/**
 * High-res procedural university building facade (Daytime sky-reflective glass + Nighttime individually lit rooms!)
 */
export function createBuildingFacadeTextures(
  isDark,
  style = 'cream',
  maxAnisotropy = 8,
  { repeatX = 2, repeatY = 1 } = {}
) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const ectx = emissiveCanvas.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  const wallPalette = {
    cream: isDark ? '#323c4e' : '#ddd4c4',
    terracotta: isDark ? '#3d3034' : '#c99c82',
    modern: isDark ? '#2a3547' : '#cbd3dc',
  };
  ctx.fillStyle = wallPalette[style] || wallPalette.cream;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural horizontal concrete bands & vertical pilasters
  const floors = 4;
  const bays = 6;
  const fh = size / floors;
  const bw = size / bays;

  for (let f = 0; f < floors; f += 1) {
    const fy = f * fh;
    // Projecting slab shadow & subtle rain-streak weathering under every ledge!
    const rainGrad = ctx.createLinearGradient(0, fy, 0, fy + 26);
    rainGrad.addColorStop(0, isDark ? 'rgba(6,10,18,0.68)' : 'rgba(54,48,42,0.34)');
    rainGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rainGrad;
    ctx.fillRect(0, fy, size, 26);

    // Architectural tile/concrete panel seams + weathering streaks
    for (let st = 0; st < 18; st += 1) {
      const sx = (st * 43 + f * 19) % size;
      ctx.fillStyle = isDark ? 'rgba(0,0,0,0.14)' : 'rgba(66,58,48,0.09)';
      ctx.fillRect(sx, fy + 4, 3, 22 + (st % 4) * 10);
    }

    // Concrete spandrel band + fine concrete joints
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,252,246,0.36)';
    ctx.fillRect(0, fy + fh - 16, size, 12);

    for (let b = 0; b < bays; b += 1) {
      const bx = b * bw;
      const wx = bx + 10;
      const wy = fy + 22;
      const ww = bw - 20;
      const wh = fh - 44;

      // Recessed architectural window sill + dark aluminum outer reveal
      ctx.fillStyle = '#18202c';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      ctx.fillStyle = isDark ? '#3c4759' : '#c9c1b4';
      ctx.fillRect(wx - 5, wy + wh + 2, ww + 10, 5);

      const roomSeed = f * 17 + b * 29 + (style === 'terracotta' ? 7 : style === 'modern' ? 13 : 3);
      const isLitAtNight = isDark && (roomSeed % 5 !== 0);

      if (isLitAtNight) {
        const warmRoom = roomSeed % 3 !== 0;
        const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, warmRoom ? '#fde68a' : '#bae6fd');
        grad.addColorStop(1, warmRoom ? '#f59e0b' : '#38bdf8');
        ctx.fillStyle = grad;
        ctx.fillRect(wx, wy, ww, wh);

        // Subtle interior ceiling blind / curtain silhouette inside lit rooms!
        if (roomSeed % 2 === 0) {
          ctx.fillStyle = 'rgba(25,20,16,0.28)';
          ctx.fillRect(wx, wy, ww, wh * 0.28);
        }

        ectx.fillStyle = warmRoom ? '#f5c77e' : '#7cc4e8';
        ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        if (roomSeed % 2 === 0) {
          ectx.fillStyle = '#222222';
          ectx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.26);
        }
      } else {
        // Realistic sky+cloud reflecting glass with subtle venetian blinds inside!
        const grad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        if (isDark) {
          grad.addColorStop(0, '#162238');
          grad.addColorStop(1, '#0b1220');
        } else {
          grad.addColorStop(0, '#7ab8e3');
          grad.addColorStop(0.45, '#3b6d96');
          grad.addColorStop(1, '#1d3954');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(wx, wy, ww, wh);

        // Partially pulled interior blinds (realistic variation per window!)
        if (!isDark && roomSeed % 3 === 0) {
          ctx.fillStyle = 'rgba(235,230,220,0.42)';
          ctx.fillRect(wx, wy, ww, wh * 0.34);
        }

        if (!isDark) {
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + ww * 0.72, wy);
          ctx.lineTo(wx, wy + wh * 0.62);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Window mullions (vertical & horizontal divider bars)
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      ctx.fillRect(wx, wy + wh * 0.62, ww, 2.5);
      if (isLitAtNight) {
        ectx.fillStyle = '#000000';
        ectx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
        ectx.fillRect(wx, wy + wh * 0.62, ww, 3);
      }
    }
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), {
      repeatX,
      repeatY,
      srgb: true,
      maxAnisotropy,
    }),
    emissiveMap: configureTexture(new THREE.CanvasTexture(emissiveCanvas), {
      repeatX,
      repeatY,
      srgb: true,
      maxAnisotropy,
    }),
  };
}

export function createWallArtTexture(title, subtitle, accent = '#c8102e') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle architectural geometric accent
  ctx.fillStyle = accent;
  ctx.fillRect(28, 28, 12, 264);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.04)';
  ctx.beginPath();
  ctx.arc(410, 160, 110, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 40px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 62, 138);

  ctx.fillStyle = '#475569';
  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 62, 184);

  ctx.fillStyle = accent;
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  ctx.fillText('SEATPTIT • THƯ VIỆN SỐ THÔNG MINH', 62, 246);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLockerNumberTexture(numStr) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 64, 32);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 60, 28);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 18px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 32, 17);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTextSprite(
  text,
  { bg = 'rgba(15,23,42,0.84)', color = '#ffffff', fontSize = 25, width = 460, height = 74 } = {}
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const r = 20;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(r, 4);
  ctx.lineTo(width - r, 4);
  ctx.quadraticCurveTo(width - 4, 4, width - 4, r);
  ctx.lineTo(width - 4, height - r);
  ctx.quadraticCurveTo(width - 4, height - 4, width - r, height - 4);
  ctx.lineTo(r, height - 4);
  ctx.quadraticCurveTo(4, height - 4, 4, height - r);
  ctx.lineTo(4, r);
  ctx.quadraticCurveTo(4, 4, r, 4);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(width / 112, height / 112, 1);
  sprite.renderOrder = 10;
  return sprite;
}

// ---------------- ROUNDED-RECTANGLE EXTRUDE BUILDER ----------------

export function createRoundedRectExtrude(width, depth, radius, thickness, bevel = 0.012) {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw * 0.95, hd * 0.95);

  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.005, thickness - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });

  geo.rotateX(-Math.PI / 2);
  geo.center();

  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * 0.65, uv.getY(i) * 0.65);
    }
    uv.needsUpdate = true;
  }

  return geo;
}

// ---------------- MERGED HIGH-PERFORMANCE ERGONOMIC CHAIR GEOMETRIES ----------------

/**
 * Merges static chair frame, upholstery, back shell & hydraulic stem so 148 chairs
 * render with ultra-low draw calls (~18x faster!) while looking cleaner & more sculptural.
 */
export function createChairSharedGeometries() {
  // 1. Upholstery (merged sculpted waterfall cushion + contoured lumbar backrest)
  const cushion = createRoundedRectExtrude(0.47, 0.45, 0.1, 0.078, 0.018);
  cushion.translate(0, 0.455, 0.005);

  const backrest = createRoundedRectExtrude(0.43, 0.44, 0.1, 0.056, 0.014);
  backrest.rotateX(Math.PI / 2 - 0.11);
  backrest.translate(0, 0.74, -0.205);

  const fabricMerged = safeMergeGeometries([cushion, backrest]);

  // Executive backrest + headrest for staff chairs
  const execBack = createRoundedRectExtrude(0.46, 0.54, 0.1, 0.058, 0.014);
  execBack.rotateX(Math.PI / 2 - 0.1);
  execBack.translate(0, 0.79, -0.205);
  const headrest = createRoundedRectExtrude(0.28, 0.14, 0.05, 0.048, 0.012);
  headrest.rotateX(Math.PI / 2 - 0.06);
  headrest.translate(0, 1.13, -0.228);
  const execFabricMerged = safeMergeGeometries([cushion, execBack, headrest]);

  // 2. Ergonomic frame merged (5-star wheelbase + 5 rolling wheels + tilt box + lumbar spine + T-armrests)
  const frameParts = [];
  const hub = new THREE.CylinderGeometry(0.052, 0.066, 0.064, 12);
  hub.translate(0, 0.078, 0);
  frameParts.push(hub);

  const tiltMech = new THREE.BoxGeometry(0.16, 0.052, 0.18);
  tiltMech.translate(0, 0.405, -0.02);
  frameParts.push(tiltMech);

  for (let i = 0; i < 5; i += 1) {
    const ang = (i * Math.PI * 2) / 5;
    // Tapered rounded tubular aluminum caster leg (not boxy!)
    const arm = new THREE.CylinderGeometry(0.011, 0.017, 0.25, 10);
    arm.rotateX(Math.PI / 2 + 0.12);
    arm.rotateY(ang);
    arm.translate(Math.sin(ang) * 0.125, 0.06, Math.cos(ang) * 0.125);
    frameParts.push(arm);

    const caster = new THREE.CylinderGeometry(0.025, 0.025, 0.028, 12);
    caster.rotateZ(Math.PI / 2);
    caster.rotateY(ang);
    caster.translate(Math.sin(ang) * 0.235, 0.025, Math.cos(ang) * 0.235);
    frameParts.push(caster);
  }

  const spine = new THREE.CylinderGeometry(0.024, 0.032, 0.36, 10);
  spine.scale(1.3, 1, 0.6);
  spine.rotateX(-0.15);
  spine.translate(0, 0.56, -0.225);
  frameParts.push(spine);

  [-0.25, 0.25].forEach((ax) => {
    const post = new THREE.CylinderGeometry(0.016, 0.019, 0.2, 8);
    post.translate(ax, 0.545, -0.02);
    frameParts.push(post);

    const pad = createRoundedRectExtrude(0.068, 0.28, 0.026, 0.028, 0.006);
    pad.translate(ax, 0.65, -0.01);
    frameParts.push(pad);
  });

  const frameMerged = safeMergeGeometries(frameParts);
  frameParts.forEach((g) => g.dispose());

  // 3. Rear charcoal ergonomic shell
  const backShell = createRoundedRectExtrude(0.44, 0.45, 0.1, 0.022, 0.006);
  backShell.rotateX(Math.PI / 2 - 0.11);
  backShell.translate(0, 0.74, -0.236);

  const execBackShell = createRoundedRectExtrude(0.47, 0.55, 0.1, 0.024, 0.006);
  execBackShell.rotateX(Math.PI / 2 - 0.1);
  execBackShell.translate(0, 0.79, -0.238);

  // 4. Chrome hydraulic piston stem
  const chromeStem = new THREE.CylinderGeometry(0.029, 0.038, 0.34, 12);
  chromeStem.translate(0, 0.245, 0);

  // 5. Floor contact AO plane + selection ring + beacon + lightweight raycast hitbox
  const contactAO = new THREE.PlaneGeometry(0.84, 0.84);
  contactAO.rotateX(-Math.PI / 2);
  contactAO.translate(0, 0.011, -0.02);

  const hitBox = new THREE.BoxGeometry(0.62, 1.02, 0.62);
  hitBox.translate(0, 0.52, -0.02);

  cushion.dispose();
  backrest.dispose();
  execBack.dispose();
  headrest.dispose();

  return {
    fabricMerged,
    execFabricMerged,
    frameMerged,
    backShell,
    execBackShell,
    chromeStem,
    contactAO,
    hitBox,
    ring: new THREE.RingGeometry(0.35, 0.44, 32),
    beacon: new THREE.OctahedronGeometry(0.13, 0),
  };
}

/**
 * Builds a complete sculpted executive/staff chair (4 meshes total thanks to merged geometry!)
 */
export function buildSculptedChair(
  geos,
  { fabricMat, frameMat, chromeMat, shellMat, contactAoMat = null, isExecutive = false }
) {
  const root = new THREE.Group();

  const frame = new THREE.Mesh(geos.frameMerged, frameMat);
  frame.castShadow = true;
  frame.receiveShadow = true;

  const stem = new THREE.Mesh(geos.chromeStem, chromeMat);

  const fabric = new THREE.Mesh(isExecutive ? geos.execFabricMerged : geos.fabricMerged, fabricMat);
  fabric.castShadow = true;
  fabric.receiveShadow = true;

  const shell = new THREE.Mesh(isExecutive ? geos.execBackShell : geos.backShell, shellMat);
  shell.castShadow = true;

  root.add(frame, stem, fabric, shell);

  if (contactAoMat) {
    const ao = new THREE.Mesh(geos.contactAO, contactAoMat);
    ao.renderOrder = 1;
    root.add(ao);
  }

  return root;
}

// ---------------- OPENABLE STEEL LOCKER ----------------

export function buildOpenableLocker({
  index,
  bodyMat,
  doorMat,
  interiorMat,
  chromeMat,
  accentColor,
  width = 0.8,
  height = 1.98,
  depth = 0.56,
}) {
  const w = width;
  const h = height;
  const d = depth;
  const wallT = 0.028;

  const group = new THREE.Group();
  const numStr = String(index + 1).padStart(2, '0');
  const lockerUserData = { isLocker: true, lockerIndex: index, lockerNumber: numStr };
  group.userData = lockerUserData;

  const back = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, w), interiorMat);
  back.position.set(d / 2 - wallT / 2, h / 2, 0);

  const backOuter = new THREE.Mesh(new THREE.BoxGeometry(0.012, h, w), bodyMat);
  backOuter.position.set(d / 2 + 0.004, h / 2, 0);
  backOuter.castShadow = true;
  backOuter.receiveShadow = true;

  const leftSide = new THREE.Mesh(new THREE.BoxGeometry(d, h, wallT), bodyMat);
  leftSide.position.set(0, h / 2, -w / 2 + wallT / 2);

  const rightSide = new THREE.Mesh(new THREE.BoxGeometry(d, h, wallT), bodyMat);
  rightSide.position.set(0, h / 2, w / 2 - wallT / 2);

  const topPanel = new THREE.Mesh(new THREE.BoxGeometry(d, wallT, w), bodyMat);
  topPanel.position.set(0, h - wallT / 2, 0);

  const botPanel = new THREE.Mesh(new THREE.BoxGeometry(d, wallT, w), interiorMat);
  botPanel.position.set(0, wallT / 2, 0);

  const shelf1 = new THREE.Mesh(new THREE.BoxGeometry(d - 0.06, 0.02, w - 0.05), interiorMat);
  shelf1.position.set(0.02, 0.96, 0);

  const shelf2 = new THREE.Mesh(new THREE.BoxGeometry(d - 0.06, 0.02, w - 0.05), interiorMat);
  shelf2.position.set(0.02, 1.46, 0);

  [back, backOuter, leftSide, rightSide, topPanel, botPanel].forEach((m) => {
    m.frustumCulled = false;
    m.userData = lockerUserData;
  });

  group.add(back, backOuter, leftSide, rightSide, topPanel, botPanel, shelf1, shelf2);

  // Realistic student items inside lockers
  if (index % 3 === 0) {
    const book1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.045, 0.19),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.75 })
    );
    book1.position.set(0.04, 1.0, -0.05);
    book1.rotation.y = 0.14;
    const book2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.038, 0.17),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 })
    );
    book2.position.set(0.04, 1.045, -0.04);
    book2.rotation.y = -0.1;
    group.add(book1, book2);
  } else if (index % 3 === 1) {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.35, roughness: 0.3 })
    );
    bottle.position.set(0.02, 1.08, 0.1);
    const bag = new THREE.Mesh(
      createRoundedRectExtrude(0.26, 0.3, 0.07, 0.38, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    bag.position.set(0.05, 0.24, 0);
    group.add(bottle, bag);
  } else {
    const notebook = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.03, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 })
    );
    notebook.position.set(0.04, 1.49, 0);
    group.add(notebook);
  }

  // Hinged door pivot
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-d / 2 + 0.015, 0, -w / 2 + 0.025);
  doorPivot.userData = lockerUserData;

  const doorW = w - 0.05;
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.026, h - 0.06, doorW), doorMat);
  doorMesh.position.set(0, h / 2, doorW / 2);
  doorMesh.castShadow = true;
  doorMesh.receiveShadow = true;
  doorMesh.userData = lockerUserData;

  const plateMat = new THREE.MeshStandardMaterial({
    map: createLockerNumberTexture(numStr),
    roughness: 0.38,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), plateMat);
  plate.rotation.y = -Math.PI / 2;
  plate.position.set(-0.015, h - 0.18, doorW / 2);
  plate.userData = lockerUserData;

  const ventMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  for (let v = 0; v < 4; v += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, doorW * 0.56), ventMat);
    slat.position.set(-0.015, h - 0.34 - v * 0.036, doorW / 2);
    slat.userData = lockerUserData;
    doorPivot.add(slat);
  }

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.022), chromeMat);
  handle.position.set(-0.026, 1.05, doorW - 0.065);
  handle.userData = lockerUserData;

  const lockCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 10), chromeMat);
  lockCyl.rotation.z = Math.PI / 2;
  lockCyl.position.set(-0.018, 1.18, doorW - 0.065);
  lockCyl.userData = lockerUserData;

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });
  const ledMesh = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), ledMat);
  ledMesh.position.set(-0.02, 1.24, doorW - 0.065);
  ledMesh.userData = lockerUserData;

  doorPivot.add(doorMesh, plate, handle, lockCyl, ledMesh);
  group.add(doorPivot);

  return { group, doorPivot, ledMat, isOpen: false, angle: 0, targetAngle: 0, number: numStr };
}

// ---------------- ARCHITECTURAL BOOKSHELVES (MERGED VERTEX-COLORED BOOKS = 1 DRAW CALL/SHELF) ----------------

function createColoredBoxGeometry(sx, sy, sz, colorHex, tx, ty, tz, rotZ = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(tx, ty, tz);
  const nonIdx = g.index ? g.toNonIndexed() : g;
  if (nonIdx !== g) g.dispose();

  const count = nonIdx.attributes.position.count;
  const col = new THREE.Color(colorHex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIdx;
}

function mergeVertexColoredGeometries(geometries) {
  const merged = mergeGeometries(geometries, false);
  geometries.forEach((g) => g.dispose());
  return merged;
}

/**
 * Builds the architectural wooden bookshelf cabinet with ALL 5 tiers richly stocked with books.
 * Uses a single merged vertex-colored Mesh attached directly to the shelf group (1 draw call,
 * 100% compatible with every GPU/WebGL driver, zero InstancedMesh culling/color quirks!).
 */
export function buildDetailedBookshelf(
  seedIndex,
  {
    darkWoodMat,
    woodMat,
    brassMat,
    length = 8.4,
  }
) {
  const g = new THREE.Group();
  const w = 0.72;
  const h = 2.18;
  const d = length;

  // Plinth base + architectural cornice crown + end panels + vertical bay dividers + central spine
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), darkWoodMat);
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;

  const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.07, d + 0.08), woodMat);
  crown.position.y = h - 0.035;
  crown.castShadow = true;

  const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.11, 0.026, d + 0.11), darkWoodMat);
  crownTrim.position.y = h - 0.004;

  const endFront = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.055), darkWoodMat);
  endFront.position.set(0, h / 2, d / 2 - 0.028);
  endFront.castShadow = true;

  const endBack = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.055), darkWoodMat);
  endBack.position.set(0, h / 2, -d / 2 + 0.028);
  endBack.castShadow = true;

  const spineWall = new THREE.Mesh(new THREE.BoxGeometry(0.032, h - 0.15, d - 0.08), darkWoodMat);
  spineWall.position.set(0, h / 2, 0);

  g.add(base, crown, crownTrim, endFront, endBack, spineWall);
  [base, crown, crownTrim, endFront, endBack, spineWall].forEach((m) => {
    m.frustumCulled = false;
  });

  if (brassMat) {
    [-d / 2 - 0.003, d / 2 + 0.003].forEach((ez) => {
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.01), brassMat);
      plaque.position.set(0, 1.65, ez);
      g.add(plaque);
    });
  }

  const bayCount = Math.max(2, Math.round(d / 1.4));
  const usableD = d - 0.11;
  const baySpan = usableD / bayCount;
  const compartments = [];
  for (let bi = 0; bi < bayCount; bi += 1) {
    const zStart = -usableD / 2 + bi * baySpan + 0.024;
    const zEnd = -usableD / 2 + (bi + 1) * baySpan - 0.024;
    compartments.push([zStart, zEnd]);
    if (bi > 0) {
      const divZ = -usableD / 2 + bi * baySpan;
      const divWall = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.15, 0.04), darkWoodMat);
      divWall.position.set(0, h / 2, divZ);
      divWall.frustumCulled = false;
      g.add(divWall);
    }
  }

  const shelfHeights = [0.54, 0.96, 1.38, 1.8];
  shelfHeights.forEach((sy) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w - 0.03, 0.032, d - 0.06), woodMat);
    plank.position.y = sy;
    plank.receiveShadow = true;
    plank.frustumCulled = false;
    g.add(plank);
  });

  // Populate ALL 5 shelf tiers (including top tier!) with merged vertex-colored 3D books on BOTH sides
  const bookPalette = [
    0x9f1239, 0x1d4ed8, 0x15803d, 0x92400e, 0x6d28d9,
    0x0e7490, 0x334155, 0xc2410c, 0xb45309, 0xe7e5e4,
    0x0f766e, 0x7f1d1d, 0x2563eb, 0x4d7c0f, 0xbe185d,
  ];
  const tierSpecs = [
    { fy: 0.14, maxH: 0.34 },
    { fy: 0.556, maxH: 0.34 },
    { fy: 0.976, maxH: 0.34 },
    { fy: 1.396, maxH: 0.34 },
    { fy: 1.816, maxH: 0.27 }, // Top tier fits cleanly under crown!
  ];

  const bookGeos = [];
  tierSpecs.forEach(({ fy, maxH }, tierIdx) => {
    compartments.forEach(([zStart, zEnd], compIdx) => {
      [-1, 1].forEach((side) => {
        let curZ = zStart + 0.035;
        let bi = seedIndex * 37 + tierIdx * 19 + compIdx * 13 + (side > 0 ? 7 : 0);
        while (curZ < zEnd - 0.11) {
          const thick = 0.056 + ((bi * 7) % 5) * 0.017;
          const rawH = 0.21 + ((bi * 13) % 6) * 0.022;
          const bh = Math.min(maxH, rawH);
          const bDepth = 0.23 + ((bi * 3) % 4) * 0.022;
          if (curZ + thick > zEnd - 0.03) break;

          const isGapAfter = bi % 9 === 0;
          const lx = side * (0.045 + bDepth / 2);
          const ly = fy + bh / 2;
          const lz = curZ + thick / 2;

          // Subtle organic brightness variance
          const baseCol = new THREE.Color(bookPalette[bi % bookPalette.length]);
          baseCol.multiplyScalar(0.9 + ((bi * 29) % 18) * 0.011);

          bookGeos.push(
            createColoredBoxGeometry(
              bDepth,
              bh,
              Math.max(0.036, thick - 0.006),
              baseCol.getHex(),
              lx,
              ly,
              lz
            )
          );

          curZ += thick + (isGapAfter ? 0.048 : 0.006);
          bi += 1;
        }
      });
    });
  });

  if (bookGeos.length > 0) {
    const mergedBooksGeo = mergeVertexColoredGeometries(bookGeos);
    const spineTex = createBookSpineTexture();
    const booksMat = new THREE.MeshStandardMaterial({
      map: spineTex,
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
    });
    const booksMesh = new THREE.Mesh(mergedBooksGeo, booksMat);
    booksMesh.castShadow = true;
    booksMesh.receiveShadow = true;
    booksMesh.frustumCulled = false;
    g.add(booksMesh);
  }

  return g;
}

export function createInstancedBooksMesh() {
  return new THREE.Group();
}

// ---------------- ULTRA-DETAILED CLOSE-UP DESK PROPS ----------------

let cachedPageTex = null;

export function buildDeskBook({ coverColor = 0x1e3a8a, open = false } = {}) {
  const g = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color: coverColor, roughness: 0.62 });
  const pageSideMat = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.92 });

  if (open) {
    if (!cachedPageTex) cachedPageTex = createOpenBookPageTexture();
    const pageTopMat = new THREE.MeshStandardMaterial({ map: cachedPageTex, roughness: 0.85 });

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.011, 0.22), coverMat);
    spine.position.y = 0.0055;

    const leftCover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.006, 0.22), coverMat);
    leftCover.position.set(-0.084, 0.004, 0);
    const rightCover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.006, 0.22), coverMat);
    rightCover.position.set(0.084, 0.004, 0);

    const leftPages = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.208), pageSideMat);
    leftPages.position.set(-0.08, 0.013, 0);
    leftPages.rotation.z = -0.045;
    const rightPages = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.208), pageSideMat);
    rightPages.position.set(0.08, 0.013, 0);
    rightPages.rotation.z = 0.045;

    // Crisp printed academic pages with diagram & typography
    const leftSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.146, 0.204), pageTopMat);
    leftSheet.rotation.x = -Math.PI / 2;
    leftSheet.rotation.y = -0.045;
    leftSheet.position.set(-0.08, 0.021, 0);
    const rightSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.146, 0.204), pageTopMat);
    rightSheet.rotation.x = -Math.PI / 2;
    rightSheet.rotation.y = 0.045;
    rightSheet.position.set(0.08, 0.021, 0);

    // Thin crimson satin ribbon bookmark trailing neatly off bottom edge
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.002, 0.27), ribbonMat);
    ribbon.position.set(0.005, 0.019, 0.022);
    ribbon.rotation.y = 0.06;

    g.add(spine, leftCover, rightCover, leftPages, rightPages, leftSheet, rightSheet, ribbon);
  } else {
    // Hardcover book with recessed cream page block, gold foil cover border & title badge
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.164, 0.025, 0.228), pageSideMat);
    pages.position.set(0.005, 0.0165, 0);

    const botCover = new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.005, 0.242), coverMat);
    botCover.position.y = 0.0025;
    const topCover = new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.005, 0.242), coverMat);
    topCover.position.y = 0.0305;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.033, 0.242), coverMat);
    spine.position.set(-0.085, 0.0165, 0);

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.72, roughness: 0.28 });
    const bandTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.0015, 0.006), goldMat);
    bandTop.position.set(0.004, 0.0335, -0.085);
    const bandBot = bandTop.clone();
    bandBot.position.z = 0.085;

    const labelStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.002, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
    );
    labelStrip.position.set(0.004, 0.0335, -0.025);

    g.add(pages, botCover, topCover, spine, bandTop, bandBot, labelStrip);
  }

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function buildDeskPen({ color = 0x2563eb, chromeMat } = {}) {
  const g = new THREE.Group();
  const barrelMat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.6,
  });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.9 });
  const metalMat = chromeMat || new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.88, roughness: 0.18 });

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0054, 0.0054, 0.092, 12), barrelMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(-0.016, 0.0062, 0);

  // Textured rubber finger grip near tip
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0058, 0.036, 12), gripMat);
  grip.rotation.z = Math.PI / 2;
  grip.position.set(0.044, 0.0062, 0);

  // Chrome divider ring
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0061, 0.0061, 0.004, 12), metalMat);
  ring.rotation.z = Math.PI / 2;
  ring.position.set(0.026, 0.0062, 0);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0056, 0.022, 12), metalMat);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(0.073, 0.0062, 0);

  const clicker = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.015, 10), metalMat);
  clicker.rotation.z = Math.PI / 2;
  clicker.position.set(-0.068, 0.0062, 0);

  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.0022, 0.0032), metalMat);
  clip.position.set(-0.038, 0.0126, 0);

  g.add(barrel, grip, ring, tip, clicker, clip);
  return g;
}

export function buildDeskEraser() {
  const g = new THREE.Group();
  const rubber = new THREE.Mesh(
    createRoundedRectExtrude(0.058, 0.025, 0.004, 0.014, 0.002),
    new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.92 })
  );
  rubber.position.y = 0.007;

  const sleeve = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.0154, 0.0268),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.56 })
  );
  sleeve.position.set(-0.007, 0.0075, 0);

  const whiteStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.0158, 0.0271),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 })
  );
  whiteStripe.position.set(0.002, 0.0075, 0);

  const redStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.005, 0.016, 0.0273),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })
  );
  redStripe.position.set(0.009, 0.0075, 0);

  g.add(rubber, sleeve, whiteStripe, redStripe);
  return g;
}

export function buildDeskWaterCup({ style = 'glass' } = {}) {
  const g = new THREE.Group();

  // Natural cork coaster beneath EVERY cup/mug for instant close-up realism!
  const coaster = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.049, 0.005, 20),
    new THREE.MeshStandardMaterial({ color: 0x9c744c, roughness: 0.94 })
  );
  coaster.position.y = 0.0025;
  coaster.receiveShadow = true;
  g.add(coaster);

  if (style === 'mug') {
    const mugMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5f2eb,
      roughness: 0.22,
      clearcoat: 0.65,
      clearcoatRoughness: 0.15,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.036, 0.094, 20), mugMat);
    body.position.y = 0.052;
    body.castShadow = true;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.003, 8, 20), mugMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.098;

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0058, 10, 16, Math.PI), mugMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.039, 0.054, 0);

    // Rich coffee with creamy latte-art microfoam swirl
    const coffee = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.005, 18),
      new THREE.MeshStandardMaterial({ color: 0x5c3720, roughness: 0.25 })
    );
    coffee.position.y = 0.091;
    const foam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.003, 14),
      new THREE.MeshStandardMaterial({ color: 0xf5e6cf, roughness: 0.45 })
    );
    foam.position.set(0.003, 0.093, 0);

    g.add(body, rim, handle, coffee, foam);
  } else {
    // Realistic glass tumbler with heavy solid bottom, blue water, 3 floating ice cubes & sleek straw!
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8f6ff,
      transparent: true,
      opacity: 0.36,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.46,
      roughness: 0.08,
    });
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.72,
      roughness: 0.14,
    });

    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.031, 0.118, 20), glassMat);
    outer.position.y = 0.064;
    outer.castShadow = true;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0385, 0.0022, 8, 20), glassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.123;

    const thickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.015, 18), glassMat);
    thickBase.position.y = 0.0125;

    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.078, 18), waterMat);
    water.position.y = 0.056;

    // 3 bobbing translucent ice cubes near water surface
    [
      { x: -0.011, y: 0.088, z: 0.006, ry: 0.4, rx: 0.18 },
      { x: 0.012, y: 0.086, z: -0.008, ry: 1.1, rx: -0.14 },
      { x: 0.002, y: 0.085, z: 0.012, ry: 0.8, rx: 0.12 },
    ].forEach((ic) => {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.016), iceMat);
      cube.position.set(ic.x, ic.y, ic.z);
      cube.rotation.set(ic.rx, ic.ry, 0.1);
      g.add(cube);
    });

    // Sleek angled reusable stainless straw
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.155, 10),
      new THREE.MeshStandardMaterial({ color: 0xd4dce6, metalness: 0.86, roughness: 0.2 })
    );
    straw.position.set(0.014, 0.092, 0.004);
    straw.rotation.z = -0.22;

    g.add(outer, rim, thickBase, water, straw);
  }
  return g;
}

export function buildMiniDeskPlant({ potColor = 0xe7dfd3, leafMat1, leafMat2 } = {}) {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: potColor, roughness: 0.48 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b281a, roughness: 0.95 });
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
  const lm1 = leafMat1 || new THREE.MeshStandardMaterial({ color: 0x2b6e49, roughness: 0.72, side: THREE.DoubleSide });
  const lm2 = leafMat2 || new THREE.MeshStandardMaterial({ color: 0x459261, roughness: 0.72, side: THREE.DoubleSide });

  // Matching ceramic drip saucer dish underneath pot
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.011, 18), potMat);
  saucer.position.y = 0.0055;
  saucer.receiveShadow = true;

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.082, 18), potMat);
  pot.position.y = 0.05;
  pot.castShadow = true;
  pot.receiveShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.051, 0.006, 8, 18), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.091;

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.01, 14), soilMat);
  soil.position.y = 0.086;

  // Tiny decorative white river pebbles on top of the soil
  [
    [-0.022, 0.016], [0.024, -0.012], [-0.006, -0.028], [0.018, 0.022],
  ].forEach(([px, pz]) => {
    const peb = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 5), pebbleMat);
    peb.scale.set(1.2, 0.65, 1.0);
    peb.position.set(px, 0.092, pz);
    g.add(peb);
  });

  g.add(saucer, pot, rim, soil);

  const leafGeo = new THREE.ConeGeometry(0.019, 0.076, 6);
  leafGeo.scale(1.18, 1, 0.34);
  leafGeo.translate(0, 0.038, 0);

  for (let i = 0; i < 8; i += 1) {
    const ang = (i * Math.PI * 2) / 8;
    const lf = new THREE.Mesh(leafGeo, i % 2 === 0 ? lm1 : lm2);
    lf.position.set(Math.sin(ang) * 0.016, 0.09, Math.cos(ang) * 0.016);
    lf.rotation.y = ang;
    lf.rotation.x = 0.74;
    lf.castShadow = true;
    g.add(lf);
  }
  for (let i = 0; i < 6; i += 1) {
    const ang = (i * Math.PI * 2) / 6 + 0.35;
    const lf = new THREE.Mesh(leafGeo, i % 2 === 0 ? lm2 : lm1);
    lf.position.set(Math.sin(ang) * 0.008, 0.095, Math.cos(ang) * 0.008);
    lf.rotation.y = ang;
    lf.rotation.x = 0.34;
    lf.scale.setScalar(0.76);
    g.add(lf);
  }

  return g;
}

// ---------------- ARCHITECTURAL BOTANICAL PLANT (CURVED LEAF BLADES!) ----------------

function createCurvedLeafGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.11, 0.14, 0.075, 0.34);
  shape.quadraticCurveTo(0.03, 0.44, 0, 0.48);
  shape.quadraticCurveTo(-0.03, 0.44, -0.075, 0.34);
  shape.quadraticCurveTo(-0.11, 0.14, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 5);
  // Gently arch the leaf outward along its length
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const bend = y * y * 0.55;
    const cup = Math.abs(x) * 0.25;
    pos.setZ(i, bend - cup);
  }
  geo.computeVertexNormals();
  return geo;
}

let cachedLeafGeo = null;

export function buildBotanicalPlant({ potMat, soilMat, stemMat, leafMat1, leafMat2, woodMat }) {
  const g = new THREE.Group();
  if (!cachedLeafGeo) cachedLeafGeo = createCurvedLeafGeometry();

  // Designer ceramic planter raised on 3 minimal walnut stand legs
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.44, 20), potMat);
  pot.position.y = 0.28;
  pot.castShadow = true;
  pot.receiveShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.022, 8, 20), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.495;

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.04, 14), soilMat);
  soil.position.y = 0.46;

  g.add(pot, rim, soil);

  if (woodMat) {
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.26, 8), woodMat);
      leg.position.set(Math.sin(a) * 0.21, 0.13, Math.cos(a) * 0.21);
      leg.rotation.z = -Math.sin(a) * 0.15;
      leg.rotation.x = Math.cos(a) * 0.15;
      g.add(leg);
    }
  }

  // Graceful multi-tier botanical foliage (curved broad tropical leaves)
  const leafRings = [
    { count: 6, y: 0.48, tilt: 0.92, scale: 0.95, stemH: 0.28 },
    { count: 7, y: 0.52, tilt: 0.58, scale: 1.08, stemH: 0.42 },
    { count: 5, y: 0.56, tilt: 0.28, scale: 0.88, stemH: 0.54 },
  ];

  leafRings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i += 1) {
      const ang = (i * Math.PI * 2) / ring.count + rIdx * 0.55;
      const stalk = new THREE.Group();
      stalk.position.set(Math.sin(ang) * 0.05, ring.y, Math.cos(ang) * 0.05);
      stalk.rotation.y = ang;

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.013, ring.stemH, 6), stemMat);
      stem.position.set(0, ring.stemH / 2, 0.04);
      stem.rotation.x = ring.tilt * 0.45;
      stalk.add(stem);

      const leaf = new THREE.Mesh(cachedLeafGeo, (i + rIdx) % 2 === 0 ? leafMat1 : leafMat2);
      leaf.position.set(0, ring.stemH * 0.88, 0.08 + ring.tilt * 0.08);
      leaf.rotation.x = ring.tilt;
      leaf.scale.setScalar(ring.scale);
      leaf.castShadow = true;
      stalk.add(leaf);

      g.add(stalk);
    }
  });

  return g;
}

// ---------------- LIVED-IN LIBRARY DESK PROPS ----------------

export function buildStudyPropCluster(variant, { chromeMat, screenMat, darkWoodMat }) {
  const g = new THREE.Group();

  // Sleek open ultrabook laptop
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.22), chromeMat);
  base.position.set(0, 0.006, 0);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.012, -0.105);
  lidPivot.rotation.x = -0.32;

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.008), chromeMat);
  lid.position.set(0, 0.105, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.295, 0.185), screenMat);
  scr.position.set(0, 0.105, 0.005);
  lidPivot.add(lid, scr);
  g.add(base, lidPivot);

  // Subtle spiral notebook or ceramic coffee mug beside laptop
  if (variant % 2 === 0) {
    const notebook = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.014, 0.22),
      new THREE.MeshStandardMaterial({ color: variant % 4 === 0 ? 0xf8fafc : 0x1e3a8a, roughness: 0.78 })
    );
    notebook.position.set(0.27, 0.007, 0.02);
    notebook.rotation.y = -0.18;
    g.add(notebook);
  }

  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.032, 0.085, 12),
    new THREE.MeshStandardMaterial({ color: variant % 3 === 0 ? 0xf5f5f4 : 0x991b1b, roughness: 0.35 })
  );
  mug.position.set(-0.24, 0.043, -0.03);
  const coffee = new THREE.Mesh(
    new THREE.CylinderGeometry(0.031, 0.031, 0.005, 12),
    darkWoodMat
  );
  coffee.position.set(-0.24, 0.08, -0.03);
  g.add(mug, coffee);

  return g;
}

// ---------------- VOLUMETRIC GOD-RAY & DUST MOTE TEXTURES ----------------

export function createVolumetricGodRayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);

  // Soft vertical beam falloff from window top to floor
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0.0, 'rgba(255, 240, 198, 0.0)');
  vGrad.addColorStop(0.14, 'rgba(255, 236, 186, 0.28)');
  vGrad.addColorStop(0.55, 'rgba(255, 228, 168, 0.12)');
  vGrad.addColorStop(1.0, 'rgba(255, 224, 155, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 256, 512);

  // Soft horizontal feathering on both edges so beams never look like sharp quads
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
  hGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  hGrad.addColorStop(0.22, 'rgba(0,0,0,1)');
  hGrad.addColorStop(0.78, 'rgba(0,0,0,1)');
  hGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 512);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDustMoteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 248, 224, 0.95)');
  g.addColorStop(0.4, 'rgba(255, 235, 185, 0.45)');
  g.addColorStop(1, 'rgba(255, 235, 185, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------- ARCHITECTURAL HINGED DOUBLE GLASS ENTRANCE DOORS ----------------

/**
 * Builds true hinge-pivoted architectural double glass doors (ZERO floating/broken edges!)
 * Doorway opening spans X: [centerX - openingW/2 .. centerX + openingW/2] at Z = wallZ.
 */
export function buildArchitecturalEntranceDoors({
  centerX = 16.2,
  wallZ = 14.0,
  openingW = 3.92,
  doorH = 3.16,
  openAngle = 0.46,
  glassMat,
  frameMat,
  chromeMat,
}) {
  const root = new THREE.Group();
  root.position.set(centerX, 0, wallZ);

  // Flush brushed aluminum floor threshold strip across doorway
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(openingW + 0.08, 0.014, 0.44), chromeMat);
  threshold.position.set(0, 0.007, 0);
  threshold.receiveShadow = true;
  root.add(threshold);

  // Frosted eye-level safety glass band material
  const frostMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.34,
    roughness: 0.65,
    metalness: 0.02,
  });

  const leafW = openingW / 2 - 0.04;
  const frameT = 0.065;
  const doorD = 0.052;

  const createDoorLeaf = (side) => {
    // side = -1 (left leaf hinged at -openingW/2), side = +1 (right leaf hinged at +openingW/2)
    const pivot = new THREE.Group();
    pivot.position.set(side * (openingW / 2 - 0.02), 0, 0);

    // Direction from hinge toward center of doorway
    const dir = -side;
    const cx = dir * (leafW / 2);

    // Full 4-sided anodized aluminum perimeter frame (no bare floating glass!)
    const hingeStile = new THREE.Mesh(new THREE.BoxGeometry(frameT, doorH, doorD), frameMat);
    hingeStile.position.set(dir * (frameT / 2), doorH / 2, 0);

    const lockStile = new THREE.Mesh(new THREE.BoxGeometry(frameT, doorH, doorD), frameMat);
    lockStile.position.set(dir * (leafW - frameT / 2), doorH / 2, 0);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.095, doorD), frameMat);
    topRail.position.set(cx, doorH - 0.0475, 0);

    const botRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.16, doorD), frameMat);
    botRail.position.set(cx, 0.08, 0);

    // Tempered glass pane snugly inset inside the 4-sided frame
    const glassW = leafW - frameT * 2 + 0.01;
    const glassH = doorH - 0.25;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(glassW, glassH, 0.022), glassMat);
    pane.position.set(cx, 0.16 + glassH / 2, 0);

    // Sleek frosted safety band at eye level
    const frostBand = new THREE.Mesh(new THREE.BoxGeometry(glassW - 0.02, 0.18, 0.026), frostMat);
    frostBand.position.set(cx, 1.48, 0);

    // Stainless top & bottom hinge barrels right at pivot x = 0
    const hingeBot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 12), chromeMat);
    hingeBot.position.set(0, 0.18, 0);
    const hingeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 12), chromeMat);
    hingeTop.position.set(0, doorH - 0.18, 0);

    // Architectural D-shaped brushed stainless push/pull handles on BOTH sides of the lock stile
    const handleX = dir * (leafW - 0.18);
    [-1, 1].forEach((zSide) => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 12), chromeMat);
      bar.position.set(handleX, 1.18, zSide * 0.075);
      const standTop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.068, 10), chromeMat);
      standTop.rotation.x = Math.PI / 2;
      standTop.position.set(handleX, 1.48, zSide * 0.042);
      const standBot = standTop.clone();
      standBot.position.y = 0.88;
      pivot.add(bar, standTop, standBot);
    });

    pivot.add(hingeStile, lockStile, topRail, botRail, pane, frostBand, hingeBot, hingeTop);

    // Swing smoothly outward (+Z) around the true hinge jamb!
    pivot.rotation.y = side === -1 ? -openAngle : openAngle;
    pivot.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false;
    });
    return pivot;
  };

  root.add(createDoorLeaf(-1), createDoorLeaf(1));
  return root;
}

// ---------------- REAL ALPHA-TESTED LEAFY BRANCH TREES (GOODBYE SMOOTH BALLOONS!) ----------------

let sharedLeafCardGeo = null;

function createCrossedLeafClusterGeometry(count, spreadX, spreadY, spreadZ, cardSize, seed) {
  const planes = [];
  for (let i = 0; i < count; i += 1) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * (i + seed * 3.7);
    const radScale = 0.55 + ((i * 29 + seed * 13) % 10) * 0.055;

    const px = Math.sin(phi) * Math.cos(theta) * spreadX * radScale;
    const py = Math.cos(phi) * spreadY * radScale;
    const pz = Math.sin(phi) * Math.sin(theta) * spreadZ * radScale;

    const s = cardSize * (0.82 + ((i * 17) % 7) * 0.06);
    // Crossed pair of angled leaf cards at each branch tip so it looks volumetric from EVERY angle!
    const p1 = new THREE.PlaneGeometry(s, s);
    p1.rotateY(theta + 0.3);
    p1.rotateX(((i % 5) - 2) * 0.24);
    p1.translate(px, py, pz);
    planes.push(p1);

    const p2 = new THREE.PlaneGeometry(s * 0.94, s * 0.94);
    p2.rotateY(theta + Math.PI / 2 + 0.25);
    p2.rotateZ(((i % 3) - 1) * 0.26);
    p2.translate(px, py, pz);
    planes.push(p2);
  }
  const merged = safeMergeGeometries(planes);
  planes.forEach((p) => p.dispose());
  return merged;
}

export function buildOrganicTree({ trunkMat, leafCardMat, seed = 0 }) {
  const tg = new THREE.Group();
  const h = 2.9 + (seed % 3) * 0.5;

  // Tapered bark-textured trunk with root flare + 4 gnarled upper boughs
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.3, h, 10), trunkMat);
  trunk.position.y = h / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tg.add(trunk);

  [
    { x: 0.42, y: h * 0.88, z: 0.18, rx: 0.14, rz: -0.52, len: 1.45 },
    { x: -0.4, y: h * 0.9, z: -0.2, rx: -0.15, rz: 0.48, len: 1.38 },
    { x: 0.14, y: h * 0.92, z: -0.42, rx: -0.48, rz: -0.1, len: 1.3 },
    { x: -0.18, y: h * 0.86, z: 0.4, rx: 0.46, rz: 0.12, len: 1.25 },
  ].forEach((b) => {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.095, b.len, 7), trunkMat);
    br.position.set(b.x, b.y, b.z);
    br.rotation.set(b.rx, 0, b.rz);
    br.castShadow = true;
    tg.add(br);
  });

  // 1 single merged alpha-tested leafy canopy mesh (22 crossed branch clusters = 44 crisp leafy faces in 1 draw call!)
  const canopyGeo = createCrossedLeafClusterGeometry(22, 2.05, 1.42, 1.95, 1.65, seed + 1);
  const canopy = new THREE.Mesh(canopyGeo, leafCardMat);
  canopy.position.set(0, h + 1.25, 0);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  canopy.frustumCulled = false;
  tg.add(canopy);

  return tg;
}

// ---------------- DETAILED PTIT CAMPUS EXTERIOR ARCHITECTURE & STREET PROPS ----------------

/**
 * Multi-story university building with REAL 3D micro-architecture:
 * balcony safety railings, external AC condensers with fan grilles, ground entrance glass canopy,
 * weathered window facade, rooftop water tank & PTIT telecom antenna mast!
 */
export function buildCampusBuilding({
  w,
  h,
  d,
  facadeMat,
  trimMat,
  roofMat,
  metalMat,
  bannerText = null,
  bannerY = null,
  hasEntranceCanopy = false,
}) {
  const g = new THREE.Group();
  const railMat = metalMat || new THREE.MeshStandardMaterial({ color: 0x262d38, metalness: 0.65, roughness: 0.38 });
  const acBoxMat = new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.55 });
  const acFanMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.7 });

  // Main weathered multi-window facade core
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Ground-floor architectural colonnade plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 1.9, d + 0.42), trimMat);
  plinth.position.y = 0.95;
  g.add(plinth);

  // Projecting horizontal concrete balcony ledges + 3D balcony safety railings + external AC units!
  const floorStep = 3.2;
  const faceZ = -d / 2 - 0.24;
  for (let ly = 3.2; ly < h - 0.5; ly += floorStep) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.58, 0.24, d + 0.58), trimMat);
    ledge.position.y = ly;
    g.add(ledge);

    // 3D Balcony handrail bar along front (-Z) & inward sides
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.05, 0.05), railMat);
    topRail.position.set(0, ly + 0.95, faceZ);
    g.add(topRail);

    // Slender vertical railing posts spaced cleanly along the facade
    const postStep = Math.max(2.4, w / 16);
    for (let px = -w / 2 + 1.0; px <= w / 2 - 1.0; px += postStep) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 0.04), railMat);
      post.position.set(px, ly + 0.52, faceZ);
      g.add(post);
    }

    // External wall-mounted Split-AC condenser units tucked naturally along facade
    const acStep = Math.max(7.5, w / 4);
    for (let ax = -w / 2 + 3.2; ax <= w / 2 - 3.2; ax += acStep) {
      const acBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.32), acBoxMat);
      acBox.position.set(ax, ly + 0.44, -d / 2 - 0.16);
      const acFan = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 12), acFanMat);
      acFan.rotation.x = Math.PI / 2;
      acFan.position.set(ax - 0.1, ly + 0.44, -d / 2 - 0.325);
      g.add(acBox, acFan);
    }
  }

  // Flagship ground-floor architectural glass entrance canopy & granite steps (for Tòa A2!)
  if (hasEntranceCanopy) {
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.22, 3.2), railMat);
    canopy.position.set(0, 3.35, -d / 2 - 1.5);
    canopy.castShadow = true;
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.22, 3.4), trimMat);
    step1.position.set(0, 0.11, -d / 2 - 1.5);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.22, 2.4), trimMat);
    step2.position.set(0, 0.33, -d / 2 - 1.0);
    [-4.6, 4.6].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.25, 12), trimMat);
      col.position.set(cx, 1.65, -d / 2 - 2.75);
      g.add(col);
    });
    g.add(canopy, step1, step2);
  }

  // Roof parapet, stairwell penthouse, stainless water tank & classic PTIT telecom antenna mast!
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.64, 0.62, d + 0.64), roofMat);
  parapet.position.y = h + 0.24;
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, 2.4, d * 0.48), trimMat);
  penthouse.position.set(w * 0.18, h + 1.2, 0);

  const tankMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.26 });
  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.9, 14), tankMat);
  waterTank.rotation.z = Math.PI / 2;
  waterTank.position.set(-w * 0.24, h + 1.35, 0.4);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 5.2, 8), tankMat);
  mast.position.set(w * 0.26, h + 3.6, -0.4);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), tankMat);
  dish.position.set(w * 0.26 - 0.35, h + 4.4, -0.8);
  dish.rotation.x = Math.PI * 0.65;
  g.add(parapet, penthouse, waterTank, mast, dish);

  // Optional PTIT academic building signboard facing the library (-Z)
  if (bannerText) {
    const signTex = createSignboardTexture(bannerText, 'HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG', {
      bg: '#991b1b',
      accent: '#fbbf24',
    });
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0x991b1b,
      emissiveIntensity: 0.34,
      roughness: 0.35,
    });
    const signW = Math.min(13.5, w * 0.62);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(signW, 1.85, 0.22), signMat);
    const sy = bannerY != null ? bannerY : h + 1.32;
    signBoard.position.set(0, sy, -d / 2 - 0.34);
    signBoard.rotation.y = Math.PI;
    g.add(signBoard);
  }

  return g;
}

/**
 * Iconic street utility poles with yellow-black safety base wrap, steel crossarms,
 * ceramic insulators, cylindrical transformer & sagging 3D catenary overhead power cables!
 * (Directly captures the hyper-real Asian campus street silhouette from the reference image!)
 */
export function buildUtilityPolesAndWires({ poles = [], concreteMat, steelMat }) {
  const g = new THREE.Group();
  const poleMat = concreteMat || new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });
  const armMat = steelMat || new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 });
  const hazardYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });
  const hazardBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 });
  const insulatorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25 });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

  const wireAnchors = [];

  poles.forEach((p, idx) => {
    const pg = new THREE.Group();
    const poleH = 8.4;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, poleH, 12), poleMat);
    shaft.position.y = poleH / 2;
    shaft.castShadow = true;
    pg.add(shaft);

    // Classic yellow-black safety hazard wrap near ground level (exactly like reference image!)
    for (let s = 0; s < 4; s += 1) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.175 - s * 0.004, 0.182 - s * 0.004, 0.24, 12),
        s % 2 === 0 ? hazardYellowMat : hazardBlackMat
      );
      band.position.y = 0.22 + s * 0.24;
      pg.add(band);
    }

    // Twin horizontal steel crossarms + diagonal struts + ceramic pin insulators
    const anchorPts = [];
    [7.4, 8.05].forEach((ay) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.05), armMat);
      arm.position.y = ay;
      pg.add(arm);

      [-0.86, 0.86].forEach((oz) => {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 0.12, 8), insulatorMat);
        ins.position.set(0, ay + 0.09, oz);
        pg.add(ins);
        anchorPts.push(new THREE.Vector3(p.x, ay + 0.14, p.z + oz));
      });
    });

    // Cylindrical steel pole-mounted transformer drum on middle pole
    if (idx === 1) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.85, 14), armMat);
      drum.position.set(0.32, 6.2, 0);
      pg.add(drum);
    }

    pg.position.set(p.x, 0, p.z);
    g.add(pg);
    wireAnchors.push(anchorPts);
  });

  // Gracefully sagging 3D catenary power cables connecting each consecutive utility pole
  for (let i = 0; i < wireAnchors.length - 1; i += 1) {
    const fromSet = wireAnchors[i];
    const toSet = wireAnchors[i + 1];
    for (let wIdx = 0; wIdx < fromSet.length; wIdx += 1) {
      const pA = fromSet[wIdx];
      const pB = toSet[wIdx];
      const mid = pA.clone().lerp(pB, 0.5);
      mid.y -= 0.55 + (wIdx % 2) * 0.15; // Realistic gravity catenary sag!
      const curve = new THREE.CatmullRomCurve3([pA, mid, pB]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.014, 5, false), wireMat);
      tube.frustumCulled = false;
      g.add(tube);
    }
  }

  return g;
}

/**
 * Crisp realistic Vietnamese campus traffic & directional street signboards
 */
export function buildStreetSign({ kind = 'speed', poleMat }) {
  const g = new THREE.Group();
  const metalMat = poleMat || new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.34 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 2.85, 10), metalMat);
  pole.position.y = 1.425;
  pole.castShadow = true;
  g.add(pole);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (kind === 'no_stopping' || kind === 'speed') {
    // Biển báo P.130: Cấm dừng xe và đỗ xe (nền xanh dương đậm, viền tròn đỏ, gạch chéo chữ X đỏ - đúng Ảnh 1!)
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = '#0047ab';
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();

    // Bold diagonal red X cross clipped cleanly inside circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 128, 110, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = '#ee1c25';
    ctx.lineWidth = 28;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(30, 30);
    ctx.lineTo(226, 226);
    ctx.moveTo(226, 30);
    ctx.lineTo(30, 226);
    ctx.stroke();
    ctx.restore();

    // Bold bright red circular outer ring
    ctx.strokeStyle = '#ee1c25';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(128, 128, 111, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.08 });
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.026, 32),
      [metalMat, faceMat, faceMat]
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 2.55, 0.03);
    g.add(disc);
  } else {
    ctx.fillStyle = kind === 'parking' ? '#1d4ed8' : '#0f766e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 232, 232);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (kind === 'parking') {
      ctx.font = '900 130px Inter, system-ui, sans-serif';
      ctx.fillText('P', 128, 106);
      ctx.font = '700 28px Inter, system-ui, sans-serif';
      ctx.fillText('KHU ĐỂ XE SV', 128, 200);
    } else {
      ctx.font = '800 34px Inter, system-ui, sans-serif';
      ctx.fillText('THƯ VIỆN', 128, 92);
      ctx.fillText('SEAT PTIT', 128, 140);
      ctx.font = '700 36px Inter, system-ui, sans-serif';
      ctx.fillText('←  A2  →', 128, 198);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.68, 0.028),
      [
        metalMat, metalMat, metalMat, metalMat,
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32 }),
        metalMat,
      ]
    );
    plate.position.set(0, 2.52, 0.03);
    g.add(plate);
  }

  return g;
}

/**
 * Illuminated Japanese/Vietnamese campus beverage vending machine + twin stainless recycling bin!
 */
export function buildCampusVendingAndBin({ steelMat, chromeMat, isDark = false }) {
  const g = new THREE.Group();

  // Vending machine body (classic red/white campus design)
  const vmRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.15 });
  const vmWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
  const vmBody = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.92, 0.72), vmRed);
  vmBody.position.y = 0.96;
  vmBody.castShadow = true;

  // Glowing display showcase canvas with rows of colorful drink cans!
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  const canColors = ['#dc2626', '#2563eb', '#16a34a', '#eab308', '#f97316', '#06b6d4', '#7c3aed'];
  for (let r = 0; r < 3; r += 1) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(10, 68 + r * 78, 236, 8);
    for (let c = 0; c < 7; c += 1) {
      ctx.fillStyle = canColors[(r * 3 + c) % canColors.length];
      ctx.fillRect(16 + c * 32, 24 + r * 78, 22, 42);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(20 + c * 32, 32 + r * 78, 14, 8);
    }
  }
  const dispTex = new THREE.CanvasTexture(canvas);
  dispTex.colorSpace = THREE.SRGBColorSpace;
  const dispMat = new THREE.MeshStandardMaterial({
    map: dispTex,
    emissive: 0xffffff,
    emissiveMap: dispTex,
    emissiveIntensity: isDark ? 0.9 : 0.25,
    roughness: 0.18,
  });
  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.88), dispMat);
  display.position.set(0, 1.32, 0.365);

  const pickupFlap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.04), steelMat);
  pickupFlap.position.set(0, 0.36, 0.35);

  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(1.13, 0.28, 0.73), vmWhite);
  sideStripe.position.y = 0.72;

  g.add(vmBody, display, pickupFlap, sideStripe);

  // Twin stainless recycling bin beside vending machine
  const binBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.42), chromeMat);
  binBody.position.set(1.02, 0.41, -0.08);
  binBody.castShadow = true;
  const binLid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.46), steelMat);
  binLid.position.set(1.02, 0.85, -0.08);
  g.add(binBody, binLid);

  return { group: g, dispMat };
}

export function buildCampusBench({ woodMat, steelMat }) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.045, 0.13), woodMat);
    slat.position.set(0, 0.46, -0.15 + i * 0.15);
    slat.castShadow = true;
    g.add(slat);
  }
  for (let i = 0; i < 2; i += 1) {
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.04), woodMat);
    backSlat.position.set(0, 0.68 + i * 0.16, -0.26);
    backSlat.rotation.x = -0.14;
    backSlat.castShadow = true;
    g.add(backSlat);
  }
  [-0.72, 0.72].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.48), steelMat);
    leg.position.set(lx, 0.225, 0);
    const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.46, 0.055), steelMat);
    backPost.position.set(lx, 0.68, -0.25);
    backPost.rotation.x = -0.14;
    g.add(leg, backPost);
  });
  return g;
}

export function buildStreetLamp({ poleMat, glowMat }) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.35, 10), poleMat);
  base.position.y = 0.175;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 4.4, 10), poleMat);
  pole.position.y = 2.35;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.05, 8), poleMat);
  arm.rotation.z = Math.PI / 2 - 0.18;
  arm.position.set(0.46, 4.55, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.22), poleMat);
  head.position.set(0.95, 4.66, 0);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.16), glowMat);
  bulb.position.set(0.95, 4.6, 0);
  g.add(base, pole, arm, head, bulb);
  return g;
}

/**
 * Weathered stone planter box filled with crisp alpha-tested organic leafy boxwood foliage!
 * (Eliminates cartoon green marshmallow spheres!)
 */
export function buildHedgePlanter({ stoneMat, hedgeCardMat, length = 5.4 }) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(length, 0.42, 0.86), stoneMat);
  box.position.y = 0.21;
  box.castShadow = true;
  box.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(length + 0.08, 0.07, 0.94), stoneMat);
  rim.position.y = 0.43;
  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(length - 0.14, 0.04, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x352518, roughness: 0.96 })
  );
  soil.position.y = 0.44;
  g.add(box, rim, soil);

  // Overlapping crossed leafy foliage cards merged into 1 single draw call per planter!
  const planes = [];
  const count = Math.max(10, Math.round(length * 2.4));
  for (let i = 0; i < count; i += 1) {
    const bx = -length / 2 + 0.32 + (i / (count - 1)) * (length - 0.64);
    const bz = ((i % 3) - 1) * 0.16;
    const by = 0.68 + ((i * 7) % 3) * 0.05;
    const s = 0.72 + (i % 3) * 0.08;

    const p1 = new THREE.PlaneGeometry(s, s * 0.82);
    p1.rotateY(i * 1.15);
    p1.rotateX(((i % 3) - 1) * 0.18);
    p1.translate(bx, by, bz);
    planes.push(p1);

    const p2 = new THREE.PlaneGeometry(s * 0.92, s * 0.78);
    p2.rotateY(i * 1.15 + Math.PI / 2);
    p2.rotateZ(((i % 3) - 1) * 0.18);
    p2.translate(bx, by, bz);
    planes.push(p2);
  }
  const mergedFoliage = safeMergeGeometries(planes);
  planes.forEach((p) => p.dispose());
  const foliageMesh = new THREE.Mesh(mergedFoliage, hedgeCardMat);
  foliageMesh.castShadow = true;
  foliageMesh.receiveShadow = true;
  foliageMesh.frustumCulled = false;
  g.add(foliageMesh);
  return g;
}

export function buildParkedBike({ frameColor = 0xdc2626, steelMat }) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, metalness: 0.45, roughness: 0.32 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const wheelGeo = new THREE.TorusGeometry(0.3, 0.032, 8, 18);

  const w1 = new THREE.Mesh(wheelGeo, tireMat);
  w1.position.set(-0.52, 0.32, 0);
  const w2 = new THREE.Mesh(wheelGeo, tireMat);
  w2.position.set(0.52, 0.32, 0);

  const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 8), frameMat);
  topTube.rotation.z = Math.PI / 2 - 0.1;
  topTube.position.set(0.02, 0.68, 0);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), frameMat);
  fork.rotation.z = 0.24;
  fork.position.set(0.42, 0.6, 0);

  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), frameMat);
  seatPost.rotation.z = -0.22;
  seatPost.position.set(-0.24, 0.6, 0);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.11), tireMat);
  saddle.position.set(-0.29, 0.88, 0);

  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 8), steelMat);
  handleBar.rotation.x = Math.PI / 2;
  handleBar.position.set(0.35, 0.9, 0);

  g.add(w1, w2, topTube, fork, seatPost, saddle, handleBar);
  return g;
}

/**
 * Sculpted aerodynamic 4-door modern sedan (Bezier side profile ExtrudeGeometry,
 * sloped front/rear windshields, wheel arches, 5-spoke alloy wheels + brake rotors,
 * LED headlights/taillights, shark-fin antenna, side mirrors, exhaust tips & license plates!)
 */
export function buildParkedCar({
  bodyColor = 0xe2e8f0,
  glassMat,
  headLightMat,
  tailLightMat,
  plateText = '29A-686.88',
}) {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.18,
    metalness: 0.48,
    clearcoat: 0.92,
    clearcoatRoughness: 0.09,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.55, metalness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe2eb, metalness: 0.9, roughness: 0.16 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.88 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.82, roughness: 0.32 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.35 });
  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
  });

  // 1. Sculpted lower sedan body profile extruded laterally (front = +X, rear = -X)
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-2.22, 0.32);
  lowerShape.lineTo(-1.78, 0.28);
  // Rear wheel arch cutout
  lowerShape.absarc(-1.34, 0.34, 0.44, Math.PI, 0, true);
  lowerShape.lineTo(0.92, 0.24);
  // Front wheel arch cutout
  lowerShape.absarc(1.36, 0.34, 0.44, Math.PI, 0, true);
  lowerShape.lineTo(2.18, 0.26);
  // Sculpted front splitter -> nose -> aerodynamic sloping hood
  lowerShape.quadraticCurveTo(2.29, 0.38, 2.26, 0.64);
  lowerShape.quadraticCurveTo(2.18, 0.78, 1.88, 0.82);
  lowerShape.quadraticCurveTo(1.35, 0.88, 0.96, 0.92);
  // Crisp waist beltline back to rear decklid
  lowerShape.lineTo(-1.58, 0.95);
  lowerShape.quadraticCurveTo(-2.06, 0.94, -2.2, 0.84);
  lowerShape.quadraticCurveTo(-2.28, 0.58, -2.22, 0.32);

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 1.66,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.036,
    bevelSegments: 4,
    curveSegments: 16,
  });
  lowerGeo.translate(0, 0, -0.83);
  const lowerBody = new THREE.Mesh(lowerGeo, bodyMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  g.add(lowerBody);

  // Dark underbody chassis & recessed wheel-well backing
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.18, 0.26, 1.54), darkTrimMat);
  chassis.position.set(0, 0.36, 0);
  g.add(chassis);

  // 2. Aerodynamic tapered greenhouse / cabin (sloped 34° windshield + curving fastback roof!)
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.62, 0.88);
  cabinShape.lineTo(1.06, 0.86);
  // Sloped A-pillar windshield
  cabinShape.quadraticCurveTo(0.76, 1.18, 0.34, 1.42);
  // Smooth arched roofline
  cabinShape.quadraticCurveTo(-0.22, 1.48, -0.78, 1.41);
  // Fastback C-pillar rear window slope
  cabinShape.quadraticCurveTo(-1.26, 1.24, -1.62, 0.88);

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.26,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 14,
  });
  cabinGeo.translate(0, 0, -0.63);
  const cabinMesh = new THREE.Mesh(cabinGeo, bodyMat);
  cabinMesh.castShadow = true;
  g.add(cabinMesh);

  // 3. Recessed glossy tinted side windows + front/rear sloped windshields + B-pillars
  const sideWinShape = new THREE.Shape();
  sideWinShape.moveTo(-1.28, 0.94);
  sideWinShape.lineTo(0.84, 0.93);
  sideWinShape.quadraticCurveTo(0.56, 1.19, 0.28, 1.35);
  sideWinShape.quadraticCurveTo(-0.22, 1.4, -0.72, 1.34);
  sideWinShape.quadraticCurveTo(-1.04, 1.18, -1.28, 0.94);

  const sideWinGeo = new THREE.ExtrudeGeometry(sideWinShape, {
    depth: 1.52,
    bevelEnabled: false,
    curveSegments: 12,
  });
  sideWinGeo.translate(0, 0, -0.76);
  const sideWindows = new THREE.Mesh(sideWinGeo, tintedGlassMat);
  g.add(sideWindows);

  // Glossy black B-pillars dividing front & rear doors on both sides
  [-0.765, 0.765].forEach((sz) => {
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.018), darkTrimMat);
    bPillar.position.set(-0.14, 1.16, sz);
    bPillar.rotation.z = 0.06;
    // Chrome lower window beltline accent strip
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.02, 0.02), chromeMat);
    beltTrim.position.set(-0.22, 0.93, sz * 1.03);
    // Front & rear sleek door handles
    [0.24, -0.68].forEach((dx) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.03), chromeMat);
      handle.position.set(dx, 0.79, sz * 1.19);
      g.add(handle);
    });
    g.add(bPillar, beltTrim);
  });

  // Angled glossy front windshield & fastback rear glass (width across Z, height along slope!)
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.84), tintedGlassMat);
  frontGlass.position.set(0.77, 1.18, 0);
  frontGlass.rotation.order = 'YXZ';
  frontGlass.rotation.y = Math.PI / 2;
  frontGlass.rotation.x = -0.88;

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.88), tintedGlassMat);
  rearGlass.position.set(-1.21, 1.18, 0);
  rearGlass.rotation.order = 'YXZ';
  rearGlass.rotation.y = -Math.PI / 2;
  rearGlass.rotation.x = -1.0;
  g.add(frontGlass, rearGlass);

  // Aerodynamic sculpted wing mirrors on stalks + roof shark-fin antenna
  [-0.93, 0.93].forEach((mz) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.14), darkTrimMat);
    stalk.position.set(0.66, 0.96, mz * 0.88);
    const mirror = new THREE.Mesh(createRoundedRectExtrude(0.15, 0.2, 0.04, 0.09, 0.02), bodyMat);
    mirror.position.set(0.68, 0.98, mz);
    g.add(stalk, mirror);
  });
  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), bodyMat);
  sharkFin.scale.set(2.2, 1, 0.45);
  sharkFin.position.set(-0.62, 1.48, 0);
  sharkFin.rotation.z = 0.28;
  g.add(sharkFin);

  // 4. Sculpted Front Grille + LED Headlights + Rear LED Taillights + Twin Chrome Exhausts
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.96), darkTrimMat);
  grille.position.set(2.28, 0.56, 0);
  const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.94), chromeMat);
  grilleBar.position.set(2.29, 0.62, 0);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), chromeMat);
  badge.rotation.z = Math.PI / 2;
  badge.position.set(2.31, 0.61, 0);
  const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.28), darkTrimMat);
  lowerIntake.position.set(2.26, 0.34, 0);
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 1.42), darkTrimMat);
  rearDiffuser.position.set(-2.25, 0.34, 0);
  g.add(grille, grilleBar, badge, lowerIntake, rearDiffuser);

  [-0.64, 0.64].forEach((lz) => {
    // Sleek wraparound LED projector headlights
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.36), headLightMat);
    hl.position.set(2.22, 0.67, lz);
    hl.rotation.y = lz > 0 ? -0.22 : 0.22;
    // Sleek wide LED rear taillights
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.44), tailLightMat);
    tl.position.set(-2.22, 0.72, lz * 0.92);
    // Twin chrome exhaust tips
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 10), chromeMat);
    exh.rotation.z = Math.PI / 2;
    exh.position.set(-2.28, 0.3, lz * 0.78);
    g.add(hl, tl, exh);
  });

  // Crisp Vietnamese white license plates front & back
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 128;
  pCanvas.height = 36;
  const pctx = pCanvas.getContext('2d');
  pctx.fillStyle = '#ffffff';
  pctx.fillRect(0, 0, 128, 36);
  pctx.strokeStyle = '#0f172a';
  pctx.lineWidth = 3;
  pctx.strokeRect(2, 2, 124, 32);
  pctx.fillStyle = '#0f172a';
  pctx.font = '800 18px monospace';
  pctx.textAlign = 'center';
  pctx.textBaseline = 'middle';
  pctx.fillText(plateText, 64, 19);
  const plateMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(pCanvas), roughness: 0.35 });
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.12), plateMat);
  frontPlate.rotation.y = Math.PI / 2;
  frontPlate.position.set(2.32, 0.43, 0);
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.12), plateMat);
  rearPlate.rotation.y = -Math.PI / 2;
  rearPlate.position.set(-2.31, 0.56, 0);
  g.add(frontPlate, rearPlate);

  // 5. Realistic 5-Spoke Alloy Wheels with Brake Rotors & Red Calipers!
  const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 22);
  tireGeo.rotateX(Math.PI / 2);
  const rimOuterGeo = new THREE.TorusGeometry(0.22, 0.025, 8, 20);
  const rotorGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 16);
  rotorGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.25, 12);
  hubGeo.rotateX(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.036, 0.42, 0.03);

  [
    [-1.34, -0.84], [-1.34, 0.84], [1.36, -0.84], [1.36, 0.84],
  ].forEach(([wx, wz]) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.08), caliperMat);
    cal.position.set(0.11, 0.05, 0);

    const outSide = wz > 0 ? 0.115 : -0.115;
    const rimRing = new THREE.Mesh(rimOuterGeo, chromeMat);
    rimRing.position.z = outSide;
    wg.add(tire, hub, rotor, cal, rimRing);

    for (let s = 0; s < 5; s += 1) {
      const spoke = new THREE.Mesh(spokeGeo, chromeMat);
      spoke.rotation.z = (s * Math.PI) / 5;
      spoke.position.z = outSide;
      wg.add(spoke);
    }
    wg.position.set(wx, 0.34, wz);
    g.add(wg);
  });

  // Soft dark chassis contact shadow directly under the car on asphalt
  const carAo = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 2.35),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture('rect'),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  carAo.rotation.x = -Math.PI / 2;
  carAo.position.y = 0.02;
  g.add(carAo);

  return g;
}

// ---------------- EXTRA CLOSE-UP STUDENT STUDY PROPS (BACKPACK, NOTEBOOK, PAPERS, RULER, COMPASS) ----------------

export function buildStudentBackpack({ color = 0x1e3a5f, accentColor = 0x0f172a } = {}) {
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.82 });
  const zipMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.82, roughness: 0.25 });

  // Sculpted upright padded main backpack shell
  const main = new THREE.Mesh(createRoundedRectExtrude(0.32, 0.44, 0.09, 0.16, 0.03), mainMat);
  main.rotation.x = Math.PI / 2;
  main.position.set(0, 0.23, 0);
  main.castShadow = true;
  main.receiveShadow = true;

  // Front bulging zippered organizer pocket
  const pocket = new THREE.Mesh(createRoundedRectExtrude(0.26, 0.22, 0.06, 0.075, 0.02), trimMat);
  pocket.rotation.x = Math.PI / 2;
  pocket.position.set(0, 0.14, 0.1);
  pocket.castShadow = true;

  // Gleaming metallic zipper tracks + pull tabs
  const zip1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.012), zipMat);
  zip1.position.set(0, 0.23, 0.138);
  const zip2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.008, 0.012), zipMat);
  zip2.position.set(0, 0.41, 0.068);

  // Curved top grab handle loop
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 16, Math.PI), trimMat);
  handle.position.set(0, 0.44, -0.02);

  // Twin contoured padded shoulder straps wrapping back side
  [-0.085, 0.085].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.025), trimMat);
    strap.position.set(sx, 0.22, -0.092);
    strap.rotation.x = 0.08;
    g.add(strap);
  });

  // Side mesh pocket with small reusable water bottle tucked inside
  const sideBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.18, 12),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.28, metalness: 0.25 })
  );
  sideBottle.position.set(0.185, 0.13, 0);
  const bottleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.028, 10), trimMat);
  bottleCap.position.set(0.185, 0.23, 0);

  g.add(main, pocket, zip1, zip2, handle, sideBottle, bottleCap);
  return g;
}

export function buildSpiralNotebook({ coverColor = 0x0f766e } = {}) {
  const g = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color: coverColor, roughness: 0.58 });
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xfaf7ef, roughness: 0.9 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.88, roughness: 0.2 });

  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.016, 0.214), pageMat);
  pages.position.set(0.004, 0.011, 0);
  const botCov = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.003, 0.22), coverMat);
  botCov.position.y = 0.0015;
  const topCov = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.003, 0.22), coverMat);
  topCov.position.y = 0.0205;

  // White ruled title sticker on notebook cover
  const label = new THREE.Mesh(
    new THREE.BoxGeometry(0.095, 0.0015, 0.052),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
  );
  label.position.set(0.008, 0.0228, -0.035);

  // 11 gleaming silver twin-wire spiral binder rings along left spine!
  const ringGeo = new THREE.TorusGeometry(0.012, 0.0018, 6, 12);
  for (let i = 0; i < 11; i += 1) {
    const ring = new THREE.Mesh(ringGeo, wireMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(-0.084, 0.011, -0.095 + i * 0.019);
    g.add(ring);
  }

  // 2 colorful sticky-note page flags peeking out right edge
  const tab1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.002, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 })
  );
  tab1.position.set(0.088, 0.014, -0.045);
  const tab2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.002, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.7 })
  );
  tab2.position.set(0.088, 0.011, 0.015);

  g.add(pages, botCov, topCov, label, tab1, tab2);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function buildLoosePapers() {
  const g = new THREE.Group();
  if (!cachedPageTex) cachedPageTex = createOpenBookPageTexture();
  const sheetMat = new THREE.MeshStandardMaterial({ map: cachedPageTex, roughness: 0.88 });
  const clipMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.88, roughness: 0.2 });

  // 3 gently fanned A4 study/homework sheets
  [
    { y: 0.0015, rot: -0.09, ox: -0.006, oz: 0.004 },
    { y: 0.0032, rot: 0.04, ox: 0.004, oz: -0.003 },
    { y: 0.0049, rot: 0.14, ox: 0.002, oz: 0.002 },
  ].forEach((s) => {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.0014, 0.265), sheetMat);
    sh.position.set(s.ox, s.y, s.oz);
    sh.rotation.y = s.rot;
    sh.receiveShadow = true;
    g.add(sh);
  });

  // Tiny metallic paperclip clipped near top-left corner
  const clip = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0014, 6, 12), clipMat);
  clip.rotation.x = Math.PI / 2;
  clip.scale.set(0.65, 1.8, 1);
  clip.position.set(-0.068, 0.0065, -0.105);
  g.add(clip);

  return g;
}

let cachedRulerTex = null;

function createRulerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(218, 240, 255, 0.82)';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';

  // Crisp millimeter & centimeter tick marks (0 to 20 cm)
  const pad = 20;
  const usable = 512 - pad * 2;
  for (let mm = 0; mm <= 100; mm += 1) {
    const x = pad + (mm / 100) * usable;
    const isCm = mm % 10 === 0;
    const isHalf = mm % 5 === 0;
    const h = isCm ? 34 : isHalf ? 24 : 14;
    ctx.lineWidth = isCm ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    if (isCm) {
      ctx.fillText(String(mm / 5), x, 56);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildDeskRuler({ variant = 'clear' } = {}) {
  if (!cachedRulerTex) cachedRulerTex = createRulerTexture();
  const isWood = variant === 'wood';
  const mat = isWood
    ? new THREE.MeshStandardMaterial({ map: cachedRulerTex, color: 0xf4cf8e, roughness: 0.6 })
    : new THREE.MeshPhysicalMaterial({
        map: cachedRulerTex,
        transparent: true,
        opacity: 0.78,
        roughness: 0.12,
        clearcoat: 0.8,
      });

  const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.0035, 0.034), mat);
  ruler.position.y = 0.002;
  ruler.castShadow = true;
  return ruler;
}

export function buildDeskCompass({ chromeMat } = {}) {
  const g = new THREE.Group();
  const metalMat = chromeMat || new THREE.MeshStandardMaterial({ color: 0xd4dce6, metalness: 0.9, roughness: 0.18 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 });
  const leadMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });

  // Top knurled finger-spin handle & hinge head
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.024, 10), accentMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.072, 0.006, 0);

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.007, 12), accentMat);
  head.position.set(-0.052, 0.006, 0);

  // Leg 1: Stainless needle leg
  const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.0045, 0.0065), metalMat);
  leg1.position.set(0.005, 0.006, -0.015);
  leg1.rotation.y = 0.22;
  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.022, 8), metalMat);
  needle.rotation.z = -Math.PI / 2;
  needle.rotation.y = 0.22;
  needle.position.set(0.07, 0.006, -0.029);

  // Leg 2: Stainless drafting leg + blue lead-holder clamp + graphite pencil tip
  const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.0045, 0.0065), metalMat);
  leg2.position.set(0.002, 0.006, 0.015);
  leg2.rotation.y = -0.22;
  const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.018, 10), accentMat);
  clamp.rotation.z = Math.PI / 2;
  clamp.rotation.y = -0.22;
  clamp.position.set(0.056, 0.006, 0.028);
  const leadTip = new THREE.Mesh(new THREE.ConeGeometry(0.003, 0.016, 8), leadMat);
  leadTip.rotation.z = -Math.PI / 2;
  leadTip.rotation.y = -0.22;
  leadTip.position.set(0.072, 0.006, 0.032);

  g.add(handle, head, leg1, needle, leg2, clamp, leadTip);
  return g;
}

// ---------------- INTERIOR ARCHITECTURAL REALISM DETAILS ----------------

export function buildWallClock({ frameMat, chromeMat }) {
  const g = new THREE.Group();
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 10, 28), frameMat);
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.27, 28),
    new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.4 })
  );
  face.position.z = 0.005;
  // 12 crisp hour tick marks around dial
  const tickMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI * 2) / 12;
    const isMajor = i % 3 === 0;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(isMajor ? 0.014 : 0.008, isMajor ? 0.036 : 0.022, 0.006), tickMat);
    tick.position.set(Math.sin(a) * 0.22, Math.cos(a) * 0.22, 0.01);
    tick.rotation.z = -a;
    g.add(tick);
  }
  const handMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.13, 0.01), handMat);
  hourHand.position.set(-0.04, 0.04, 0.018);
  hourHand.rotation.z = 0.72;
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.19, 0.01), handMat);
  minHand.position.set(0.05, 0.06, 0.022);
  minHand.rotation.z = -0.6;
  const secHand = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.21, 0.008), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  secHand.position.set(0, -0.05, 0.025);
  secHand.rotation.z = 0.2;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.026, 10), chromeMat);
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 0.018;
  g.add(bezel, face, hourHand, minHand, secHand, pin);
  return g;
}

export function buildExitSign() {
  const g = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#047857';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#a7f3d0';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 42px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT ➔', 128, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x10b981,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.2, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
  );
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.17), faceMat);
  face.position.z = 0.027;
  g.add(housing, face);
  return g;
}

export function buildFireExtinguisher({ chromeMat }) {
  const g = new THREE.Group();
  const redMat = new THREE.MeshPhysicalMaterial({ color: 0xc8102e, roughness: 0.25, clearcoat: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });

  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.46, 16), redMat);
  cyl.position.y = 0.24;
  cyl.castShadow = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), redMat);
  dome.position.y = 0.47;
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.06, 10), chromeMat);
  valve.position.y = 0.56;
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.022), darkMat);
  lever.position.set(0.045, 0.59, 0);
  lever.rotation.z = 0.22;
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 10), darkMat);
  nozzle.position.set(-0.085, 0.34, 0.03);
  nozzle.rotation.z = 0.15;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.076, 0.076, 0.15, 16, 1, true, -0.7, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
  );
  label.position.y = 0.28;
  g.add(cyl, dome, valve, lever, nozzle, label);
  return g;
}

export function buildCeilingDiffuserAndWifi() {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  // Square louvered HVAC ceiling diffuser
  const outer = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.56), frameMat);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.44), ventMat);
  const louver = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.32), frameMat);
  g.add(outer, inner, louver);
  return g;
}

// ---------------- 2D CIRCLE VS AABB COLLISION ENGINE ----------------

export function resolvePlayerCollisions(x, z, radius, colliders, roomBounds, ignoredKeys = null) {
  let nx = Math.max(roomBounds.minX + radius, Math.min(roomBounds.maxX - radius, x));
  let nz = Math.max(roomBounds.minZ + radius, Math.min(roomBounds.maxZ - radius, z));

  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < colliders.length; i += 1) {
      const c = colliders[i];
      if (ignoredKeys && c.ignoreKey && ignoredKeys.has(c.ignoreKey)) continue;

      const closestX = Math.max(c.minX, Math.min(nx, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(nz, c.maxZ));

      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          const penLeft = Math.abs(nx - c.minX);
          const penRight = Math.abs(c.maxX - nx);
          const penTop = Math.abs(nz - c.minZ);
          const penBot = Math.abs(c.maxZ - nz);
          const minPen = Math.min(penLeft, penRight, penTop, penBot);
          if (minPen === penLeft) nx = c.minX - radius;
          else if (minPen === penRight) nx = c.maxX + radius;
          else if (minPen === penTop) nz = c.minZ - radius;
          else nz = c.maxZ + radius;
        }
      }
    }
    nx = Math.max(roomBounds.minX + radius, Math.min(roomBounds.maxX - radius, nx));
    nz = Math.max(roomBounds.minZ + radius, Math.min(roomBounds.maxZ - radius, nz));
  }

  return { x: nx, z: nz };
}
