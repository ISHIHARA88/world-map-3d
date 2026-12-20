import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const COLORS = {
  mountain: 0x4d7c3f,
  river: 0x0284c7,
  lake: 0x0ea5e9,
  building: 0x475569,
  landmark: 0xb48a28,
  ref: 0xf59e0b,
  sel: 0xe11d48
};

function makeLabel(line1, line2, { highlight = false, isRef = false } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 132;
  const g = c.getContext('2d');

  const bg = highlight
    ? 'rgba(225, 29, 72, 0.96)'
    : isRef
    ? 'rgba(180, 83, 9, 0.93)'
    : 'rgba(15, 23, 42, 0.84)';
  const r = 24;
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(r, 4);
  g.arcTo(508, 4, 508, 128, r);
  g.arcTo(508, 128, 4, 128, r);
  g.arcTo(4, 128, 4, 4, r);
  g.arcTo(4, 4, 508, 4, r);
  g.fill();

  if (highlight || isRef) {
    g.strokeStyle = highlight ? 'rgba(255,255,255,0.65)' : 'rgba(253,230,138,0.65)';
    g.lineWidth = 4;
    g.stroke();
  }

  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 42px "Noto Sans JP", "Inter", sans-serif';
  g.fillText(line1, 256, 46, 476);

  g.fillStyle = highlight ? '#ffe4e6' : '#fde68a';
  g.font = '600 32px "Noto Sans JP", "Inter", sans-serif';
  g.fillText(line2, 256, 96, 476);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    opacity: highlight || isRef ? 1.0 : 0.9
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(3.4, 0.88, 1);
  sp.renderOrder = highlight ? 20 : 10;
  return sp;
}

function makeGuideLabel(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(248, 250, 252, 0.9)';
  g.beginPath();
  g.roundRect(8, 8, 240, 48, 14);
  g.fill();
  g.strokeStyle = 'rgba(148, 163, 184, 0.6)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#334155';
  g.font = '700 28px "Inter", "Noto Sans JP", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.2, 0.55, 1);
  sp.renderOrder = 5;
  return sp;
}

function tagPickable(obj, rid, pickables) {
  obj.traverse((n) => {
    if (n.isMesh) {
      n.userData.rid = rid;
      n.castShadow = true;
      n.receiveShadow = true;
      pickables.push(n);
    }
  });
}

function buildMountainMesh(it, h, isSelected, isRef) {
  const baseRadius = it.id === 'fuji' ? 1.55 : 1.32;
  const segR = 32;
  const segH = 12;
  const geo = new THREE.ConeGeometry(baseRadius, h, segR, segH, false);
  geo.translate(0, h / 2, 0);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  // Deterministic pseudo-noise based on id characters so ridges look rocky
  let seed = 0;
  for (let i = 0; i < it.id.length; i++) seed = (seed * 31 + it.id.charCodeAt(i)) % 997;

  const snowStart = it.v >= 4500 ? 0.64 : it.v >= 3000 ? 0.72 : 0.92;
  const baseGreen = isSelected ? new THREE.Color(0x9f1239) : isRef ? new THREE.Color(0xb45309) : new THREE.Color(0x3f6212);
  const midRock = isSelected ? new THREE.Color(0xe11d48) : isRef ? new THREE.Color(0xd97706) : new THREE.Color(0x64748b);
  const snowWhite = new THREE.Color(0xf8fafc);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / h, 0, 1);

    // Sculpt mountain silhouette (Fuji has smooth flared skirt, others have craggy ridges)
    const ang = Math.atan2(z, x);
    if (it.id === 'fuji') {
      const flare = 1 + (1 - t) * 0.14;
      x *= flare;
      z *= flare;
      if (t > 0.94) y = h * 0.95; // subtle volcanic crater plateau
    } else if (t > 0.04 && t < 0.96) {
      const ridge = Math.sin(ang * 5 + seed) * 0.12 + Math.cos(ang * 8 - seed * 0.5) * 0.07;
      const scale = 1 + ridge * (1 - Math.abs(t - 0.5) * 1.4);
      x *= scale;
      z *= scale;
    }
    pos.setXYZ(i, x, y, z);

    const snowNoise = Math.sin(ang * 6 + seed) * 0.04;
    if (t >= snowStart + snowNoise) {
      const blend = THREE.MathUtils.clamp((t - (snowStart + snowNoise)) / 0.12, 0, 1);
      c.copy(midRock).lerp(snowWhite, blend);
    } else if (t > 0.35) {
      const blend = THREE.MathUtils.clamp((t - 0.35) / 0.32, 0, 1);
      c.copy(baseGreen).lerp(midRock, blend);
    } else {
      c.copy(baseGreen);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.04
  });
  return new THREE.Mesh(geo, mat);
}

function buildTowerOrBuilding(it, h, isSelected, isRef) {
  const grp = new THREE.Group();
  const accent = isSelected ? 0xe11d48 : isRef ? 0xf59e0b : null;
  const glassColor = accent || 0x3b82f6;
  const steelColor = accent || 0x94a3b8;

  if (it.id === 'tokyotower' || it.id === 'eiffel') {
    const isTokyo = it.id === 'tokyotower';
    const bands = isTokyo ? 4 : 3;
    const redMat = new THREE.MeshStandardMaterial({ color: accent || 0xdc2626, roughness: 0.45, metalness: 0.25 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: isTokyo ? 0xf8fafc : (accent || 0x92400e), roughness: 0.5, metalness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 });
    const segH = (h * 0.84) / bands;
    for (let b = 0; b < bands; b++) {
      const t0 = b / bands;
      const t1 = (b + 1) / bands;
      const rBot = THREE.MathUtils.lerp(0.82, 0.14, Math.pow(t0, 0.72));
      const rTop = THREE.MathUtils.lerp(0.82, 0.14, Math.pow(t1, 0.72));
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, segH, 4),
        isTokyo ? (b % 2 === 0 ? redMat : whiteMat) : whiteMat
      );
      m.rotation.y = Math.PI / 4;
      m.position.y = b * segH + segH / 2;
      grp.add(m);
    }
    // Observation decks
    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, h * 0.06, 0.65), darkMat);
    deck1.position.y = h * 0.44;
    grp.add(deck1);
    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, h * 0.05, 0.36), darkMat);
    deck2.position.y = h * 0.72;
    grp.add(deck2);
    // Spire
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.09, h * 0.18, 8), isTokyo ? whiteMat : darkMat);
    spire.position.y = h * 0.91;
    grp.add(spire);
    return grp;
  }

  if (it.id === 'skytree') {
    const skyMat = new THREE.MeshStandardMaterial({ color: accent || 0xe2e8f0, roughness: 0.32, metalness: 0.35 });
    const ringMat = new THREE.MeshStandardMaterial({ color: accent ? 0xffe4e6 : 0x0284c7, roughness: 0.25, metalness: 0.5 });
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.72, h * 0.56, 12), skyMat);
    lower.position.y = h * 0.28;
    grp.add(lower);
    const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, h * 0.07, 16), ringMat);
    deck1.position.y = h * 0.55;
    grp.add(deck1);
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.23, h * 0.22, 12), skyMat);
    mid.position.y = h * 0.68;
    grp.add(mid);
    const deck2 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, h * 0.05, 16), ringMat);
    deck2.position.y = h * 0.73;
    grp.add(deck2);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.1, h * 0.24, 10), skyMat);
    spire.position.y = h * 0.88;
    grp.add(spire);
    return grp;
  }

  if (it.id === 'burj') {
    const mat = new THREE.MeshStandardMaterial({ color: accent || 0xcbd5e1, roughness: 0.28, metalness: 0.55 });
    const tiers = [
      { r: 0.72, hFrac: 0.24, y0: 0.0 },
      { r: 0.52, hFrac: 0.22, y0: 0.24 },
      { r: 0.36, hFrac: 0.20, y0: 0.46 },
      { r: 0.22, hFrac: 0.16, y0: 0.66 },
      { r: 0.06, hFrac: 0.18, y0: 0.82 }
    ];
    for (const tr of tiers) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(tr.r * 0.8, tr.r, h * tr.hFrac, 6), mat);
      m.position.y = h * (tr.y0 + tr.hFrac * 0.5);
      grp.add(m);
    }
    return grp;
  }

  if (it.id === 'taipei101') {
    const mat = new THREE.MeshStandardMaterial({ color: accent || 0x10b981, roughness: 0.35, metalness: 0.35 });
    const segs = 6;
    const sh = (h * 0.86) / segs;
    for (let i = 0; i < segs; i++) {
      const s = 1 - i * 0.08;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.46 * s, 0.36 * s, sh * 0.94, 4), mat);
      m.rotation.y = Math.PI / 4;
      m.position.y = i * sh + sh * 0.5;
      grp.add(m);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.08, h * 0.16, 8), mat);
    spire.position.y = h * 0.92;
    grp.add(spire);
    return grp;
  }

  if (it.id === 'pyramid') {
    const mat = new THREE.MeshStandardMaterial({ color: accent || 0xd6b376, roughness: 0.9, metalness: 0.02 });
    const m = new THREE.Mesh(new THREE.ConeGeometry(1.15, h, 4), mat);
    m.rotation.y = Math.PI / 4;
    m.position.y = h / 2;
    grp.add(m);
    return grp;
  }

  if (it.id === 'pisa') {
    const mat = new THREE.MeshStandardMaterial({ color: accent || 0xf1f5f9, roughness: 0.65, metalness: 0.05 });
    const ringMat = new THREE.MeshStandardMaterial({ color: accent ? 0xfda4af : 0xcbd5e1, roughness: 0.55 });
    const tilt = new THREE.Group();
    tilt.rotation.z = -0.11; // iconic ~6deg visible lean
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, h, 20), mat);
    body.position.y = h / 2;
    tilt.add(body);
    for (let k = 1; k <= 5; k++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = (k / 6) * h;
      tilt.add(ring);
    }
    grp.add(tilt);
    return grp;
  }

  if (it.id === 'colosseum') {
    const mat = new THREE.MeshStandardMaterial({ color: accent || 0xd6c096, roughness: 0.85 });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.15, h, 24, 1, true), mat);
    outer.material.side = THREE.DoubleSide;
    outer.position.y = h / 2;
    grp.add(outer);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.09, 10, 28), mat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = h * 0.95;
    grp.add(rim);
    return grp;
  }

  if (it.id === 'opera') {
    const mat = new THREE.MeshStandardMaterial({ color: accent || 0xf8fafc, roughness: 0.35, metalness: 0.1 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, h * 0.22, 1.0), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }));
    base.position.y = h * 0.11;
    grp.add(base);
    [-0.45, 0.05, 0.5].forEach((ox, idx) => {
      const sh = h * (idx === 1 ? 0.82 : 0.65);
      const sail = new THREE.Mesh(new THREE.ConeGeometry(0.38, sh, 12), mat);
      sail.scale.set(0.75, 1, 1.25);
      sail.rotation.z = -0.22;
      sail.position.set(ox, h * 0.18 + sh * 0.45, 0);
      grp.add(sail);
    });
    return grp;
  }

  if (it.id === 'liberty') {
    const stone = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
    const copper = new THREE.MeshStandardMaterial({ color: accent || 0x2dd4bf, roughness: 0.45, metalness: 0.25 });
    const flame = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.6 });
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.7, h * 0.48, 0.7), stone);
    ped.position.y = h * 0.24;
    grp.add(ped);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, h * 0.38, 12), copper);
    body.position.y = h * 0.67;
    grp.add(body);
    const torchArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, h * 0.22, 8), copper);
    torchArm.position.set(0.14, h * 0.88, 0);
    grp.add(torchArm);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), flame);
    tip.position.set(0.14, h * 0.99, 0);
    grp.add(tip);
    return grp;
  }

  if (it.id === 'taj') {
    const marble = new THREE.MeshStandardMaterial({ color: accent || 0xf8fafc, roughness: 0.35 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, h * 0.25, 1.3), marble);
    base.position.y = h * 0.125;
    grp.add(base);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(0.8, h * 0.38, 0.8), marble);
    hall.position.y = h * 0.44;
    grp.add(hall);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 16), marble);
    dome.position.y = h * 0.75;
    grp.add(dome);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.05, h * 0.18, 8), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7 }));
    finial.position.y = h * 0.94;
    grp.add(finial);
    for (const sx of [-0.52, 0.52]) {
      for (const sz of [-0.52, 0.52]) {
        const min = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, h * 0.55, 8), marble);
        min.position.set(sx, h * 0.52, sz);
        grp.add(min);
      }
    }
    return grp;
  }

  // Default stylized skyscraper / monument with stepped crown + spire
  const bodyMat = new THREE.MeshStandardMaterial({
    color: accent || steelColor,
    roughness: 0.34,
    metalness: 0.38
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: accent ? 0xffe4e6 : glassColor,
    roughness: 0.24,
    metalness: 0.52
  });
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.92, h * 0.65, 0.92), bodyMat);
  lower.position.y = h * 0.325;
  grp.add(lower);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.62, h * 0.22, 0.62), crownMat);
  upper.position.y = h * 0.76;
  grp.add(upper);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.07, h * 0.15, 8), crownMat);
  spire.position.y = h * 0.93;
  grp.add(spire);
  return grp;
}

export class RecordsStage {
  constructor(canvas, { onPick, onControlModeChange } = {}) {
    this.canvas = canvas;
    this.onPick = onPick;
    this.onControlModeChange = onControlModeChange;
    this.running = false;
    this.disposed = false;
    this.rotateMode = false; // Default: PAN horizontally & vertically so users can slide to inspect any item
    this.objects = [];
    this.pickables = [];
    this.itemNodes = new Map();
    this.springItems = [];
    this.springStartMs = 0;
    this.flyTarget = null;
    this.flyCamPos = null;
    this.lastBox = { cx: 0, cy: 3, cz: 0, span: 20, vert: true };
    this.currentCatId = null;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe6eff7);
    this.scene.fog = new THREE.Fog(0xe6eff7, 45, 130);

    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 400);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotate = false;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.08;
    this._applyControlMode();

    this.controls.addEventListener('start', () => {
      this.flyTarget = null;
      this.flyCamPos = null;
    });

    this.scene.add(new THREE.HemisphereLight(0xf8fafc, 0x94a3b8, 1.0));
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.65);
    sun.position.set(16, 28, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 90;
    const d = 28;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0xbae6fd, 0.55);
    rim.position.set(-18, 12, -16);
    this.scene.add(rim);

    this.group = new THREE.Group();
    this.scene.add(this.group);

    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let dx = 0;
    let dy = 0;
    canvas.addEventListener('pointerdown', (e) => {
      dx = e.clientX;
      dy = e.clientY;
    });
    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - dx, e.clientY - dy) > 6) return;
      const rect = canvas.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ptr, this.camera);
      const hit = ray.intersectObjects(this.pickables, false)[0];
      if (hit && this.onPick) this.onPick(hit.object.userData.rid);
    });

    this.ro = new ResizeObserver(() => this.resize());
    if (canvas.parentElement) this.ro.observe(canvas.parentElement);
    this.resize();
  }

  _applyControlMode() {
    this.controls.enablePan = true;
    this.controls.panSpeed = 1.1;
    this.controls.screenSpacePanning = this.lastBox ? this.lastBox.vert : true;
    if (this.rotateMode) {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
      };
      this.controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN
      };
    } else {
      // Default: 1-finger swipe or left-drag slides horizontally & vertically across the lineup
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE
      };
      this.controls.touches = {
        ONE: THREE.TOUCH.PAN,
        TWO: THREE.TOUCH.DOLLY_PAN
      };
    }
  }

  setRotateMode(enabled) {
    this.rotateMode = Boolean(enabled);
    this._applyControlMode();
    if (this.onControlModeChange) this.onControlModeChange(this.rotateMode);
  }

  resetOverview() {
    const b = this.lastBox;
    const d = b.span * 0.55 + 6;
    this.flyTarget = new THREE.Vector3(b.cx, b.cy * (b.vert ? 0.78 : 0.15), b.cz);
    this.flyCamPos = new THREE.Vector3(b.cx + d * 0.06, b.cy + d * (b.vert ? 0.36 : 0.85), b.cz + d * (b.vert ? 1.05 : 0.55));
  }

  focusItem(id) {
    const node = this.itemNodes.get(id);
    if (!node) return;
    const b = this.lastBox;
    if (b.vert) {
      const targetY = Math.min(b.cy * 0.9, Math.max(1.5, node.height * 0.52));
      this.flyTarget = new THREE.Vector3(node.x, targetY, node.z);
      const zoomDist = Math.max(8.5, node.height * 1.45 + 4.5);
      this.flyCamPos = new THREE.Vector3(node.x + 1.2, targetY + zoomDist * 0.18, node.z + zoomDist);
    } else if (this.currentCatId === 'river' || this.currentCatId === 'jp_river') {
      this.flyTarget = new THREE.Vector3(node.x * 0.45, 0.3, node.z);
      this.flyCamPos = new THREE.Vector3(node.x * 0.45, 8.5, node.z + 10.5);
    } else {
      this.flyTarget = new THREE.Vector3(node.x, 0.7, node.z);
      const spanD = Math.max(9.2, (node.radius || 2) * 3.8);
      this.flyCamPos = new THREE.Vector3(node.x, spanD * 0.72, node.z + spanD * 0.92);
    }
  }

  resize() {
    const p = this.canvas.parentElement;
    if (!p || this.disposed) return;
    const w = p.clientWidth;
    const h = p.clientHeight;
    if (w < 10 || h < 10) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  clear() {
    for (const o of this.objects) {
      this.group.remove(o);
      o.traverse((n) => {
        if (n.geometry) n.geometry.dispose();
        if (n.material) {
          if (n.material.map) n.material.map.dispose();
          n.material.dispose();
        }
      });
    }
    this.objects = [];
    this.pickables = [];
    this.itemNodes.clear();
    this.springItems = [];
    this.springStartMs = 0;
  }

  /** cat: RECORD_CATS entry, items: RECORDS[cat.id], selectedId: highlighted id */
  setData(cat, items, selectedId, { focusSelected = false } = {}) {
    const catChanged = this.currentCatId !== cat.id;
    this.currentCatId = cat.id;
    this.clear();

    const sorted = items.slice().sort((a, b) => b.v - a.v);
    const max = sorted[0].v;
    const baseKey = cat.id.replace(/^jp_/, '');
    const base = COLORS[baseKey] || COLORS[cat.id] || 0x64748b;

    const addObj = (o) => {
      this.group.add(o);
      this.objects.push(o);
    };
    const registerSpring = (mesh, baseY, index, mode) => {
      mesh.userData.springBaseY = baseY;
      mesh.userData.springDelay = index * 0.025;
      mesh.userData.springMode = mode;
      this.springItems.push(mesh);
    };
    this.springItems = [];
    this.springStartMs = catChanged ? performance.now() : 0;

    // Studio stage plinth + clean measurement grid
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: 0xeaf1f7, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    addObj(ground);

    const grid = new THREE.GridHelper(90, 45, 0xcbd5e1, 0xdbe5ef);
    grid.position.y = -0.01;
    addObj(grid);

    const fmt = (it) =>
      cat.unit === 'km²'
        ? it.v >= 10000
          ? `${(it.v / 10000).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万km²`
          : `${it.v.toLocaleString('ja-JP')}km²`
        : `${it.v.toLocaleString('ja-JP')}${cat.unit}`;

    let box;
    if (cat.mode === 'vertical') {
      const H = 12.5;
      const gap = 3.2;
      const total = (sorted.length - 1) * gap;

      // Background scale guide lines (every 1000m or 200m / 100m)
      const stepVal = max > 4000 ? 2000 : max > 500 ? 200 : 100;
      for (let v = stepVal; v <= max * 1.02; v += stepVal) {
        const y = (v / max) * H;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(total + 5.5, 0.03, 0.03),
          new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45 })
        );
        bar.position.set(0, y, -2.0);
        addObj(bar);
        const gLab = makeGuideLabel(`${v.toLocaleString()}${cat.unit}`);
        gLab.position.set(-total / 2 - 3.6, y, -2.0);
        addObj(gLab);
      }

      sorted.forEach((it, i) => {
        const h = Math.max(0.45, (it.v / max) * H);
        const x = i * gap - total / 2;
        const isSel = it.id === selectedId;
        const isRef = it.id === cat.ref;

        // Pedestal plate under each entry
        const plinth = new THREE.Mesh(
          new THREE.CylinderGeometry(1.45, 1.55, 0.14, 24),
          new THREE.MeshStandardMaterial({
            color: isSel ? 0xfda4af : isRef ? 0xfde68a : 0xcbd5e1,
            roughness: 0.6
          })
        );
        plinth.position.set(x, 0.06, 0);
        plinth.receiveShadow = true;
        addObj(plinth);

        const meshObj = (cat.id === 'mountain' || cat.id === 'jp_mountain')
          ? buildMountainMesh(it, h, isSel, isRef)
          : buildTowerOrBuilding(it, h, isSel, isRef);
        meshObj.position.set(x, 0.12, 0);
        tagPickable(meshObj, it.id, this.pickables);
        addObj(meshObj);
        if (catChanged) registerSpring(meshObj, 0.12, i, 'verticalGroup');

        this.itemNodes.set(it.id, { x, y: 0.12, z: 0, height: h });

        const lab = makeLabel(it.name, fmt(it), { highlight: isSel, isRef });
        lab.position.set(x, h + 1.15 + (i % 2) * 0.95, 0);
        addObj(lab);
      });

      const refItem = sorted.find((s) => s.id === (selectedId || cat.ref)) || sorted.find((s) => s.id === cat.ref);
      if (refItem) {
        const hh = (refItem.v / max) * H + 0.12;
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(total + 4.4, 0.055, 0.055),
          new THREE.MeshBasicMaterial({ color: 0xe11d48, transparent: true, opacity: 0.78 })
        );
        line.position.set(0, hh, 0);
        addObj(line);
      }
      box = { cx: 0, cy: H / 2, cz: 0, span: Math.max(total + 5, H * 1.4), vert: true };
    } else if (cat.mode === 'horizontal') {
      const L = 25;
      const gap = 2.05;
      const total = (sorted.length - 1) * gap;
      sorted.forEach((it, i) => {
        const len = Math.max(0.6, (it.v / max) * L);
        const z = i * gap - total / 2;
        const isSel = it.id === selectedId;
        const isRef = it.id === cat.ref;
        const color = isSel ? COLORS.sel : isRef ? COLORS.ref : base;

        // Meandering river ribbon using CatmullRomCurve3
        const pts = [];
        const segs = Math.max(4, Math.round(len * 1.6));
        for (let s = 0; s <= segs; s++) {
          const u = s / segs;
          const px = -L / 2 + u * len;
          const pz = z + Math.sin(u * Math.PI * (2.5 + (i % 3))) * 0.28;
          pts.push(new THREE.Vector3(px, 0.24, pz));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const riverGeo = new THREE.TubeGeometry(curve, segs * 2, isSel ? 0.34 : 0.26, 10, false);
        const riverMat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.25,
          metalness: 0.15
        });
        const m = new THREE.Mesh(riverGeo, riverMat);
        tagPickable(m, it.id, this.pickables);
        addObj(m);
        if (catChanged) registerSpring(m, 0.0, i, 'drop');

        this.itemNodes.set(it.id, { x: len - L / 2, y: 0.24, z, height: 1 });

        const lab = makeLabel(it.name, fmt(it), { highlight: isSel, isRef });
        lab.position.set(len - L / 2 + 2.4, 1.05, z);
        addObj(lab);
      });
      box = { cx: 0, cy: 0, cz: 0, span: L + total * 0.45, vert: false };
    } else {
      const R = 5.6;
      let x = 0;
      const placed = sorted.map((it) => {
        const r = Math.max(0.45, Math.sqrt(it.v / max) * R);
        const gap = r < 1.35 ? 3.2 : 1.8;
        const cxp = x + r;
        x += r * 2 + gap;
        return { it, r, cx: cxp };
      });
      const totalW = x - 1.8;
      const zOffsets = [0.25, -0.45];
      const yOffsets = [1.25, 1.85];
      let smallIdx = 0;

      placed.forEach(({ it, r, cx }, idx) => {
        const isSel = it.id === selectedId;
        const isRef = it.id === cat.ref;
        const color = isSel ? COLORS.sel : isRef ? COLORS.ref : base;
        const px = cx - totalW / 2;

        // Shoreline ring + reflective lake surface
        const shore = new THREE.Mesh(
          new THREE.RingGeometry(r, r + 0.14, 56),
          new THREE.MeshBasicMaterial({ color: isSel ? 0xe11d48 : 0x65a30d, side: THREE.DoubleSide })
        );
        shore.rotation.x = -Math.PI / 2;
        shore.position.set(px, 0.05, 0);
        addObj(shore);

        const m = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r * 0.96, 0.36, 56),
          new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.18 })
        );
        m.position.set(px, 0.18, 0);
        tagPickable(m, it.id, this.pickables);
        addObj(m);
        if (catChanged) registerSpring(m, 0.18, idx, 'drop');

        this.itemNodes.set(it.id, { x: px, y: 0.2, z: 0, radius: r });

        // Stagger labels cleanly without shooting off the top viewport edge
        let labY;
        let labZ;
        if (r > 1.7) {
          labY = 1.2 + Math.min(r, 3) * 0.42;
          labZ = idx % 2 === 0 ? 0.2 : -0.35;
        } else {
          const slot = smallIdx % 2;
          smallIdx += 1;
          labY = yOffsets[slot];
          labZ = zOffsets[slot];

          // Slender leader line connecting lake disc to label
          const stemCurve = new THREE.LineCurve3(
            new THREE.Vector3(px, 0.36, 0),
            new THREE.Vector3(px, labY - 0.36, labZ)
          );
          const stem = new THREE.Mesh(
            new THREE.TubeGeometry(stemCurve, 4, 0.025, 6, false),
            new THREE.MeshBasicMaterial({ color: isSel ? 0xe11d48 : isRef ? 0xd97706 : 0x64748b, transparent: true, opacity: 0.7 })
          );
          addObj(stem);
        }

        const lab = makeLabel(it.name, fmt(it), { highlight: isSel, isRef });
        lab.position.set(px, labY, labZ);
        addObj(lab);
      });
      box = { cx: 0, cy: 0, cz: 0, span: Math.max(totalW, R * 2), vert: false };
    }

    this.lastBox = box;
    this._applyControlMode();
    this.controls.minDistance = 4;
    this.controls.maxDistance = Math.max(45, box.span * 2.5);

    if (catChanged) {
      const d = box.span * 0.55 + 6;
      this.flyTarget = null;
      this.flyCamPos = null;
      this.camera.position.set(box.cx + d * 0.06, box.cy + d * (box.vert ? 0.36 : 0.85), box.cz + d * (box.vert ? 1.05 : 0.55));
      this.controls.target.set(box.cx, box.cy * (box.vert ? 0.78 : 0.15), box.cz);
      this.controls.update();
    } else if (focusSelected && selectedId) {
      this.focusItem(selectedId);
    }
  }

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.resize();
    const loop = () => {
      if (!this.running || this.disposed) return;
      requestAnimationFrame(loop);

      if (this.flyTarget && this.flyCamPos) {
        this.camera.position.lerp(this.flyCamPos, 0.14);
        this.controls.target.lerp(this.flyTarget, 0.14);
        if (this.camera.position.distanceTo(this.flyCamPos) < 0.08) {
          this.flyTarget = null;
          this.flyCamPos = null;
        }
      }

      if (this.springItems.length && this.springStartMs > 0) {
        const elapsed = (performance.now() - this.springStartMs) * 0.001;
        let allSettled = true;
        for (const m of this.springItems) {
          const t = elapsed - (m.userData.springDelay || 0);
          if (t < 0) {
            allSettled = false;
            if (m.userData.springMode === 'verticalGroup') {
              m.scale.y = 0.01;
            } else {
              m.position.y = m.userData.springBaseY + 2.0;
            }
            continue;
          }
          if (t < 1.0) {
            allSettled = false;
            const k = 1 - Math.exp(-t * 7.5) * Math.cos(t * 14.0);
            if (m.userData.springMode === 'verticalGroup') {
              m.scale.y = Math.max(0.05, k);
            } else {
              m.position.y = m.userData.springBaseY + (1 - k) * 2.0;
            }
          } else {
            m.scale.y = 1;
            m.position.y = m.userData.springBaseY;
          }
        }
        if (allSettled) {
          this.springItems = [];
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  stop() {
    this.running = false;
  }

  dispose() {
    this.running = false;
    this.disposed = true;
    this.clear();
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
