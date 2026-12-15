// client/src/utils/threeHelpers.js
// Procedural PBR textures, architectural geometry builders, detailed furniture models & AABB collision engine
import * as THREE from 'three';

// ---------------- PROCEDURAL PBR TEXTURES ----------------

export function createWoodTexture(dark = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = dark ? '#5b3b24' : '#b8895c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 280; i += 1) {
    const y = (i / 280) * 512;
    const alpha = 0.045 + ((i * 23) % 10) * 0.011;
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(40, 20, 8, ${alpha})`
        : `rgba(245, 218, 185, ${alpha * 0.65})`;
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 64) {
      ctx.lineTo(x, y + Math.sin(x * 0.018 + i * 0.6) * 2.8);
    }
    ctx.stroke();
  }

  // Subtle wood knots & plank seams
  ctx.strokeStyle = dark ? 'rgba(25,12,4,0.28)' : 'rgba(80,48,22,0.16)';
  ctx.lineWidth = 2;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFabricTextures() {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 128;
  colorCanvas.height = 128;
  const cctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 128;
  bumpCanvas.height = 128;
  const bctx = bumpCanvas.getContext('2d');

  cctx.fillStyle = '#dcdcdc';
  cctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 3) {
    for (let x = 0; x < 128; x += 3) {
      const weave = ((x / 3 + y / 3) % 2 === 0);
      cctx.fillStyle = weave ? '#cfcfcf' : '#e6e6e6';
      cctx.fillRect(x, y, 2, 2);
      bctx.fillStyle = weave ? '#555555' : '#b8b8b8';
      bctx.fillRect(x, y, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  return { map, bumpMap };
}

export function createTiledFloorTexture(isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Warm muted limestone / matte architectural porcelain tiles (not glaring white!)
  const baseTiles = isDark
    ? ['#1b2332', '#1e2738', '#18202e', '#202a3c']
    : ['#dfd5c5', '#dad0bf', '#e2d9ca', '#d7cdbc'];

  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      ctx.fillStyle = baseTiles[(r * 3 + c * 5) % baseTiles.length];
      ctx.fillRect(c * 128, r * 128, 128, 128);
    }
  }

  for (let i = 0; i < 2000; i += 1) {
    const sx = (i * 73) % 512;
    const sy = (i * 197) % 512;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.015)' : 'rgba(95,78,56,0.04)';
    ctx.fillRect(sx, sy, 2, 2);
  }

  ctx.strokeStyle = isDark ? 'rgba(10,15,24,0.8)' : 'rgba(145,130,110,0.48)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(11, 7.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDomeTexture(isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isDark) {
    grad.addColorStop(0.0, '#040814');
    grad.addColorStop(0.32, '#0c1836');
    grad.addColorStop(0.52, '#1c284a');
    grad.addColorStop(0.62, '#141d34');
    grad.addColorStop(1.0, '#090e1c');
  } else {
    // Warm golden-afternoon blue sky (softer & warmer than harsh noon)
    grad.addColorStop(0.0, '#1f64bf');
    grad.addColorStop(0.28, '#4e99e3');
    grad.addColorStop(0.46, '#a7d6f7');
    grad.addColorStop(0.54, '#f7ead6');
    grad.addColorStop(0.64, '#d3dfcc');
    grad.addColorStop(1.0, '#789675');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (isDark) {
    for (let i = 0; i < 340; i += 1) {
      const sx = (i * 317) % 1024;
      const sy = (i * 113) % 235;
      const r = i % 3 === 0 ? 1.5 : 0.85;
      ctx.fillStyle = `rgba(255,250,235,${0.32 + (i % 6) * 0.1})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const moonGrad = ctx.createRadialGradient(512, 145, 6, 512, 145, 66);
    moonGrad.addColorStop(0, 'rgba(255,248,225,0.95)');
    moonGrad.addColorStop(0.25, 'rgba(220,232,255,0.42)');
    moonGrad.addColorStop(1, 'rgba(220,232,255,0)');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(440, 80, 144, 144);
  } else {
    const sunGrad = ctx.createRadialGradient(640, 168, 10, 640, 168, 165);
    sunGrad.addColorStop(0, 'rgba(255,244,205,0.95)');
    sunGrad.addColorStop(0.32, 'rgba(255,226,170,0.44)');
    sunGrad.addColorStop(1, 'rgba(255,226,170,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(470, 5, 340, 340);

    const drawCloud = (cx, cy, scale) => {
      ctx.fillStyle = 'rgba(255,250,244,0.74)';
      [
        [0, 0, 34],
        [28, -8, 28],
        [-28, -4, 24],
        [52, 4, 20],
        [-48, 6, 18],
      ].forEach(([ox, oy, rad]) => {
        ctx.beginPath();
        ctx.arc(cx + ox * scale, cy + oy * scale, rad * scale, 0, Math.PI * 2);
        ctx.fill();
      });
    };
    drawCloud(130, 172, 1.15);
    drawCloud(350, 142, 0.95);
    drawCloud(565, 182, 1.25);
    drawCloud(810, 152, 1.05);
    drawCloud(935, 188, 0.85);
    drawCloud(245, 208, 0.8);
    drawCloud(705, 212, 0.9);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMonitorScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 18);
  ['#ef4444', '#f59e0b', '#22c55e'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(10 + i * 10, 9, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 18, 48, 142);
  const lineColors = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#94a3b8'];
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = lineColors[i % lineColors.length];
    const indent = (i % 3) * 12;
    const w = 60 + ((i * 37) % 110);
    ctx.fillRect(58 + indent, 28 + i * 12, w, 5);
  }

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
  { bg = 'rgba(20,24,33,0.82)', color = '#ffffff', fontSize = 26, width = 440, height = 74 } = {}
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const r = 18;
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

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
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
  sprite.scale.set(width / 110, height / 110, 1);
  sprite.renderOrder = 10;
  return sprite;
}

// ---------------- ROUNDED-RECTANGLE EXTRUDE BUILDER ----------------

/**
 * Tạo khối hình chữ nhật bo tròn 4 góc có vát cạnh (bevel) nằm ngang trên mặt phẳng XZ
 */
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

  // Rotate to lie flat on XZ plane and center vertically
  geo.rotateX(-Math.PI / 2);
  geo.center();

  // Scale UVs nicely so wood texture maps cleanly
  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * 0.7, uv.getY(i) * 0.7);
    }
    uv.needsUpdate = true;
  }

  return geo;
}

// ---------------- DETAILED FURNITURE BUILDERS ----------------

export function createChairSharedGeometries() {
  const cushion = createRoundedRectExtrude(0.46, 0.44, 0.09, 0.075, 0.016);
  const backrest = createRoundedRectExtrude(0.42, 0.42, 0.09, 0.055, 0.012);
  backrest.rotateX(Math.PI / 2); // Stand upright facing +Z

  const backShell = createRoundedRectExtrude(0.43, 0.43, 0.09, 0.022, 0.006);
  backShell.rotateX(Math.PI / 2);

  const headrest = createRoundedRectExtrude(0.28, 0.14, 0.05, 0.045, 0.01);
  headrest.rotateX(Math.PI / 2);

  return {
    cushion,
    backrest,
    backShell,
    headrest,
    armPost: new THREE.CylinderGeometry(0.018, 0.02, 0.19, 8),
    armPad: createRoundedRectExtrude(0.065, 0.28, 0.025, 0.028, 0.006),
    cylinder: new THREE.CylinderGeometry(0.032, 0.04, 0.36, 12),
    hub: new THREE.CylinderGeometry(0.055, 0.065, 0.06, 12),
    spoke: new THREE.BoxGeometry(0.25, 0.026, 0.032),
    wheel: new THREE.CylinderGeometry(0.026, 0.026, 0.024, 10),
    spine: new THREE.BoxGeometry(0.075, 0.34, 0.035),
    ring: new THREE.RingGeometry(0.34, 0.43, 28),
    beacon: new THREE.OctahedronGeometry(0.13, 0),
  };
}

export function buildSculptedChair(geos, { fabricMat, frameMat, chromeMat, shellMat, isExecutive = false }) {
  const root = new THREE.Group();

  // 5-star caster wheelbase with rolling wheels
  const hub = new THREE.Mesh(geos.hub, frameMat);
  hub.position.y = 0.075;
  root.add(hub);

  for (let i = 0; i < 5; i += 1) {
    const ang = (i * Math.PI * 2) / 5;
    const arm = new THREE.Mesh(geos.spoke, frameMat);
    arm.position.set(Math.sin(ang) * 0.125, 0.06, Math.cos(ang) * 0.125);
    arm.rotation.y = ang;
    arm.rotation.x = 0.08;
    const wheel = new THREE.Mesh(geos.wheel, frameMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.sin(ang) * 0.23, 0.026, Math.cos(ang) * 0.23);
    root.add(arm, wheel);
  }

  // Hydraulic chrome lift stem
  const cyl = new THREE.Mesh(geos.cylinder, chromeMat);
  cyl.position.y = 0.25;
  root.add(cyl);

  // Sculpted beveled cushion
  const cushion = new THREE.Mesh(geos.cushion, fabricMat);
  cushion.position.y = 0.45;
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  root.add(cushion);

  // Rear lumbar spine connecting cushion to backrest
  const spine = new THREE.Mesh(geos.spine, frameMat);
  spine.position.set(0, 0.56, -0.22);
  spine.rotation.x = -0.14;
  root.add(spine);

  // Contoured backrest + charcoal ergonomic outer shell
  const backY = isExecutive ? 0.77 : 0.72;
  const backrest = new THREE.Mesh(geos.backrest, fabricMat);
  backrest.position.set(0, backY, -0.2);
  backrest.rotation.x = -0.1;
  if (isExecutive) backrest.scale.set(1.06, 1.25, 1.05);
  backrest.castShadow = true;

  const backShell = new THREE.Mesh(geos.backShell, shellMat);
  backShell.position.set(0, backY, -0.232);
  backShell.rotation.x = -0.1;
  if (isExecutive) backShell.scale.set(1.06, 1.25, 1.05);

  root.add(backrest, backShell);

  // Optional executive headrest for Receptionist & TTTT staff chairs
  if (isExecutive) {
    const hr = new THREE.Mesh(geos.headrest, fabricMat);
    hr.position.set(0, 1.12, -0.225);
    hr.rotation.x = -0.06;
    hr.castShadow = true;
    root.add(hr);
  }

  // Sculpted T-armrests with rounded pads
  [-0.245, 0.245].forEach((ax) => {
    const post = new THREE.Mesh(geos.armPost, frameMat);
    post.position.set(ax, 0.54, -0.02);
    const pad = new THREE.Mesh(geos.armPad, frameMat);
    pad.position.set(ax, 0.64, -0.01);
    root.add(post, pad);
  });

  return root;
}

/**
 * Tạo tủ đồ thép có cánh cửa bản lề ĐÓNG/MỞ ĐƯỢC + nội thất bên trong!
 */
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

  // Hollow locker cabinet (back, outer back skin for freestanding clusters, left, right, top, bottom, mid-shelf)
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

  // Cute realistic student items tucked inside several lockers (visible when opened!)
  if (index % 3 === 0) {
    // Stacked textbooks on mid shelf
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
    // Water tumbler + backpack on bottom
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
    // Helmet / notebook box
    const notebook = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.03, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 })
    );
    notebook.position.set(0.04, 1.49, 0);
    group.add(notebook);
  }

  // Hinged door pivot at front-left edge (-d/2, 0, -w/2 + 0.02) facing -X into the library
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-d / 2 + 0.015, 0, -w / 2 + 0.025);
  doorPivot.userData = lockerUserData;

  const doorW = w - 0.05;
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.026, h - 0.06, doorW), doorMat);
  doorMesh.position.set(0, h / 2, doorW / 2);
  doorMesh.castShadow = true;
  doorMesh.receiveShadow = true;
  doorMesh.userData = lockerUserData;

  // Number plate
  const plateMat = new THREE.MeshStandardMaterial({
    map: createLockerNumberTexture(numStr),
    roughness: 0.4,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), plateMat);
  plate.rotation.y = -Math.PI / 2;
  plate.position.set(-0.015, h - 0.18, doorW / 2);
  plate.userData = lockerUserData;

  // Louver air vent slats
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  for (let v = 0; v < 4; v += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, doorW * 0.56), ventMat);
    slat.position.set(-0.015, h - 0.34 - v * 0.036, doorW / 2);
    slat.userData = lockerUserData;
    doorPivot.add(slat);
  }

  // Chrome pull handle + latch lock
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

/**
 * Kệ sách gỗ kiến trúc thực thụ với khung mở, 5 tầng kệ và hàng sách 3D đa chiều (hỗ trợ chiều dài tùy chỉnh)
 */
export function buildDetailedBookshelf(seedIndex, { darkWoodMat, woodMat, length = 2.85 }) {
  const g = new THREE.Group();
  const w = 0.7;
  const h = 2.15;
  const d = length;

  // Top crown + plinth base + end walls + vertical bay dividers + thin central spine
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), darkWoodMat);
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;

  const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.07, 0.07, d + 0.07), woodMat);
  crown.position.y = h - 0.035;
  crown.castShadow = true;

  const endFront = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), darkWoodMat);
  endFront.position.set(0, h / 2, d / 2 - 0.025);
  endFront.castShadow = true;

  const endBack = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), darkWoodMat);
  endBack.position.set(0, h / 2, -d / 2 + 0.025);
  endBack.castShadow = true;

  const spineWall = new THREE.Mesh(new THREE.BoxGeometry(0.03, h - 0.15, d - 0.08), darkWoodMat);
  spineWall.position.set(0, h / 2, 0);

  g.add(base, crown, endFront, endBack, spineWall);
  [base, crown, endFront, endBack, spineWall].forEach((m) => {
    m.frustumCulled = false;
  });

  // Chia khoang đều theo chiều dài kệ (mỗi khoang ~1.4m)
  const bayCount = Math.max(2, Math.round(d / 1.4));
  const usableD = d - 0.1;
  const baySpan = usableD / bayCount;
  const compartments = [];
  for (let bi = 0; bi < bayCount; bi += 1) {
    const zStart = -usableD / 2 + bi * baySpan + 0.02;
    const zEnd = -usableD / 2 + (bi + 1) * baySpan - 0.02;
    compartments.push([zStart, zEnd]);
    if (bi > 0) {
      const divZ = -usableD / 2 + bi * baySpan;
      const divWall = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.15, 0.04), darkWoodMat);
      divWall.position.set(0, h / 2, divZ);
      divWall.frustumCulled = false;
      g.add(divWall);
    }
  }

  // 4 horizontal shelves + realistic multi-height 3D books on BOTH sides (+X and -X)
  const bookPalette = [
    0x7f1d1d, 0x1e3a8a, 0x14532d, 0x78350f, 0x4c1d95,
    0x164e63, 0x334155, 0x9a3412, 0xb45309, 0xd6d3d1, 0x0f766e,
  ];
  const bookMats = bookPalette.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }));

  const shelfHeights = [0.54, 0.98, 1.42, 1.86];
  shelfHeights.forEach((sy) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w - 0.03, 0.032, d - 0.06), woodMat);
    plank.position.y = sy;
    plank.receiveShadow = true;
    plank.frustumCulled = false;
    g.add(plank);
  });

  const tierFloors = [0.14, 0.56, 1.0, 1.44];
  tierFloors.forEach((fy, tierIdx) => {
    compartments.forEach(([zStart, zEnd], compIdx) => {
      [-1, 1].forEach((side) => {
        let curZ = zStart + 0.04;
        let bi = seedIndex * 31 + tierIdx * 17 + compIdx * 11 + (side > 0 ? 5 : 0);
        while (curZ < zEnd - 0.14) {
          const thick = 0.1 + ((bi * 7) % 5) * 0.028;
          const bh = 0.24 + ((bi * 13) % 6) * 0.022;
          const bDepth = 0.22 + ((bi * 3) % 3) * 0.025;
          if (curZ + thick > zEnd - 0.04) break;
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(bDepth, bh, thick - 0.008),
            bookMats[bi % bookMats.length]
          );
          book.position.set(side * (0.04 + bDepth / 2), fy + bh / 2, curZ + thick / 2);
          g.add(book);
          curZ += thick + ((bi % 7 === 0) ? 0.045 : 0.008);
          bi += 1;
        }
      });
    });
  });

  return g;
}

/**
 * Chậu cây kiến trúc đa nhánh tự nhiên (không phải hình cầu đơn điệu)
 */
export function buildBotanicalPlant({ potMat, soilMat, stemMat, leafMat1, leafMat2 }) {
  const g = new THREE.Group();

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.48, 18), potMat);
  pot.position.y = 0.24;
  pot.castShadow = true;
  pot.receiveShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.022, 8, 18), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.47;

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.04, 14), soilMat);
  soil.position.y = 0.44;

  g.add(pot, rim, soil);

  // 3 graceful diverging branches with clustered organic leaf canopies
  const branches = [
    { rotZ: 0.14, rotX: 0.08, h: 0.68, r: 0.24, yOff: 0.04 },
    { rotZ: -0.18, rotX: 0.12, h: 0.56, r: 0.2, yOff: -0.02 },
    { rotZ: 0.04, rotX: -0.18, h: 0.62, r: 0.22, yOff: 0.0 },
  ];
  branches.forEach((b, idx) => {
    const bg = new THREE.Group();
    bg.position.y = 0.44;
    bg.rotation.z = b.rotZ;
    bg.rotation.x = b.rotX;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.026, b.h, 8), stemMat);
    stem.position.y = b.h / 2;

    const l1 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(b.r, 1),
      idx % 2 === 0 ? leafMat1 : leafMat2
    );
    l1.position.y = b.h + b.yOff;
    l1.scale.set(1.1, 0.78, 1.0);
    l1.castShadow = true;

    const l2 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(b.r * 0.72, 1),
      idx % 2 === 0 ? leafMat2 : leafMat1
    );
    l2.position.set(0.12, b.h + 0.11, -0.06);
    l2.scale.set(1.0, 0.72, 1.1);

    bg.add(stem, l1, l2);
    g.add(bg);
  });

  return g;
}

// ---------------- 2D CIRCLE VS AABB COLLISION ENGINE ----------------

/**
 * Kiểm tra & trượt mượt khi người chơi (hình tròn bán kính r) va chạm với các AABB đồ vật.
 * Mỗi collider: { minX, maxX, minZ, maxZ, ignoreKey? }
 */
export function resolvePlayerCollisions(x, z, radius, colliders, roomBounds, ignoredKeys = null) {
  let nx = Math.max(roomBounds.minX + radius, Math.min(roomBounds.maxX - radius, x));
  let nz = Math.max(roomBounds.minZ + radius, Math.min(roomBounds.maxZ - radius, z));

  // 2 passes resolve corner pushes cleanly without jitter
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
          // Inside AABB: push out along shallowest edge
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
