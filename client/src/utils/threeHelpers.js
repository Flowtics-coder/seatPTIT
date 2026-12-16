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

  // Warm architectural honed limestone / terrazzo tiles
  const baseTiles = isDark
    ? ['#1c2434', '#20293b', '#192130', '#222c3f', '#1e2738']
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
  ctx.fillStyle = isDark ? '#202938' : '#e0d8cb';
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

export function createSkyDomeTexture(isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  if (isDark) {
    grad.addColorStop(0.0, '#030712');
    grad.addColorStop(0.26, '#0a1530');
    grad.addColorStop(0.46, '#172546');
    grad.addColorStop(0.53, '#223052');
    grad.addColorStop(0.62, '#131d33');
    grad.addColorStop(1.0, '#070b15');
  } else {
    // Architectural golden-afternoon atmospheric gradient
    grad.addColorStop(0.0, '#1c5db5');
    grad.addColorStop(0.24, '#478fd9');
    grad.addColorStop(0.43, '#97ccf5');
    grad.addColorStop(0.51, '#f8ebd6');
    grad.addColorStop(0.56, '#f2dcc0');
    grad.addColorStop(0.64, '#c7d6c3');
    grad.addColorStop(1.0, '#6e8c6a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1024);

  if (isDark) {
    // Twinkling multi-brightness stars
    for (let i = 0; i < 650; i += 1) {
      const sx = (i * 547 + (i % 13) * 19) % 2048;
      const sy = (i * 199 + (i % 7) * 11) % 470;
      const r = i % 7 === 0 ? 2.1 : i % 3 === 0 ? 1.4 : 0.85;
      const alpha = 0.25 + ((i * 17) % 70) / 100;
      ctx.fillStyle = i % 5 === 0 ? `rgba(195,220,255,${alpha})` : `rgba(255,248,230,${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Luminous crescent-style moon + atmospheric halo
    const moonGrad = ctx.createRadialGradient(1040, 290, 12, 1040, 290, 160);
    moonGrad.addColorStop(0, 'rgba(255,250,235,0.96)');
    moonGrad.addColorStop(0.18, 'rgba(225,236,255,0.52)');
    moonGrad.addColorStop(0.5, 'rgba(130,170,235,0.14)');
    moonGrad.addColorStop(1, 'rgba(130,170,235,0)');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(880, 130, 320, 320);

    // Subtle night cloud wisps
    for (let c = 0; c < 8; c += 1) {
      const cx = 140 + c * 255;
      const cy = 365 + (c % 3) * 28;
      const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 145);
      cg.addColorStop(0, 'rgba(56, 78, 124, 0.26)');
      cg.addColorStop(1, 'rgba(56, 78, 124, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 170, 36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Warm sunlit halo & solar glow
    const sunGrad = ctx.createRadialGradient(1260, 330, 18, 1260, 330, 340);
    sunGrad.addColorStop(0, 'rgba(255,250,224,0.98)');
    sunGrad.addColorStop(0.22, 'rgba(255,232,178,0.56)');
    sunGrad.addColorStop(0.55, 'rgba(255,214,154,0.16)');
    sunGrad.addColorStop(1, 'rgba(255,214,154,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(920, 0, 680, 680);

    // Soft painterly volumetric clouds (warm sunlit rim + soft blue-grey underside)
    const drawSoftCloud = (cx, cy, scale) => {
      const puffs = [
        [0, 0, 62],
        [52, -14, 52],
        [-54, -8, 46],
        [98, 8, 38],
        [-94, 12, 34],
        [24, 16, 44],
      ];
      // Soft cool underside
      puffs.forEach(([ox, oy, rad]) => {
        const g = ctx.createRadialGradient(
          cx + ox * scale,
          cy + (oy + 12) * scale,
          rad * 0.1 * scale,
          cx + ox * scale,
          cy + (oy + 12) * scale,
          rad * scale
        );
        g.addColorStop(0, 'rgba(186, 206, 228, 0.45)');
        g.addColorStop(1, 'rgba(186, 206, 228, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx + ox * scale, cy + (oy + 12) * scale, rad * scale, 0, Math.PI * 2);
        ctx.fill();
      });
      // Warm sunlit top
      puffs.forEach(([ox, oy, rad]) => {
        const g = ctx.createRadialGradient(
          cx + ox * scale,
          cy + (oy - 4) * scale,
          rad * 0.15 * scale,
          cx + ox * scale,
          cy + oy * scale,
          rad * scale
        );
        g.addColorStop(0, 'rgba(255, 251, 244, 0.88)');
        g.addColorStop(0.65, 'rgba(255, 248, 238, 0.48)');
        g.addColorStop(1, 'rgba(255, 248, 238, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx + ox * scale, cy + oy * scale, rad * scale, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    drawSoftCloud(220, 340, 1.15);
    drawSoftCloud(620, 290, 0.95);
    drawSoftCloud(1020, 355, 1.25);
    drawSoftCloud(1540, 300, 1.05);
    drawSoftCloud(1860, 365, 0.9);
    drawSoftCloud(430, 405, 0.8);
    drawSoftCloud(1360, 415, 0.85);
  }

  // Soft distant horizon skyline/treeline silhouette
  ctx.fillStyle = isDark ? 'rgba(12, 18, 34, 0.65)' : 'rgba(130, 152, 134, 0.32)';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  for (let x = 0; x <= 2048; x += 32) {
    const h = 515 + Math.sin(x * 0.015) * 14 + Math.cos(x * 0.041) * 8;
    ctx.lineTo(x, h);
  }
  ctx.lineTo(2048, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMonitorScreenTexture(variant = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  // Crisp dark-mode developer/student UI
  ctx.fillStyle = variant === 1 ? '#0c1424' : '#0f172a';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 18);
  ['#ef4444', '#f59e0b', '#22c55e'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(10 + i * 10, 9, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  if (variant === 1) {
    // Academic / dashboard split screen
    ctx.fillStyle = '#131d33';
    ctx.fillRect(10, 26, 112, 124);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(130, 26, 116, 56);
    ctx.fillRect(130, 90, 116, 60);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(18, 36, 72, 7);
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < 6; i += 1) {
      ctx.fillRect(18, 52 + i * 14, 88 - (i % 3) * 18, 4);
    }
    // Mini bar chart
    ['#34d399', '#38bdf8', '#f59e0b', '#fb7185', '#a78bfa'].forEach((col, i) => {
      const h = 16 + ((i * 11) % 28);
      ctx.fillStyle = col;
      ctx.fillRect(142 + i * 20, 74 - h, 12, h);
    });
  } else {
    // VS Code syntax-highlighted editor
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 18, 44, 142);
    for (let s = 0; s < 6; s += 1) {
      ctx.fillStyle = s === 1 ? '#38bdf8' : '#334155';
      ctx.fillRect(8, 28 + s * 16, 26, 5);
    }
    const lineColors = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#94a3b8'];
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = lineColors[(i + variant * 2) % lineColors.length];
      const indent = (i % 3) * 12;
      const w = 54 + ((i * 41 + variant * 17) % 116);
      ctx.fillRect(54 + indent, 28 + i * 12, w, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
    const arm = new THREE.BoxGeometry(0.032, 0.028, 0.25);
    arm.rotateX(0.1);
    arm.rotateY(ang);
    arm.translate(Math.sin(ang) * 0.125, 0.062, Math.cos(ang) * 0.125);
    frameParts.push(arm);

    const caster = new THREE.CylinderGeometry(0.026, 0.026, 0.028, 10);
    caster.rotateZ(Math.PI / 2);
    caster.rotateY(ang);
    caster.translate(Math.sin(ang) * 0.235, 0.026, Math.cos(ang) * 0.235);
    frameParts.push(caster);
  }

  const spine = new THREE.BoxGeometry(0.072, 0.35, 0.036);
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

  doorPivot.add(doorMesh, plate, handle, lockCyl);
  group.add(doorPivot);

  return { group, doorPivot, isOpen: false, angle: 0, targetAngle: 0, number: numStr };
}

// ---------------- INSTANCED ARCHITECTURAL BOOKSHELVES (~2,000 DRAW CALLS -> 2!) ----------------

/**
 * Builds the architectural wooden bookshelf cabinet and populates book instance transforms
 * into `bookInstancesOut` so ALL 6 bookshelves share 1 single InstancedMesh for ~2,000+ books!
 */
export function buildDetailedBookshelf(
  seedIndex,
  {
    darkWoodMat,
    woodMat,
    brassMat,
    length = 8.4,
    worldPos = { x: 0, z: 0 },
    rotationY = Math.PI / 2,
    bookInstancesOut = null,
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

  const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.075, d + 0.08), woodMat);
  crown.position.y = h - 0.038;
  crown.castShadow = true;

  const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.11, 0.028, d + 0.11), darkWoodMat);
  crownTrim.position.y = h - 0.005;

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

  // Brass end plaque accent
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

  const shelfHeights = [0.54, 0.98, 1.42, 1.86];
  shelfHeights.forEach((sy) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w - 0.03, 0.032, d - 0.06), woodMat);
    plank.position.y = sy;
    plank.receiveShadow = true;
    plank.frustumCulled = false;
    g.add(plank);
  });

  // Collect world-space transforms for InstancedMesh books (huge GPU performance win!)
  if (bookInstancesOut) {
    const bookPalette = [
      0x881337, 0x1e3a8a, 0x14532d, 0x78350f, 0x4c1d95,
      0x155e75, 0x334155, 0x9a3412, 0xb45309, 0xd6d3d1,
      0x0f766e, 0x7c2d12, 0x1d4ed8, 0x3f6212,
    ];
    const cosR = Math.cos(rotationY);
    const sinR = Math.sin(rotationY);
    const tierFloors = [0.14, 0.56, 1.0, 1.44];

    tierFloors.forEach((fy, tierIdx) => {
      compartments.forEach(([zStart, zEnd], compIdx) => {
        [-1, 1].forEach((side) => {
          let curZ = zStart + 0.035;
          let bi = seedIndex * 37 + tierIdx * 19 + compIdx * 13 + (side > 0 ? 7 : 0);
          while (curZ < zEnd - 0.11) {
            const thick = 0.058 + ((bi * 7) % 5) * 0.018;
            const bh = 0.23 + ((bi * 13) % 7) * 0.022;
            const bDepth = 0.21 + ((bi * 3) % 4) * 0.022;
            if (curZ + thick > zEnd - 0.03) break;

            // Occasional gently leaning book at the end of a gap for organic realism
            const isGapAfter = bi % 9 === 0;
            const lean = isGapAfter && curZ + thick + 0.06 < zEnd ? 0.13 : 0;

            const lx = side * (0.045 + bDepth / 2);
            const ly = fy + bh / 2;
            const lz = curZ + thick / 2;

            // Transform local (lx, ly, lz) -> world
            const wx = worldPos.x + lx * cosR + lz * sinR;
            const wz = worldPos.z - lx * sinR + lz * cosR;

            bookInstancesOut.push({
              x: wx,
              y: ly,
              z: wz,
              sx: bDepth,
              sy: bh,
              sz: Math.max(0.035, thick - 0.006),
              rotY: rotationY,
              leanX: lean,
              colorHex: bookPalette[bi % bookPalette.length],
            });

            curZ += thick + (isGapAfter ? 0.055 : 0.006);
            bi += 1;
          }
        });
      });
    });
  }

  return g;
}

export function createInstancedBooksMesh(bookInstances) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.76,
    metalness: 0.04,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, bookInstances.length);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < bookInstances.length; i += 1) {
    const b = bookInstances[i];
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(b.leanX || 0, b.rotY, 0);
    dummy.scale.set(b.sx, b.sy, b.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    color.setHex(b.colorHex);
    // Subtle organic brightness variance per book
    const jitter = 0.92 + ((i * 29) % 16) * 0.01;
    color.multiplyScalar(jitter);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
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
