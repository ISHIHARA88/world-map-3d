import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  clamp,
  getAntipode,
  haversineKm,
  latLonToSheetXY,
  latLonToVec3,
  sheetXYToLatLon,
  vec3ToLatLon
} from './geo_math.js';

const GLOBE_RADIUS = 10;

export const PIN_ROLE_META = {
  city: {
    role: 'city',
    label: '都市・首都',
    hex: 0xe11d48,
    bg: '#e11d48',
    ring: '#ffe4e6',
    svg: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14V4l5-2v12"/><path d="M8 7h5v7"/><path d="M5.5 6.5h.01M5.5 9.5h.01M10.5 10h.01M2 14h12"/></svg>'
  },
  nature: {
    role: 'nature',
    label: '自然・山・島',
    hex: 0x16a34a,
    bg: '#16a34a',
    ring: '#dcfce7',
    svg: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 13 4.5-8 3 5 2-3 2.5 6H2z"/></svg>'
  },
  water: {
    role: 'water',
    label: '海・湖・海峡',
    hex: 0x0284c7,
    bg: '#0284c7',
    ring: '#e0f2fe',
    svg: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6c1.5 1.2 3 1.2 4.5 0S9.5 4.8 11 6s3 1.2 3 0"/><path d="M2 10.5c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 3 0"/></svg>'
  },
  topic: {
    role: 'topic',
    label: '歴史・文化・遺産',
    hex: 0xd97706,
    bg: '#d97706',
    ring: '#fef3c7',
    svg: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.5 8 3l5.5 3.5H2.5z"/><path d="M4 6.5v5M8 6.5v5M12 6.5v5M2 13h12"/></svg>'
  },
  country: {
    role: 'country',
    label: '国・地域',
    hex: 0x059669,
    bg: '#059669',
    ring: '#d1fae5',
    svg: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5a8 8 0 0 1 0 11M8 2.5a8 8 0 0 0 0 11"/></svg>'
  }
};

/**
 * Classifies a map item into its semantic pin visual role (shared between 3D engine & UI legend).
 */
export function classifyPinRole(item) {
  if (!item) return PIN_ROLE_META.topic;
  const bag = `${(item.tags || []).join(' ')} ${item.summary || ''} ${item.name || ''}`;
  if (item.category === 'feature' || /世界遺産|歴史|文化|古代|遺跡|神殿|宮殿|城|条約|運河/.test(bag)) {
    return PIN_ROLE_META.topic;
  }
  if (item.category === 'city') return PIN_ROLE_META.city;
  if (item.category === 'lake' || item.category === 'ocean') return PIN_ROLE_META.water;
  if (item.category === 'landform' || item.category === 'island') return PIN_ROLE_META.nature;
  if (item.category === 'country') return PIN_ROLE_META.country;
  return PIN_ROLE_META.topic;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Decodes world-atlas TopoJSON into GeoJSON MultiPolygon rings with continuous antimeridian unwrapping.
 */
export function decodeTopoCountries(topo, objectKey = 'countries') {
  if (!topo || !topo.arcs || !topo.objects?.[objectKey]) return [];
  const sx = topo.transform ? topo.transform.scale[0] : 1;
  const sy = topo.transform ? topo.transform.scale[1] : 1;
  const tx = topo.transform ? topo.transform.translate[0] : 0;
  const ty = topo.transform ? topo.transform.translate[1] : 0;

  const decodedArcs = topo.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    const pts = new Array(arc.length);
    for (let i = 0; i < arc.length; i++) {
      x += arc[i][0];
      y += arc[i][1];
      pts[i] = [x * sx + tx, y * sy + ty];
    }
    return pts;
  });

  const assembleRing = (arcIndices) => {
    const raw = [];
    for (let k = 0; k < arcIndices.length; k++) {
      const idx = arcIndices[k];
      const arc = idx >= 0 ? decodedArcs[idx] : decodedArcs[~idx].slice().reverse();
      for (let j = k === 0 ? 0 : 1; j < arc.length; j++) {
        raw.push(arc[j]);
      }
    }
    if (raw.length < 3) return null;

    // Unwrap continuous longitude steps so antimeridian crossings never scar the map
    const unwrapped = new Array(raw.length);
    let minLon = raw[0][0];
    let maxLon = raw[0][0];
    unwrapped[0] = [raw[0][0], raw[0][1]];
    for (let i = 1; i < raw.length; i++) {
      let lon = raw[i][0];
      const prev = unwrapped[i - 1][0];
      while (lon - prev > 180) lon -= 360;
      while (lon - prev < -180) lon += 360;
      unwrapped[i] = [lon, raw[i][1]];
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    }
    return { pts: unwrapped, minLon, maxLon };
  };

  const features = [];
  for (const geom of topo.objects[objectKey].geometries) {
    const polysRaw = geom.type === 'Polygon' ? [geom.arcs] : geom.type === 'MultiPolygon' ? geom.arcs : [];
    const polygons = [];
    for (const polyArcs of polysRaw) {
      const rings = [];
      for (const rArcs of polyArcs) {
        const ring = assembleRing(rArcs);
        if (ring) rings.push(ring);
      }
      if (rings.length > 0) polygons.push(rings);
    }
    features.push({
      id: String(geom.id || geom.properties?.id || geom.properties?.N03_001 || ''),
      name: geom.properties?.name || geom.properties?.N03_001 || '',
      polygons
    });
  }
  return features;
}

const COUNTRY_NAMED_FILLS = {
  '392': '#ee9b96', // Japan
  '643': '#c4dab8', // Russia
  '156': '#d1c4e0', // China
  '076': '#c9dfcd', // Brazil
  '840': '#f0cca4', // USA
  '124': '#f0dfa8', // Canada
  '036': '#e0c6d3', // Australia
  '356': '#c0d6a8', // India
  '010': '#f1f5f9', // Antarctica
  '304': '#e2e8f0', // Greenland
  '032': '#cde0c2', // Argentina
  '484': '#d5dfc0', // Mexico
  '360': '#ebd0ba', // Indonesia
  '826': '#ebbaba', // UK
  '250': '#d7d6ec', // France
  '276': '#ede0b2', // Germany
  '380': '#cce0c4', // Italy
  '724': '#f2d9b1', // Spain
  '012': '#ecc8c4', // Algeria
  '434': '#d2e2c0', // Libya
  '818': '#ded0e2', // Egypt
  '682': '#e3d2cf', // Saudi Arabia
  '710': '#eedab0', // South Africa
  '554': '#c3ded0'  // New Zealand
};

const PASTEL_PALETTE = [
  '#f2c9a6',
  '#cee0b6',
  '#d7c3da',
  '#f0e0a8',
  '#b8d8cc',
  '#ebb9b6',
  '#d2d7e6'
];

function getCountryColor(id, name) {
  if (COUNTRY_NAMED_FILLS[id]) return COUNTRY_NAMED_FILLS[id];
  let hash = 0;
  const s = id || name || 'x';
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return PASTEL_PALETTE[hash % PASTEL_PALETTE.length];
}

function drawWorldFeatures(ctx, features, W, H, { fill = true, strokeStyle = '#475569', lineWidth = 1.6, coastalGlow = false } = {}) {
  const lonToX = (lon) => ((lon + 180) / 360) * W;
  const latToY = (lat) => ((90 - lat) / 180) * H;

  const traceRings = (rings, shiftDeg) => {
    ctx.beginPath();
    for (const ring of rings) {
      const pts = ring.pts;
      ctx.moveTo(lonToX(pts[0][0] + shiftDeg), latToY(pts[0][1]));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(lonToX(pts[i][0] + shiftDeg), latToY(pts[i][1]));
      }
      ctx.closePath();
    }
  };

  const drawShiftPolygon = (rings, shiftDeg) => {
    traceRings(rings, shiftDeg);
    if (fill) ctx.fill('evenodd');
    if (lineWidth > 0) ctx.stroke();
  };

  // Optional shallow continental shelf glow under landmasses for crisp land/sea separation
  if (fill && coastalGlow) {
    ctx.save();
    ctx.fillStyle = '#dceef9';
    ctx.shadowColor = 'rgba(224, 242, 254, 0.82)';
    ctx.shadowBlur = W >= 4096 ? 14 : 8;
    for (const feat of features) {
      for (const rings of feat.polygons) {
        const outer = rings[0];
        traceRings(rings, 0);
        ctx.fill('evenodd');
        if (outer.minLon < -180) {
          traceRings(rings, 360);
          ctx.fill('evenodd');
        }
        if (outer.maxLon > 180) {
          traceRings(rings, -360);
          ctx.fill('evenodd');
        }
      }
    }
    ctx.restore();
  }

  ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;

  for (const feat of features) {
    if (fill) {
      ctx.fillStyle = feat.id === '392' ? '#f0938c' : getCountryColor(feat.id, feat.name);
      if (feat.id === '392') {
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = lineWidth * 1.55;
      } else {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
      }
    }
    for (const rings of feat.polygons) {
      const outer = rings[0];
      drawShiftPolygon(rings, 0);
      if (outer.minLon < -180) drawShiftPolygon(rings, 360);
      if (outer.maxLon > 180) drawShiftPolygon(rings, -360);
    }
  }
}

function drawGraticuleAndReferenceLines(ctx, W, H, darkBg = false) {
  const lonToX = (lon) => ((lon + 180) / 360) * W;
  const latToY = (lat) => ((90 - lat) / 180) * H;

  ctx.save();
  // Standard 15-deg meridian grid + 15-deg parallels
  ctx.strokeStyle = darkBg ? 'rgba(255, 255, 255, 0.12)' : 'rgba(51, 65, 85, 0.14)';
  ctx.lineWidth = Math.max(1, W / 2048);

  for (let lon = -165; lon <= 165; lon += 15) {
    if (lon === 0 || lon === 135) continue;
    const x = lonToX(lon);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    if (lat === 0) continue;
    const y = latToY(lat);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Tropics (+23.43 / -23.43) & Polar Circles (+66.56 / -66.56)
  ctx.setLineDash([W * 0.003, W * 0.003]);
  ctx.strokeStyle = darkBg ? 'rgba(251, 191, 36, 0.25)' : 'rgba(180, 83, 9, 0.28)';
  for (const lat of [23.43, -23.43, 66.56, -66.56]) {
    const y = latToY(lat);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Equator (0 deg) - Red line
  ctx.setLineDash([]);
  ctx.strokeStyle = darkBg ? 'rgba(248, 113, 113, 0.85)' : 'rgba(220, 38, 38, 0.78)';
  ctx.lineWidth = Math.max(2.5, W / 900);
  ctx.beginPath();
  ctx.moveTo(0, latToY(0));
  ctx.lineTo(W, latToY(0));
  ctx.stroke();

  // Prime Meridian (0 deg) - UTC standard
  ctx.strokeStyle = darkBg ? 'rgba(250, 204, 21, 0.65)' : 'rgba(180, 83, 9, 0.52)';
  ctx.lineWidth = Math.max(2, W / 1024);
  ctx.beginPath();
  ctx.moveTo(lonToX(0), 0);
  ctx.lineTo(lonToX(0), H);
  ctx.stroke();

  // Japan Standard Meridian (135 deg E)
  ctx.strokeStyle = darkBg ? 'rgba(56, 189, 248, 0.75)' : 'rgba(2, 132, 199, 0.62)';
  ctx.beginPath();
  ctx.moveTo(lonToX(135), 0);
  ctx.lineTo(lonToX(135), H);
  ctx.stroke();

  // International Date Line (+/-180 deg)
  ctx.setLineDash([W * 0.004, W * 0.003]);
  ctx.strokeStyle = darkBg ? 'rgba(251, 191, 36, 0.52)' : 'rgba(71, 85, 105, 0.45)';
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(2, H);
  ctx.moveTo(W - 2, 0);
  ctx.lineTo(W - 2, H);
  ctx.stroke();

  // Subtle cartographic reference line captions positioned in open ocean areas
  ctx.setLineDash([]);
  const s = W / 4096;
  const drawRefTag = (text, lon, lat, color, vertical = false) => {
    ctx.save();
    ctx.translate(lonToX(lon), latToY(lat));
    if (vertical) ctx.rotate(-Math.PI / 2);
    ctx.font = `600 ${Math.round(13 * s)}px 'Noto Sans JP', 'Inter', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = darkBg ? 'rgba(15, 23, 42, 0.86)' : 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = Math.max(2, 3.5 * s);
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };
  drawRefTag('赤道 0°', -135, 1.8, darkBg ? '#fca5a5' : '#b91c1c');
  drawRefTag('赤道 0°', 78, 1.8, darkBg ? '#fca5a5' : '#b91c1c');
  drawRefTag('北回帰線 23.4°N', -142, 25.0, darkBg ? '#fde68a' : '#92400e');
  drawRefTag('南回帰線 23.4°S', -112, -25.0, darkBg ? '#fde68a' : '#92400e');
  drawRefTag('本初子午線 UTC±0', -1.8, -32, darkBg ? '#fde68a' : '#92400e', true);
  drawRefTag('日本標準時 135°E', 133.2, -5.5, darkBg ? '#bae6fd' : '#0369a1', true);
  drawRefTag('日付変更線 180°', -177.2, 43, darkBg ? '#e2e8f0' : '#475569', true);

  ctx.restore();
}

export function resolveItemLatLon(item) {
  if (!item) return { lat: 35.7, lon: 139.7 };
  if (typeof item.lat === 'number' && typeof item.lon === 'number') {
    return { lat: item.lat, lon: item.lon };
  }
  return sheetXYToLatLon(item.sheet, item.x, item.y);
}

const LINE_FEATURE_IDS = new Set([
  'feat_equator',
  'feat_dateline',
  'feat_prime_meridian',
  'feat_jst_meridian',
  'feat_tropics',
  'feat_clocks'
]);

const MAJOR_OCEAN_IDS = new Set([
  'pacific',
  'atlantic_l',
  'atlantic_r',
  'indian',
  'arctic',
  'southern'
]);

/**
 * Classifies an item's visual geometry on 3D globe & desk map:
 * - 'line': Equator, Date Line, Prime Meridian, JST Meridian, Tropics, Timezone Lines
 * - 'area': Oceans, Seas, Gulfs, Mountain Ranges, Deserts, Plateaus, Basins, Trenches
 * - 'point': Countries, Cities, Islands, Lakes, Individual Peaks, Canals
 */
export function classifyItemGeometry(item) {
  if (!item) return { kind: 'point', radiusDeg: 2 };
  if (LINE_FEATURE_IDS.has(item.id)) {
    return { kind: 'line', lineId: item.id };
  }
  if (item.category === 'ocean') {
    if (item.id.startsWith('canal_') || /運河/.test(item.name)) {
      return { kind: 'point', radiusDeg: 2 };
    }
    if (MAJOR_OCEAN_IDS.has(item.id)) {
      return { kind: 'area', size: 'major', radiusDeg: 22 };
    }
    if (/海峡|水道/.test(item.name)) {
      return { kind: 'area', size: 'small', radiusDeg: 4.5 };
    }
    return { kind: 'area', size: 'medium', radiusDeg: 9.5 };
  }
  if (item.category === 'landform') {
    if (/山脈|砂漠|高原|盆地|平原|台地|大平原|大地溝帯|高地|半島/.test(item.name)) {
      return { kind: 'area', size: 'medium', radiusDeg: 8.5 };
    }
  }
  return { kind: 'point', radiusDeg: 2 };
}

const MAJOR_SEA_NAMES = new Set([
  '地中海', '日本海', 'カリブ海', '紅海', '黒海', '南シナ海', '東シナ海',
  'オホーツク海', 'ベーリング海', 'アラビア海', 'ベンガル湾', 'メキシコ湾',
  'ペルシャ湾', '北海', 'バルト海', 'タスマン海'
]);

const SUPERPOWER_IDS = new Set(['ru', 'cn', 'us', 'ca', 'br', 'au']);

function drawJapaneseLabels(ctx, mapItems, W, H, darkBg = false) {
  if (!Array.isArray(mapItems)) return;
  const lonToX = (lon) => ((lon + 180) / 360) * W;
  const latToY = (lat) => ((90 - lat) / 180) * H;
  const scale = W / 4096;

  // Strict 5-tier cartographic hierarchy so narrow straits/bays never drown country names:
  // Tier 1 (100): Major countries | Tier 2 (90): 5 major oceans | Tier 3 (75): Other countries
  // Tier 4 (55): 16 major regional seas | Tier 5 (40): Major cities & mountain ranges
  const candidates = [];
  for (const item of mapItems) {
    if (!item || !item.name || item.category === 'feature') continue;
    const shortName = item.name.replace(/（[^）]*）/g, '').trim();
    if (!shortName) continue;
    let tier = 0;
    let priority = 0;
    if (item.category === 'country') {
      if (!item.id.startsWith('x_')) {
        tier = 1;
        priority = item.id === 'jp' ? 110 : SUPERPOWER_IDS.has(item.id) ? 105 : 100;
      } else {
        tier = 3;
        priority = 75;
      }
    } else if (item.category === 'ocean') {
      if (MAJOR_OCEAN_IDS.has(item.id)) {
        tier = 2;
        priority = 90;
      } else if (MAJOR_SEA_NAMES.has(shortName)) {
        tier = 4;
        priority = 55;
      } else {
        continue; // Keep minor straits/trenches/bays searchable & pinnable, not baked into 4K texture
      }
    } else if ((item.category === 'city' || item.category === 'landform') && !item.id.startsWith('cx_') && !item.id.startsWith('x_')) {
      tier = 5;
      priority = 40;
    } else {
      continue;
    }
    candidates.push({ item, shortName, tier, priority });
  }
  candidates.sort((a, b) => b.priority - a.priority);

  // Bounding-box declutter grid with generous breathing room for crisp 4K legibility
  const placedBoxes = [];
  const paintedIds = new Set();
  const collides = (bx, by, bw, bh) => {
    for (let i = 0; i < placedBoxes.length; i++) {
      const p = placedBoxes[i];
      if (Math.abs(bx - p.x) * 2 < bw + p.w && Math.abs(by - p.y) * 2 < bh + p.h) {
        return true;
      }
    }
    return false;
  };

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  for (const { item, shortName, tier } of candidates) {
    const { lat, lon } = resolveItemLatLon(item);
    if (Math.abs(lat) > 78) continue;

    let displayLabel = shortName;
    let fontSize = Math.round(14 * scale);
    let fontWeight = 700;
    let fill = darkBg ? '#f8fafc' : '#0f172a';
    let halo = darkBg ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.90)';
    let haloWidth = Math.max(2, 4 * scale);
    let padX = 14 * scale;
    let padY = 6 * scale;

    if (tier === 1) {
      fontWeight = 800;
      if (SUPERPOWER_IDS.has(item.id)) {
        fontSize = Math.round(25 * scale);
      } else if (item.id === 'jp') {
        fontSize = Math.round(23 * scale);
      } else {
        fontSize = Math.round(18 * scale);
      }
      fill = darkBg ? '#ffffff' : item.id === 'jp' ? '#991b1b' : '#0f172a';
      haloWidth = Math.max(2.5, 4.8 * scale);
      padX = 16 * scale;
      padY = 7 * scale;
    } else if (tier === 2) {
      fontWeight = 700;
      fontSize = Math.round(25 * scale);
      displayLabel = shortName.length <= 4 ? shortName.split('').join(' ') : shortName;
      fill = darkBg ? '#bae6fd' : '#075985';
      halo = darkBg ? 'rgba(8, 22, 42, 0.72)' : 'rgba(219, 238, 250, 0.78)';
      haloWidth = Math.max(2.5, 4.5 * scale);
      padX = 24 * scale;
      padY = 12 * scale;
    } else if (tier === 3) {
      fontWeight = 700;
      fontSize = Math.round(15 * scale);
      fill = darkBg ? '#f1f5f9' : '#1e293b';
      padX = 12 * scale;
      padY = 5 * scale;
    } else if (tier === 4) {
      fontWeight = 600;
      fontSize = Math.round(14 * scale);
      fill = darkBg ? '#7dd3fc' : '#0369a1';
      halo = darkBg ? 'rgba(8, 22, 42, 0.76)' : 'rgba(220, 240, 252, 0.80)';
      padX = 14 * scale;
      padY = 7 * scale;
    } else {
      fontWeight = 600;
      fontSize = Math.round(13 * scale);
      fill = darkBg
        ? (item.category === 'city' ? '#fde68a' : '#a7f3d0')
        : (item.category === 'city' ? '#334155' : '#166534');
      padX = 18 * scale;
      padY = 9 * scale;
    }

    ctx.font = `${fontWeight} ${fontSize}px 'Noto Sans JP', 'Inter', sans-serif`;
    const metrics = ctx.measureText(displayLabel);
    const bw = metrics.width + padX;
    const bh = fontSize * 1.15 + padY;
    const x = lonToX(lon);
    const y = latToY(lat);

    if (collides(x, y, bw, bh)) continue;
    placedBoxes.push({ x, y, w: bw, h: bh });
    paintedIds.add(item.id);

    if (item.category === 'city') {
      ctx.beginPath();
      ctx.arc(x, y - fontSize * 0.72, Math.max(1.8, 2.8 * scale), 0, Math.PI * 2);
      ctx.fillStyle = darkBg ? '#fbbf24' : '#be123c';
      ctx.fill();
    }

    ctx.strokeStyle = halo;
    ctx.lineWidth = haloWidth;
    ctx.strokeText(displayLabel, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(displayLabel, x, y);
  }
  ctx.restore();
  return paintedIds;
}

/**
 * Loads high-res vector 1:50m countries (Natural Earth) and NASA 4K Blue Marble,
 * topography bump, and water mask to synthesize 4K (4096x2048) 360deg seamless globe textures.
 */
function buildProceduralCloudCanvas(W = 1024, H = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  // Deterministic soft orbital cloud wisps (trade winds & mid-latitude fronts)
  let seed = 133742;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 210; i++) {
    const cx = rand() * W;
    const latBand = (rand() - 0.5) * 1.65;
    const cy = H * (0.5 + latBand * 0.44);
    const rx = (22 + rand() * 84) * (W / 1024);
    const ry = (8 + rand() * 24) * (H / 512);
    const alpha = 0.06 + rand() * 0.14;
    const angle = (rand() - 0.5) * 0.45;
    for (const shift of [0, -W, W]) {
      ctx.save();
      ctx.translate(cx + shift, cy);
      ctx.rotate(angle);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      grad.addColorStop(0.55, `rgba(235, 246, 255, ${alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  return canvas;
}

export async function buildUltraHDGlobePack(mapItems, maxTexSize = 4096, maxAniso = 8) {
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
  const targetW = !isNarrow && maxTexSize >= 4096 ? 4096 : 2048;
  const targetH = targetW / 2;

  const mkTex = (source, isColor = true) => {
    const tex = new THREE.Texture(source);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(8, maxAniso || 4);
    tex.needsUpdate = true;
    return tex;
  };

  // Fast initial load: fetch only countries-50m.json and render crisp cartographic vector map
  const topoJson = await fetch('./assets/countries-50m.json').then((r) => r.json());
  const features = decodeTopoCountries(topoJson);

  const vecCanvas = document.createElement('canvas');
  vecCanvas.width = targetW;
  vecCanvas.height = targetH;
  const vctx = vecCanvas.getContext('2d');

  const oceanGrad = vctx.createLinearGradient(0, 0, 0, targetH);
  oceanGrad.addColorStop(0.0, '#9cc3de');
  oceanGrad.addColorStop(0.22, '#75abd0');
  oceanGrad.addColorStop(0.5, '#629ac4');
  oceanGrad.addColorStop(0.78, '#75abd0');
  oceanGrad.addColorStop(1.0, '#9cc3de');
  vctx.fillStyle = oceanGrad;
  vctx.fillRect(0, 0, targetW, targetH);

  drawWorldFeatures(vctx, features, targetW, targetH, {
    fill: true,
    strokeStyle: '#475569',
    lineWidth: targetW >= 4096 ? 1.7 : 1.15,
    coastalGlow: true
  });
  drawGraticuleAndReferenceLines(vctx, targetW, targetH, false);
  const vecCleanCanvas = document.createElement('canvas');
  vecCleanCanvas.width = 2048;
  vecCleanCanvas.height = 1024;
  vecCleanCanvas.getContext('2d').drawImage(vecCanvas, 0, 0, 2048, 1024);
  const paintedLabelIds = drawJapaneseLabels(vctx, mapItems, targetW, targetH, false);

  const pack = {
    features,
    paintedLabelIds,
    vector4kMap: mkTex(vecCanvas, true),
    vectorCleanMap: mkTex(vecCleanCanvas, true),
    satellite4kMap: null,
    satelliteCleanMap: null,
    vector4kCanvas: vecCanvas,
    satellite4kCanvas: null,
    bumpMap: null,
    roughnessMap: null,
    nightMap: null,
    cloudMap: null,
    resolutionLabel: `${targetW}×${targetH}`,
    _satPromise: null,
    ensureSatellitePack() {
      if (pack.satellite4kMap) return Promise.resolve(pack);
      if (pack._satPromise) return pack._satPromise;
      pack._satPromise = Promise.all([
        loadImage('./assets/earth-blue-marble.jpg'),
        loadImage('./assets/earth-topology.png'),
        loadImage('./assets/earth-water.png')
      ]).then(([satImg, topoImg, waterImg]) => {
        const satCanvas = document.createElement('canvas');
        satCanvas.width = targetW;
        satCanvas.height = targetH;
        const sctx = satCanvas.getContext('2d');
        sctx.drawImage(satImg, 0, 0, targetW, targetH);
        drawWorldFeatures(sctx, features, targetW, targetH, {
          fill: false,
          strokeStyle: 'rgba(255, 255, 255, 0.42)',
          lineWidth: targetW >= 4096 ? 1.4 : 0.9
        });
        drawGraticuleAndReferenceLines(sctx, targetW, targetH, true);
        const satCleanCanvas = document.createElement('canvas');
        satCleanCanvas.width = 2048;
        satCleanCanvas.height = 1024;
        satCleanCanvas.getContext('2d').drawImage(satCanvas, 0, 0, 2048, 1024);
        drawJapaneseLabels(sctx, mapItems, targetW, targetH, true);

        const wW = waterImg.naturalWidth || 1600;
        const wH = waterImg.naturalHeight || 800;
        const roughCanvas = document.createElement('canvas');
        roughCanvas.width = wW;
        roughCanvas.height = wH;
        const rctx = roughCanvas.getContext('2d', { willReadFrequently: true });
        rctx.drawImage(waterImg, 0, 0, wW, wH);
        const rImg = rctx.getImageData(0, 0, wW, wH);
        for (let i = 0; i < rImg.data.length; i += 4) {
          const isWater = rImg.data[i] > 128;
          const val = isWater ? 52 : 226;
          rImg.data[i] = val;
          rImg.data[i + 1] = val;
          rImg.data[i + 2] = val;
          rImg.data[i + 3] = 255;
        }
        rctx.putImageData(rImg, 0, 0);

        const nightCanvas = document.createElement('canvas');
        nightCanvas.width = 2048;
        nightCanvas.height = 1024;
        const nctx = nightCanvas.getContext('2d');
        nctx.fillStyle = '#000000';
        nctx.fillRect(0, 0, 2048, 1024);
        if (Array.isArray(mapItems)) {
          const occupiedCells = new Set();
          for (const item of mapItems) {
            if (item.category !== 'city') continue;
            const { lat, lon } = resolveItemLatLon(item);
            const px = ((lon + 180) / 360) * 2048;
            const py = ((90 - lat) / 180) * 1024;
            const cellKey = `${Math.round(px / 3)}_${Math.round(py / 3)}`;
            if (occupiedCells.has(cellKey)) continue;
            occupiedCells.add(cellKey);
            const isMajor = !item.id.startsWith('cx_');
            const rad = isMajor ? 3.4 : 2.2;
            const alpha = isMajor ? 0.82 : 0.55;
            const g = nctx.createRadialGradient(px, py, 0, px, py, rad);
            g.addColorStop(0, `rgba(255, 228, 150, ${alpha})`);
            g.addColorStop(0.55, `rgba(251, 146, 60, ${alpha * 0.35})`);
            g.addColorStop(1, 'rgba(0, 0, 0, 0)');
            nctx.fillStyle = g;
            nctx.beginPath();
            nctx.arc(px, py, rad, 0, Math.PI * 2);
            nctx.fill();
          }
        }

        pack.satellite4kCanvas = satCanvas;
        pack.satellite4kMap = mkTex(satCanvas, true);
        pack.satelliteCleanMap = mkTex(satCleanCanvas, true);
        pack.bumpMap = mkTex(topoImg, false);
        pack.roughnessMap = mkTex(roughCanvas, false);
        pack.nightMap = mkTex(nightCanvas, true);
        pack.cloudMap = mkTex(buildProceduralCloudCanvas(1024, 512), true);
        return pack;
      });
      return pack._satPromise;
    }
  };
  return pack;
}

/**
 * Full-featured interactive 3D World Stage supporting:
 * - 'globe': 4K PBR Globe (Vector 4K / Satellite 4K),
 *            Atmosphere Rayleigh Halo, Day/Night Sun Terminator + Night Cities,
 *            Mechanical Gyro Brass Rings, Geodesic Flight Arcs (Tokyo/Osaka),
 *            Spring Fly-To Physics, Raycast Reverse-Lookup, and Blender GLB Loader.
 * - 'desk3d': Unfolded 4K equirectangular world map poster on a 3D Studio Desk
 *             with gentle relief, vertical 3D pins, and parabolic flight arches.
 */
export class MainWorldStage3D {
  constructor({ canvas, viewportEl, pinLayerEl, pinOverlay, hudEl, onReversePick, onPinTap, onHoverGeo, onStatus, onAutoRotateChange, onDeskControlModeChange }) {
    this.canvas = canvas;
    this.controlsEl = viewportEl || canvas;
    this.pinLayerEl = pinLayerEl || null;
    this.pinOverlay = pinOverlay;
    this.hudEl = hudEl;
    this.onReversePick = onReversePick;
    this.onPinTap = onPinTap || null;
    this.onHoverGeo = onHoverGeo || null;
    this.onStatus = onStatus;
    this.onAutoRotateChange = onAutoRotateChange;
    this.onDeskControlModeChange = onDeskControlModeChange;

    this.mode = 'globe'; // 'globe' | 'desk3d'
    this.texStyle = 'vector4k'; // 'vector4k' | 'satellite4k'
    this.showRings = true;
    this.showOverlayLines = true;
    this.autoRotate = false;
    this.deskRotateMode = false; // In desk3d: false = Pan with drag/swipe (default), true = Tilt/Rotate
    this.showGlb = false;
    this.active = true;
    this.disposed = false;

    this.textures = null;
    this.selectedItem = null;
    this.selectedFeature = null;
    this.originItem = null;
    this.antipodeMode = false;
    this.antipodeLatLon = null;
    this.contextAnchorItem = null;
    this.relatedPins = [];
    this.filteredItems = [];
    this.showSubPins = false;
    this.compassOrigin = 'tokyo';
    this.jstHours = 12;

    this.projectedPins = [];
    this._pinNodes = new Map();
    this._lodNodes = new Map();
    this.lodCandidates = [];
    this._rawMapItems = [];
    this._allInteractables = [];
    this.challengeMode = false;
    this.challengePins = [];
    this._challengeBadgeEls = [];
    this.solarDeclinationDeg = null;
    this.showSeasonalTerminator = false;
    this.mercatorOverlayCfg = null;

    this.flyTargetPos = null;
    this.flyLookAt = new THREE.Vector3(0, 0, 0);
    this.ripples = [];
    this.flightProgress = 0;

    this._initScene();
  }

  _initScene() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.06;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.maxTexSize = this.renderer.capabilities.maxTextureSize || 4096;
      this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy() || 8;

      this.scene = new THREE.Scene();
      this.renderer.setClearColor(0x050911, 0);

      this.camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.1, 400);
      const initCam = latLonToVec3(26, 136, 28.5, new THREE.Vector3());
      this.camera.position.copy(initCam);

      this.controls = new OrbitControls(this.camera, this.controlsEl);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.065;
      this.controls.rotateSpeed = 0.7;
      this.controls.zoomSpeed = 0.95;
      this.controls.minDistance = 11.4; // Close-up 4K reading distance
      this.controls.maxDistance = 52;
      this.controls.enablePan = false;

      this.controls.addEventListener('start', () => {
        this.flyTargetPos = null;
        if (this.autoRotate) this.setAutoRotate(false);
      });

      this._setupLights();
      this._buildGlobeGroup();
      this._buildDeskGroup();
      this._buildGlbGroup();
      this._bindInteractions();

      const ro = new ResizeObserver(() => this.resize());
      if (this.canvas.parentElement) ro.observe(this.canvas.parentElement);
      this.resize();
      this._loop();
    } catch (err) {
      console.error('MainWorldStage3D init error:', err);
      this.disposed = true;
      if (this.onStatus) this.onStatus('WebGL 3D初期化エラー（2D写真ビューをご利用ください）');
    }
  }

  _setupLights() {
    this.ambientLight = new THREE.AmbientLight(0xdbeafe, 0.78);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.65);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 2.25);
    this.sunLight.position.set(25, 8, 25);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    this.rimLight.position.set(-22, -10, -18);
    this.scene.add(this.rimLight);

    // Dedicated bright overhead studio light for 3D Desk Atlas mode (independent of JST night time)
    this.deskStudioLight = new THREE.DirectionalLight(0xffffff, 1.5);
    this.deskStudioLight.position.set(2, 28, 12);
    this.deskStudioLight.visible = false;
    this.scene.add(this.deskStudioLight);

    this.sunDirUniform = { value: new THREE.Vector3(1, 0.2, 0).normalize() };
  }

  _buildGlobeGroup() {
    this.globeGroup = new THREE.Group();
    this.scene.add(this.globeGroup);

    // 128x128 smooth high-resolution sphere mesh
    const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 128, 128);
    this.earthMat = new THREE.MeshStandardMaterial({
      color: 0xa8cae2,
      roughness: 0.7,
      metalness: 0.05,
      bumpScale: 0.12
    });
    this.earthMesh = new THREE.Mesh(sphereGeo, this.earthMat);
    this.globeGroup.add(this.earthMesh);

    const nightGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.003, 72, 72);
    this.nightShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uNightMap: { value: null },
        uSunDir: this.sunDirUniform,
        uOpacity: { value: 0.85 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        void main() {
          vUv = uv;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uNightMap;
        uniform vec3 uSunDir;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        void main() {
          float ndl = dot(normalize(vWorldNormal), normalize(uSunDir));
          float nightMask = smoothstep(0.10, -0.30, ndl);
          vec4 c = texture2D(uNightMap, vUv);
          gl_FragColor = vec4(c.rgb * nightMask * 1.45, c.a * nightMask * uOpacity);
        }
      `
    });
    this.nightMesh = new THREE.Mesh(nightGeo, this.nightShaderMat);
    this.nightMesh.visible = false;
    this.globeGroup.add(this.nightMesh);

    // Subtle day/night terminator veil & twilight band (especially helpful in Vector Atlas mode for seasons)
    const termGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.0022, 72, 72);
    this.terminatorMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uSunDir: this.sunDirUniform,
        uVeilAlpha: { value: 0.30 }
      },
      vertexShader: `
        varying vec3 vWorldNormal;
        void main() {
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform float uVeilAlpha;
        varying vec3 vWorldNormal;
        void main() {
          float ndl = dot(normalize(vWorldNormal), normalize(uSunDir));
          float night = smoothstep(0.06, -0.22, ndl);
          float twilight = exp(-pow((ndl + 0.02) * 14.0, 2.0));
          vec3 col = mix(vec3(0.03, 0.08, 0.18), vec3(0.96, 0.62, 0.18), twilight * 0.55);
          float alpha = night * uVeilAlpha + twilight * 0.18;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    this.terminatorMesh = new THREE.Mesh(termGeo, this.terminatorMat);
    this.terminatorMesh.visible = false;
    this.globeGroup.add(this.terminatorMesh);

    // Subsolar point indicator ring
    this.subsolarMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.36, 32),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.subsolarMarker.visible = false;
    this.globeGroup.add(this.subsolarMarker);

    // Dedicated groups for 3D Pinpoint Challenge & Mercator True-Size 3D Overlay
    this.challengeOverlayGroup = new THREE.Group();
    this.globeGroup.add(this.challengeOverlayGroup);
    this.mercatorGlobeGroup = new THREE.Group();
    this.globeGroup.add(this.mercatorGlobeGroup);

    // Subtle procedural cloud layer (visible in Satellite mode for orbital realism)
    const cloudGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.012, 72, 72);
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      roughness: 0.95,
      metalness: 0.0
    });
    this.cloudMesh = new THREE.Mesh(cloudGeo, this.cloudMat);
    this.cloudMesh.visible = false;
    this.globeGroup.add(this.cloudMesh);

    // Atmospheric Fresnel Rim Glow with solar twilight scattering
    const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.055, 64, 64);
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(0x38bdf8) },
        uSunsetColor: { value: new THREE.Color(0xfb923c) },
        uSunDir: this.sunDirUniform
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uSunsetColor;
        uniform vec3 uSunDir;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vWorldNormal;
        void main() {
          float viewDot = dot(normalize(vNormal), normalize(vViewPos));
          float rim = pow(clamp(0.68 - viewDot, 0.0, 1.0), 2.85);
          float sunDot = dot(normalize(vWorldNormal), normalize(uSunDir));
          float twilight = exp(-pow((sunDot + 0.04) * 4.2, 2.0));
          float dayFactor = smoothstep(-0.35, 0.45, sunDot);
          vec3 col = mix(uColor * 0.48, uColor, dayFactor);
          col = mix(col, uSunsetColor, twilight * 0.42);
          gl_FragColor = vec4(col, rim * (0.42 + 0.44 * dayFactor + 0.18 * twilight));
        }
      `
    });
    this.atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    this.globeGroup.add(this.atmoMesh);

    // Observatory Satin Champagne Gold / Slate Gimbal Rings (follows camera azimuth to frame silhouette)
    this.ringsGroup = new THREE.Group();
    this.globeGroup.add(this.ringsGroup);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6c674,
      emissive: 0x6b5318,
      emissiveIntensity: 0.36,
      metalness: 0.42,
      roughness: 0.32,
      transparent: true,
      opacity: 0.72
    });
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x1e293b,
      emissiveIntensity: 0.22,
      metalness: 0.35,
      roughness: 0.42,
      transparent: true,
      opacity: 0.48
    });
    const limeEmissiveMat = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x4d7c0f,
      emissiveIntensity: 0.65,
      metalness: 0.3,
      roughness: 0.35
    });

    this.merRing = new THREE.Mesh(new THREE.TorusGeometry(11.15, 0.042, 16, 128), brassMat);
    this.ringsGroup.add(this.merRing);

    // Precision polar brass axis caps (North & South finials)
    const poleFinialGeo = new THREE.CylinderGeometry(0.065, 0.14, 1.25, 16);
    const northFinial = new THREE.Mesh(poleFinialGeo, brassMat);
    northFinial.position.set(0, 10.62, 0);
    this.ringsGroup.add(northFinial);
    const southFinial = new THREE.Mesh(poleFinialGeo, brassMat);
    southFinial.rotation.x = Math.PI;
    southFinial.position.set(0, -10.62, 0);
    this.ringsGroup.add(southFinial);

    this.eqRing = new THREE.Mesh(new THREE.TorusGeometry(10.65, 0.038, 12, 128), titaniumMat);
    this.eqRing.rotation.x = Math.PI / 2;
    this.ringsGroup.add(this.eqRing);

    const tickGeo = new THREE.BoxGeometry(0.055, 0.055, 0.3);
    for (let h = 0; h < 24; h++) {
      const ang = (h / 24) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, h % 6 === 0 ? limeEmissiveMat : brassMat);
      tick.position.set(Math.cos(ang) * 10.65, 0, Math.sin(ang) * 10.65);
      tick.rotation.y = -ang + Math.PI / 2;
      this.ringsGroup.add(tick);
    }

    this.globeOverlayGroup = new THREE.Group();
    this.globeGroup.add(this.globeOverlayGroup);
  }

  _buildDeskGroup() {
    this.deskGroup = new THREE.Group();
    this.deskGroup.visible = false;
    this.scene.add(this.deskGroup);

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(28.5, 0.8, 18.8),
      new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.65, metalness: 0.12 })
    );
    slab.position.set(0, -0.46, 0);
    slab.receiveShadow = true;
    this.deskGroup.add(slab);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(29.0, 0.3, 19.3),
      new THREE.MeshStandardMaterial({ color: 0xb48a28, roughness: 0.3, metalness: 0.82 })
    );
    trim.position.set(0, -0.68, 0);
    this.deskGroup.add(trim);

    // 1) Crisp 4K Equirectangular Unfolded Desk Poster (active for vector4k / satellite4k)
    const posterGeo = new THREE.PlaneGeometry(25.6, 12.8, 48, 24);
    posterGeo.rotateX(-Math.PI / 2);
    const pPos = posterGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const u = (pPos.getX(i) + 12.8) / 25.6;
      const v = (pPos.getZ(i) + 6.4) / 12.8;
      pPos.setY(i, 0.08 + Math.sin(u * Math.PI * 4) * 0.025 + Math.sin(v * Math.PI * 2) * 0.02);
    }
    posterGeo.computeVertexNormals();
    this.desk4kMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0 });
    this.desk4kMesh = new THREE.Mesh(posterGeo, this.desk4kMat);
    this.desk4kMesh.receiveShadow = true;
    this.deskGroup.add(this.desk4kMesh);

    const deskOverlayGroup = new THREE.Group();
    this.deskOverlayGroup = deskOverlayGroup;
    this.deskGroup.add(this.deskOverlayGroup);
    this.mercatorDeskGroup = new THREE.Group();
    this.deskGroup.add(this.mercatorDeskGroup);
  }

  _buildGlbGroup() {
    this.glbGroup = new THREE.Group();
    this.glbGroup.visible = false;
    this.scene.add(this.glbGroup);
    this.hasCustomGlb = false;
  }

  setTextures(pack) {
    this.textures = pack;
    if (this.disposed) return;

    this.earthMat.color.setHex(0xffffff);
    if (pack.bumpMap) this.earthMat.bumpMap = pack.bumpMap;
    if (pack.roughnessMap) this.earthMat.roughnessMap = pack.roughnessMap;
    if (pack.nightMap) this.nightShaderMat.uniforms.uNightMap.value = pack.nightMap;
    if (pack.cloudMap && this.cloudMat) {
      this.cloudMat.map = pack.cloudMap;
      this.cloudMat.alphaMap = pack.cloudMap;
      this.cloudMat.needsUpdate = true;
    }

    this._applyGlobeTextureStyle();
    if (this._rawMapItems.length > 0 && pack.paintedLabelIds) {
      this.setMapItems(this._rawMapItems, pack.paintedLabelIds);
    }
  }

  setTextureStyle(style) {
    this.texStyle = style;
    if (style === 'satellite4k' && this.textures && !this.textures.satellite4kMap && this.textures.ensureSatellitePack) {
      this.textures.ensureSatellitePack().then((pack) => {
        if (this.disposed || !this.textures) return;
        this.earthMat.bumpMap = pack.bumpMap;
        this.earthMat.roughnessMap = pack.roughnessMap;
        this.nightShaderMat.uniforms.uNightMap.value = pack.nightMap;
        if (pack.cloudMap && this.cloudMat) {
          this.cloudMat.map = pack.cloudMap;
          this.cloudMat.alphaMap = pack.cloudMap;
          this.cloudMat.needsUpdate = true;
        }
        this._applyGlobeTextureStyle();
      });
      return;
    }
    this._applyGlobeTextureStyle();
  }

  _applyGlobeTextureStyle() {
    if (!this.textures || this.disposed) return;
    const isSat = this.texStyle === 'satellite4k' && Boolean(this.textures.satellite4kMap);
    if (this.nightMesh) {
      this.nightMesh.visible = isSat;
    }
    if (this.cloudMesh) {
      this.cloudMesh.visible = isSat && Boolean(this.textures.cloudMap);
    }
    if (this.terminatorMesh) {
      this.terminatorMesh.visible = !isSat && this.showSeasonalTerminator && this.mode === 'globe';
    }
    if (this.subsolarMarker) {
      this.subsolarMarker.visible = this.showSeasonalTerminator && this.mode === 'globe' && !this.challengeMode;
    }
    const useClean = this.challengeMode;
    if (isSat) {
      this.earthMat.map = (useClean && this.textures.satelliteCleanMap) ? this.textures.satelliteCleanMap : this.textures.satellite4kMap;
      this.earthMat.bumpScale = 0.42;
      this.earthMat.roughness = 1.0;
      this.earthMat.metalness = 0.08;
      this.desk4kMat.map = this.textures.satellite4kMap;
      this.desk4kMesh.visible = true;
      if (this.mode === 'globe') {
        if (this.ambientLight) this.ambientLight.intensity = 0.65;
        if (this.hemiLight) this.hemiLight.intensity = 0.52;
        if (this.sunLight) this.sunLight.intensity = 2.3;
      }
    } else {
      // vector4k (default): bright balanced atlas lighting so dark hemisphere remains crisp & legible
      this.earthMat.map = (useClean && this.textures.vectorCleanMap) ? this.textures.vectorCleanMap : this.textures.vector4kMap;
      this.earthMat.bumpScale = 0.08;
      this.earthMat.roughness = 0.88;
      this.earthMat.metalness = 0.0;
      this.desk4kMat.map = this.textures.vector4kMap;
      this.desk4kMesh.visible = true;
      if (this.mode === 'globe') {
        if (this.ambientLight) this.ambientLight.intensity = 1.32;
        if (this.hemiLight) this.hemiLight.intensity = 0.85;
        if (this.sunLight) this.sunLight.intensity = 1.18;
      }
    }
    this.earthMat.needsUpdate = true;
    this.desk4kMat.needsUpdate = true;
    if (this.mode === 'desk3d') this._rebuildOverlays();
  }

  setMapItems(mapItems, paintedLabelIds = null) {
    if (!Array.isArray(mapItems)) return;
    this._rawMapItems = mapItems;
    const painted = paintedLabelIds instanceof Set ? paintedLabelIds : (this.textures?.paintedLabelIds || new Set());
    const tier1 = [];
    const tier2 = [];
    const tier3 = [];
    const pushNode = (arr, item, tier) => {
      const ll = resolveItemLatLon(item);
      arr.push({
        item,
        tier,
        surfNorm: latLonToVec3(ll.lat, ll.lon, 1, new THREE.Vector3()).normalize()
      });
    };

    for (const item of mapItems) {
      if (!item || !item.name || item.category === 'feature') continue;
      if (painted.has(item.id)) continue;
      if (item.category === 'country') {
        pushNode(tier1, item, 1);
      } else if (item.category === 'ocean' && !MAJOR_OCEAN_IDS.has(item.id)) {
        pushNode(tier1, item, 1);
      } else if ((item.category === 'city' || item.category === 'lake' || item.category === 'island' || item.category === 'landform') && !item.id.startsWith('cx_') && !item.id.startsWith('x_')) {
        pushNode(tier2, item, 2);
      } else if ((item.category === 'city' || item.category === 'lake' || item.category === 'island' || item.category === 'landform') && item.id.startsWith('cx_')) {
        pushNode(tier3, item, 3);
      }
    }
    // Keep countries & unbaked seas first, then core spots, then secondary landmarks capped for smooth FPS
    this.lodCandidates = tier1.concat(tier2.slice(0, 260), tier3.slice(0, 160)).slice(0, 650);
  }

  setChallengeMode(enabled) {
    this.challengeMode = Boolean(enabled);
    if (!this.challengeMode) {
      this.clearChallengeOverlay();
    }
    if (this.globeOverlayGroup) this.globeOverlayGroup.visible = !this.challengeMode;
    this._applyGlobeTextureStyle();
    this._updateScreenLabel();
  }

  clearChallengeOverlay() {
    if (this.challengeOverlayGroup) this._clearGroup(this.challengeOverlayGroup);
    this.challengePins = [];
    if (this._challengeBadgeEls) {
      for (const el of this._challengeBadgeEls) el.style.display = 'none';
    }
  }

  showChallengeResult({ guessLatLon, targetLatLon, targetFeature = null, guessFeature = null, guessLabel = '予想地点', targetLabel = '正解' }) {
    if (this.disposed || !this.challengeOverlayGroup) return;
    this.clearChallengeOverlay();

    const addPin = (ll, color, headColor) => {
      const n = latLonToVec3(ll.lat, ll.lon, 1, new THREE.Vector3()).normalize();
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.014, 0.76, 12),
        new THREE.MeshBasicMaterial({ color })
      );
      shaft.position.copy(n.clone().multiplyScalar(GLOBE_RADIUS + 0.38));
      shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      this.challengeOverlayGroup.add(shaft);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.155, 14, 14),
        new THREE.MeshBasicMaterial({ color: headColor })
      );
      orb.position.copy(n.clone().multiplyScalar(GLOBE_RADIUS + 0.78));
      this.challengeOverlayGroup.add(orb);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.16, 0.30, 32),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      ring.position.copy(n.clone().multiplyScalar(GLOBE_RADIUS + 0.06));
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      this.challengeOverlayGroup.add(ring);
      return n;
    };

    const gNorm = addPin(guessLatLon, 0x38bdf8, 0xe0f2fe);
    const tNorm = addPin(targetLatLon, 0xf43f5e, 0xffe4e6);

    const ang = Math.acos(clamp(gNorm.dot(tNorm), -1, 1));
    if (ang > 0.015) {
      const pts = [];
      const liftMax = clamp(ang * 2.2, 0.35, 3.6);
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const p = new THREE.Vector3().lerpVectors(gNorm, tNorm, t).normalize();
        p.multiplyScalar(GLOBE_RADIUS + 0.08 + Math.sin(t * Math.PI) * liftMax);
        pts.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      this.challengeOverlayGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(curve, 40, 0.052, 6, false),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.94 })
        )
      );
    }

    const addFeatureOutline = (feat, colorHex, opacity, radius, maxRings) => {
      if (!feat || !Array.isArray(feat.polygons)) return;
      const bMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity });
      const top = feat.polygons
        .map((rings) => rings[0])
        .filter((r) => r && r.pts && r.pts.length >= 4)
        .slice(0, maxRings);
      for (const outer of top) {
        const step = outer.pts.length > 120 ? Math.ceil(outer.pts.length / 120) : 1;
        const gPts = [];
        for (let i = 0; i < outer.pts.length; i += step) {
          gPts.push(latLonToVec3(outer.pts[i][1], outer.pts[i][0], GLOBE_RADIUS + 0.048, new THREE.Vector3()));
        }
        if (gPts.length >= 3) {
          const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gPts, true), Math.min(120, gPts.length * 2), radius, 4, true), bMat);
          m.userData.sharedMat = true;
          this.challengeOverlayGroup.add(m);
        }
      }
    };

    if (guessFeature) addFeatureOutline(guessFeature, 0x38bdf8, 0.78, 0.024, 5);
    if (targetFeature) {
      addFeatureOutline(targetFeature, 0x34d399, 0.95, 0.036, 8);
      addFeatureOutline(targetFeature, 0xfacc15, 0.92, 0.018, 6);
    }

    this.challengePins = [
      { worldAnchor: tNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.96), surfNorm: tNorm.clone(), label: `正解: ${targetLabel}`, kind: 'target' },
      { worldAnchor: gNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.96), surfNorm: gNorm.clone(), label: guessLabel, kind: 'guess' }
    ];

    // Fly camera to midpoint shifted slightly south so pins stay in uncovered viewport center
    const mid = gNorm.clone().add(tNorm);
    if (mid.lengthSq() < 1e-4) mid.copy(tNorm);
    mid.normalize();
    const midLL = vec3ToLatLon(mid);
    const dist = clamp(23.5 + ang * 9.5, 23.5, 39.0);
    this.flyLookAt.set(0, 0, 0);
    this.flyTargetPos = latLonToVec3(clamp(midLL.lat - 4, -68, 68), midLL.lon, dist, new THREE.Vector3());
    this._updateScreenLabel();
  }

  captureSnapshotCanvas() {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return null;
    try {
      this.renderer.render(this.scene, this.camera);
      return this.canvas;
    } catch (_) {
      return null;
    }
  }

  captureSnapshotDataUrl() {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return null;
    try {
      this.renderer.render(this.scene, this.camera);
      return this.canvas.toDataURL('image/png');
    } catch (_) {
      return null;
    }
  }

  setMercatorCompareOverlay({ enabled = false, lat = 0, lon = 138, rotDeg = 0, jpKmRings = null } = {}) {
    if (this.disposed || !this.mercatorGlobeGroup || !this.mercatorDeskGroup) return;
    this._clearGroup(this.mercatorGlobeGroup);
    this._clearGroup(this.mercatorDeskGroup);
    if (!enabled || !Array.isArray(jpKmRings) || jpKmRings.length === 0) {
      this.mercatorOverlayCfg = null;
      return;
    }
    this.mercatorOverlayCfg = { enabled, lat, lon, rotDeg };
    const rad = (rotDeg * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const KM_PER_DEG = 111.32;

    const gMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.96 });
    const dMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.96 });

    for (const ring of jpKmRings) {
      if (!ring || ring.length < 3) continue;
      const gPts = [];
      let dSeg = [];
      const flushDesk = () => {
        if (dSeg.length >= 2) {
          const dCurve = new THREE.CatmullRomCurve3(dSeg, false);
          const dm = new THREE.Mesh(new THREE.TubeGeometry(dCurve, Math.min(96, dSeg.length * 2), 0.045, 4, false), dMat);
          dm.userData.sharedMat = true;
          this.mercatorDeskGroup.add(dm);
        }
        dSeg = [];
      };
      for (let i = 0; i < ring.length; i++) {
        const [ex, ny] = ring[i];
        const rx = ex * cosR - ny * sinR;
        const ry = ex * sinR + ny * cosR;
        const pLat = clamp(lat + ry / KM_PER_DEG, -82, 82);
        const pLon = lon + rx / (KM_PER_DEG * Math.max(0.10, Math.cos((pLat * Math.PI) / 180)));
        gPts.push(latLonToVec3(pLat, pLon, GLOBE_RADIUS + 0.058, new THREE.Vector3()));
        const normLon = ((pLon + 180) % 360 + 360) % 360 - 180;
        const dx = (normLon / 180) * 12.8;
        const dz = (-pLat / 90) * 6.4;
        if (dSeg.length > 0 && Math.abs(dx - dSeg[dSeg.length - 1].x) > 10) flushDesk();
        dSeg.push(new THREE.Vector3(dx, 0.175, dz));
      }
      if (gPts.length >= 3) {
        const gm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gPts, true), Math.min(120, gPts.length * 2), 0.036, 4, true), gMat);
        gm.userData.sharedMat = true;
        this.mercatorGlobeGroup.add(gm);
      }
      flushDesk();
    }
  }

  setShowRings(show) {
    this.showRings = Boolean(show);
    if (this.ringsGroup) this.ringsGroup.visible = this.showRings;
  }

  setShowOverlayLines(show) {
    this.showOverlayLines = Boolean(show);
    this._rebuildOverlays();
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
    if (this.onAutoRotateChange) this.onAutoRotateChange(enabled);
  }

  setDeskRotateMode(enabled) {
    this.deskRotateMode = Boolean(enabled);
    if (this.mode === 'desk3d') {
      this._applyDeskControlMode();
    }
    if (this.onDeskControlModeChange) {
      this.onDeskControlModeChange(this.deskRotateMode);
    }
  }

  _applyDeskControlMode() {
    if (!this.controls) return;
    if (this.mode === 'desk3d') {
      this.controls.enablePan = true;
      this.controls.screenSpacePanning = false;
      this.controls.panSpeed = 1.05;
      this.controls.minDistance = 4.5;
      this.controls.maxDistance = 48;
      this.controls.minPolarAngle = 0.04;
      this.controls.maxPolarAngle = Math.PI * 0.44;
      if (this.deskRotateMode) {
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
        // Default on flat desk map: drag / 1-finger swipe moves the map cleanly in all directions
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
    } else {
      this.controls.enablePan = false;
      this.controls.screenSpacePanning = true;
      this.controls.minDistance = 11.4;
      this.controls.maxDistance = 52;
      this.controls.minPolarAngle = 0.01;
      this.controls.maxPolarAngle = Math.PI - 0.01;
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
      };
      this.controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN
      };
    }
  }

  setStageMode(mode) {
    if (mode !== 'globe' && mode !== 'desk3d') return;
    const changed = this.mode !== mode;
    this.mode = mode;

    this.globeGroup.visible = mode === 'globe' && !this.showGlb;
    this.glbGroup.visible = mode === 'globe' && this.showGlb && this.hasCustomGlb;
    this.deskGroup.visible = mode === 'desk3d';

    this._applyDeskControlMode();

    if (mode === 'desk3d') {
      this.deskStudioLight.visible = true;
      this.ambientLight.intensity = 1.32;
      this.sunLight.position.set(10, 24, 14);
      if (this.terminatorMesh) this.terminatorMesh.visible = false;
      if (this.subsolarMarker) this.subsolarMarker.visible = false;
      if (changed) {
        if (this.selectedItem) {
          this._flyToDeskItem(this.selectedItem, true);
        } else {
          this.resetDeskOverview();
        }
      }
    } else {
      this.deskStudioLight.visible = false;
      const isSat = this.texStyle === 'satellite4k' && Boolean(this.textures?.satellite4kMap);
      this.ambientLight.intensity = isSat ? 0.65 : 1.32;
      if (this.hemiLight) this.hemiLight.intensity = isSat ? 0.52 : 0.85;
      if (this.sunLight) this.sunLight.intensity = isSat ? 2.3 : 1.18;
      this.setJstHours(this.jstHours);
      if (changed && this.selectedItem) {
        this.flyToItem(this.selectedItem, false);
      } else if (changed) {
        this.flyLookAt.set(0, 0, 0);
        this.flyTargetPos = latLonToVec3(26, 136, 28.5, new THREE.Vector3());
      }
    }
    this._rebuildOverlays();
  }

  setActive(active) {
    this.active = active;
    if (active) this.resize();
  }

  setJstHours(jstHours, declinationDeg = null) {
    this.jstHours = jstHours;
    if (declinationDeg !== null) {
      this.solarDeclinationDeg = declinationDeg;
      this.showSeasonalTerminator = true;
    } else if (this.solarDeclinationDeg === null) {
      this.showSeasonalTerminator = false;
    }
    if (this.disposed) return;
    const utcHours = ((jstHours - 9) % 24 + 24) % 24;
    const sunLon = (12 - utcHours) * 15;
    const sunLat = typeof this.solarDeclinationDeg === 'number' ? this.solarDeclinationDeg : 15;
    const v = latLonToVec3(sunLat, sunLon, 34, new THREE.Vector3());
    if (this.mode !== 'desk3d') {
      this.sunLight.position.copy(v);
    }
    this.sunDirUniform.value.copy(v).normalize();
    if (this.terminatorMesh) {
      const isSat = this.texStyle === 'satellite4k' && Boolean(this.textures?.satellite4kMap);
      this.terminatorMesh.visible = !isSat && this.showSeasonalTerminator;
    }
    if (this.subsolarMarker) {
      const sn = v.clone().normalize();
      this.subsolarMarker.position.copy(sn.multiplyScalar(GLOBE_RADIUS + 0.08));
      this.subsolarMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.clone().normalize());
      this.subsolarMarker.visible = this.showSeasonalTerminator && this.mode === 'globe' && !this.challengeMode;
    }
  }

  updateSelection({ selectedItem, selectedFeature = null, selectedEnvelope = null, originItem = null, antipodeMode = false, contextAnchorItem = null, relatedPins = [], filteredItems, showSubPins = false, compassOrigin, shouldFly = true }) {
    this.selectedItem = selectedItem || null;
    this.selectedFeature = selectedFeature || null;
    this.selectedEnvelope = selectedEnvelope || null;
    this.originItem = originItem || null;
    this.antipodeMode = Boolean(antipodeMode && selectedItem);
    this.antipodeLatLon = null;
    this.contextAnchorItem = contextAnchorItem || selectedItem || null;
    this.relatedPins = Array.isArray(relatedPins) ? relatedPins : [];
    this.filteredItems = filteredItems || [];
    this.showSubPins = Boolean(showSubPins);
    this.compassOrigin = compassOrigin || 'tokyo';
    this._rebuildOverlays();
    if (shouldFly && this.antipodeMode && this.antipodeLatLon && this.mode === 'globe') {
      this.flyToLatLon(this.antipodeLatLon.lat, this.antipodeLatLon.lon);
    } else if (shouldFly && this.selectedItem && this.mode === 'globe') {
      this.flyToItem(this.selectedItem, {
        gentle: false,
        spanDeg: this.selectedEnvelope?.spanDeg ?? null
      });
    } else if (shouldFly && this.selectedItem && this.mode === 'desk3d') {
      this._flyToDeskItem(this.selectedItem);
    } else if (shouldFly && !this.selectedItem) {
      this.resetWorldOverview();
    }
  }

  /**
   * Pulls the camera smoothly back to show the full world overview in whichever stage mode is active.
   */
  resetWorldOverview() {
    if (this.disposed) return;
    if (this.mode === 'desk3d') {
      this.resetDeskOverview();
      return;
    }
    const aspect = this.camera ? this.camera.aspect : 1.5;
    const dist = aspect < 1.15 ? 36.5 : 30.0;
    let lat = 24;
    let lon = 138;
    if (this.camera && this.camera.position.lengthSq() > 1) {
      const curGeo = vec3ToLatLon(this.camera.position);
      lat = clamp(curGeo.lat * 0.4 + 14, -45, 55);
      lon = curGeo.lon;
    }
    this.flyLookAt.set(0, 0, 0);
    this.flyTargetPos = latLonToVec3(lat, lon, dist, new THREE.Vector3());
  }

  flyToItem(item, gentleOrOpts = false) {
    if (!item || this.disposed) return;
    if (this.autoRotate) this.setAutoRotate(false);
    const opts = typeof gentleOrOpts === 'object' && gentleOrOpts !== null
      ? gentleOrOpts
      : { gentle: Boolean(gentleOrOpts), spanDeg: null };
    const gentle = Boolean(opts.gentle);
    const spanDeg = typeof opts.spanDeg === 'number' ? opts.spanDeg : (this.selectedEnvelope?.spanDeg ?? null);
    const { lat, lon } = resolveItemLatLon(item);
    const aspect = this.camera ? this.camera.aspect : 1.5;
    const isNarrow = aspect < 1.15;
    let dist;
    if (item.category === 'city' || item.category === 'lake') {
      dist = isNarrow ? 25.0 : 21.0;
    } else if (typeof spanDeg === 'number' && spanDeg > 0) {
      if (spanDeg < 14) dist = isNarrow ? 25.5 : 21.2;
      else if (spanDeg < 34) dist = isNarrow ? 28.0 : 23.5;
      else dist = isNarrow ? 33.2 : 27.6;
    } else {
      dist = isNarrow ? 30.5 : 25.5;
    }
    if (gentle) dist += 3.0;
    dist = clamp(dist, this.controls.minDistance, this.controls.maxDistance);
    const target = latLonToVec3(clamp(lat * 0.88, -70, 70), lon, dist, new THREE.Vector3());
    this.flyLookAt.set(0, 0, 0);
    this.flyTargetPos = target;
  }

  zoomByFactor(factor) {
    if (this.disposed || !this.camera || !this.controls) return;
    if (this.autoRotate) this.setAutoRotate(false);
    const target = this.controls.target.clone();
    const offset = this.camera.position.clone().sub(target);
    const curDist = offset.length() || 24;
    const nextDist = clamp(curDist * factor, this.controls.minDistance, this.controls.maxDistance);
    offset.setLength(nextDist);
    this.flyLookAt.copy(target);
    this.flyTargetPos = target.add(offset);
  }

  flyToLatLon(lat, lon) {
    if (this.disposed) return;
    if (this.mode !== 'globe') this.setStageMode('globe');
    if (this.autoRotate) this.setAutoRotate(false);
    const aspect = this.camera ? this.camera.aspect : 1.5;
    const dist = this.antipodeMode ? (aspect < 1.15 ? 35.0 : 30.5) : (aspect < 1.15 ? 30.0 : 24.0);
    this.flyLookAt.set(0, 0, 0);
    this.flyTargetPos = latLonToVec3(clamp(lat * 0.88, -70, 70), lon, dist, new THREE.Vector3());
  }

  resetDeskOverview() {
    if (this.disposed) return;
    const aspect = this.camera ? this.camera.aspect : 1.5;
    const vFovRad = ((this.camera ? this.camera.fov : 42) * Math.PI) / 180;
    const hTan = Math.tan(vFovRad / 2) * Math.max(aspect, 0.7);
    const camH = clamp(Math.max(25.8 / (2 * hTan), 13.6 / (2 * Math.tan(vFovRad / 2)), 16.5), 16.0, 38.0);
    this.flyLookAt.set(0, 0.1, 0.15);
    this.flyTargetPos = new THREE.Vector3(0, camH, camH * 0.18);
  }

  resetDeskTopDown() {
    if (this.disposed || this.mode !== 'desk3d') return;
    const curTarget = this.controls.target.clone();
    const curDist = clamp(this.camera.position.distanceTo(curTarget), 10, 42);
    this.flyLookAt.set(curTarget.x, 0.1, curTarget.z);
    this.flyTargetPos = new THREE.Vector3(curTarget.x, curDist, curTarget.z + 0.8);
  }

  _flyToDeskItem(item, immediateSnap = false) {
    if (!item || this.disposed) return;
    const geom = classifyItemGeometry(item);
    const originCoords = { lat: 35.69, lon: 139.69 };
    const dOrig = this._deskCoordsForItem(originCoords);
    const dSel = this._deskCoordsForItem(item);
    const selGeo = resolveItemLatLon(item);
    const distKm = haversineKm(originCoords.lat, originCoords.lon, selGeo.lat, selGeo.lon);

    const aspect = this.camera ? this.camera.aspect : 1.5;
    const vFovRad = ((this.camera ? this.camera.fov : 42) * Math.PI) / 180;
    const vTan = Math.tan(vFovRad / 2);
    const hTan = vTan * Math.max(aspect, 0.68);

    let targetLookAt;
    let targetCamPos;

    if (geom.kind === 'line') {
      // Reference lines span across the globe; pull back to show the full world sheet
      const camH = clamp(Math.max(27.5 / (2 * hTan), 15.5 / (2 * vTan), 21.0), 19.0, 44.0);
      targetLookAt = new THREE.Vector3(0, 0.12, 0);
      targetCamPos = new THREE.Vector3(0, camH, camH * 0.25);
    } else if (distKm <= 220 && item.category !== 'ocean') {
      // Japan / Tokyo selected: show wide view framing Japan and surrounding world
      const camH = clamp(Math.max(24.0 / (2 * hTan), 14.0 / (2 * vTan), 18.0), 17.0, 40.0);
      targetLookAt = new THREE.Vector3(clamp(dOrig.x * 0.35, -6, 6), 0.12, dOrig.z * 0.4);
      targetCamPos = new THREE.Vector3(targetLookAt.x, camH, targetLookAt.z + camH * 0.26);
    } else {
      // Wide framing showing BOTH Japan (origin) and the selected country/city/area together
      const midX = (dOrig.x + dSel.x) * 0.5;
      const midZ = (dOrig.z + dSel.z) * 0.5;
      const areaPad = geom.kind === 'area' ? (geom.size === 'major' ? 5.5 : 2.5) : 0;
      const spanX = Math.max(7.5, Math.abs(dOrig.x - dSel.x) * 1.38 + 3.6 + areaPad);
      const spanZ = Math.max(5.5, Math.abs(dOrig.z - dSel.z) * 1.48 + 3.2 + areaPad);
      const hForX = spanX / (2 * hTan);
      const hForZ = spanZ / (2 * vTan);
      const camH = clamp(Math.max(hForX, hForZ, 12.5), 12.5, 44.0);
      targetLookAt = new THREE.Vector3(clamp(midX, -10.5, 10.5), 0.12, clamp(midZ, -5.5, 5.5));
      targetCamPos = new THREE.Vector3(targetLookAt.x, camH, targetLookAt.z + camH * 0.26);
    }

    if (immediateSnap) {
      this.flyTargetPos = null;
      this.controls.target.copy(targetLookAt);
      this.camera.position.copy(targetCamPos);
      this.controls.update();

    if (this.mode === 'globe') {
      // Scale drag sensitivity smoothly with zoom distance so close-up reading feels precise
      const camDist = this.camera.position.length();
      this.controls.rotateSpeed = clamp((camDist - 10.6) / 24, 0.20, 0.72);
      // Keep the champagne-gold meridian bezel framing the globe silhouette instead of slicing across the front country
      if (this.merRing) {
        this.merRing.rotation.y = Math.atan2(this.camera.position.x, this.camera.position.z);
      }
    }
    } else {
      this.flyLookAt.copy(targetLookAt);
      this.flyTargetPos = targetCamPos;
    }
  }

  _deskCoordsForItem(item) {
    // 4K Unfolded Equirectangular Desk Poster (25.6 x 12.8)
    const { lat, lon } = resolveItemLatLon(item);
    const x = (lon / 180) * 12.8;
    const z = -(lat / 90) * 6.4;
    return new THREE.Vector3(x, 0.14, z);
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const ch = group.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material && !ch.userData.sharedMat) {
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
        else ch.material.dispose();
      }
    }
  }

  _addGlobeLatLine(latDeg, color, tubeRadius = 0.055) {
    const r = (GLOBE_RADIUS + 0.07) * Math.cos((latDeg * Math.PI) / 180);
    const y = (GLOBE_RADIUS + 0.07) * Math.sin((latDeg * Math.PI) / 180);
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(r, tubeRadius, 12, 128),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 })
    );
    torus.rotation.x = Math.PI / 2;
    torus.position.y = y;
    this.globeOverlayGroup.add(torus);
  }

  _addGlobeLonLine(lonDeg, color, tubeRadius = 0.055) {
    const pts = [];
    for (let lat = -88; lat <= 88; lat += 4) {
      pts.push(latLonToVec3(lat, lonDeg, GLOBE_RADIUS + 0.07, new THREE.Vector3()));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, tubeRadius, 8, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 })
    );
    this.globeOverlayGroup.add(mesh);
  }

  _addDeskLineSegment(x1, z1, x2, z2, color, radius = 0.055) {
    const curve = new THREE.LineCurve3(new THREE.Vector3(x1, 0.16, z1), new THREE.Vector3(x2, 0.16, z2));
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 12, radius, 8, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 })
    );
    this.deskOverlayGroup.add(mesh);
  }

  _drawLineFeature(lineId) {
    if (lineId === 'feat_equator') {
      this._addGlobeLatLine(0, 0xef4444, 0.072);
      this._addDeskLineSegment(-12.8, 0, 12.8, 0, 0xef4444, 0.075);
    } else if (lineId === 'feat_prime_meridian') {
      this._addGlobeLonLine(0, 0xfacc15, 0.065);
      this._addDeskLineSegment(0, -6.4, 0, 6.4, 0xfacc15, 0.07);
    } else if (lineId === 'feat_jst_meridian') {
      this._addGlobeLonLine(135, 0x0ea5e9, 0.065);
      const x135 = (135 / 180) * 12.8;
      this._addDeskLineSegment(x135, -6.4, x135, 6.4, 0x0ea5e9, 0.07);
    } else if (lineId === 'feat_dateline') {
      this._addGlobeLonLine(180, 0xa78bfa, 0.065);
      this._addDeskLineSegment(-12.8, -6.4, -12.8, 6.4, 0xa78bfa, 0.07);
      this._addDeskLineSegment(12.8, -6.4, 12.8, 6.4, 0xa78bfa, 0.07);
    } else if (lineId === 'feat_tropics') {
      this._addGlobeLatLine(23.43, 0xf59e0b, 0.055);
      this._addGlobeLatLine(-23.43, 0xf59e0b, 0.055);
      const zT = (23.43 / 90) * 6.4;
      this._addDeskLineSegment(-12.8, -zT, 12.8, -zT, 0xf59e0b, 0.06);
      this._addDeskLineSegment(-12.8, zT, 12.8, zT, 0xf59e0b, 0.06);
    } else if (lineId === 'feat_clocks') {
      for (let lon = -165; lon <= 180; lon += 15) {
        const col = lon === 0 ? 0xfacc15 : lon === 135 ? 0x0ea5e9 : 0x38bdf8;
        this._addGlobeLonLine(lon, col, lon === 0 || lon === 135 ? 0.055 : 0.028);
        const lx = (lon / 180) * 12.8;
        this._addDeskLineSegment(lx, -6.4, lx, 6.4, col, lon === 0 || lon === 135 ? 0.06 : 0.028);
      }
    }
  }

  _drawGlobeAreaPatch(lat, lon, radiusDeg, color) {
    const thetaMax = clamp((radiusDeg * Math.PI) / 180, 0.05, 0.55);
    const capGeo = new THREE.SphereGeometry(GLOBE_RADIUS + 0.055, 36, 16, 0, Math.PI * 2, 0, thetaMax);
    const capMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const capMesh = new THREE.Mesh(capGeo, capMat);
    const surfNorm = latLonToVec3(lat, lon, 1, new THREE.Vector3()).normalize();
    capMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), surfNorm);
    this.globeOverlayGroup.add(capMesh);

    const ringR = (GLOBE_RADIUS + 0.07) * Math.sin(thetaMax);
    const ringDist = (GLOBE_RADIUS + 0.07) * Math.cos(thetaMax);
    const ringGeo = new THREE.RingGeometry(Math.max(0.1, ringR - 0.14), ringR, 48);
    const ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ringMesh.position.copy(surfNorm.clone().multiplyScalar(ringDist));
    ringMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), surfNorm);
    this.globeOverlayGroup.add(ringMesh);
  }

  _drawDeskAreaPatch(dp, radiusDeg, color) {
    const rDesk = clamp((radiusDeg / 180) * 12.8, 0.55, 4.4);
    const fillMesh = new THREE.Mesh(
      new THREE.CircleGeometry(rDesk, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
    );
    fillMesh.rotation.x = -Math.PI / 2;
    fillMesh.position.set(dp.x, 0.13, dp.z);
    this.deskOverlayGroup.add(fillMesh);

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.2, rDesk - 0.14), rDesk, 48),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(dp.x, 0.14, dp.z);
    this.deskOverlayGroup.add(ringMesh);
  }

  _addDashedConnectionGlobe(fromLatLon, toLatLon, color = 0xfef08a) {
    const startNorm = latLonToVec3(fromLatLon.lat, fromLatLon.lon, 1, new THREE.Vector3()).normalize();
    const endNorm = latLonToVec3(toLatLon.lat, toLatLon.lon, 1, new THREE.Vector3()).normalize();
    const angle = Math.acos(clamp(startNorm.dot(endNorm), -1, 1));
    if (angle < 0.008) return;
    const steps = 28;
    const pts = [];
    const peakLift = clamp(angle * 1.15, 0.14, 1.35);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = new THREE.Vector3().lerpVectors(startNorm, endNorm, t);
      if (p.lengthSq() < 1e-6) p.set(0, 1, 0);
      p.normalize();
      const elev = Math.sin(t * Math.PI) * peakLift;
      p.multiplyScalar(GLOBE_RADIUS + 0.08 + elev);
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineDashedMaterial({
      color,
      dashSize: 0.24,
      gapSize: 0.16,
      transparent: true,
      opacity: 0.72
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    this.globeOverlayGroup.add(line);
  }

  _addDashedConnectionDesk(dFrom, dTo, color = 0xf59e0b) {
    const span = dFrom.distanceTo(dTo);
    if (span < 0.08) return;
    const mid = new THREE.Vector3().lerpVectors(dFrom, dTo, 0.5);
    mid.y += clamp(span * 0.08, 0.18, 0.85);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(dFrom.x, dFrom.y + 0.04, dFrom.z),
      mid,
      new THREE.Vector3(dTo.x, dTo.y + 0.04, dTo.z)
    );
    const pts = curve.getPoints(24);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineDashedMaterial({
      color,
      dashSize: 0.22,
      gapSize: 0.14,
      transparent: true,
      opacity: 0.78
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    this.deskOverlayGroup.add(line);
  }

  _createFlightPlaneMesh(scale = 1) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.08 * scale, 0.34 * scale, 8), mat);
    body.rotation.x = Math.PI / 2;
    grp.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.38 * scale, 0.025 * scale, 0.1 * scale), mat);
    wing.position.set(0, 0, -0.02 * scale);
    grp.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16 * scale, 0.02 * scale, 0.06 * scale), mat);
    tail.position.set(0, 0, -0.14 * scale);
    grp.add(tail);
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.14 * scale, 10, 10), glowMat);
    aura.position.set(0, 0, -0.05 * scale);
    grp.add(aura);
    return grp;
  }

  _drawSelectedCountryBorders(feat) {
    if (!feat || !Array.isArray(feat.polygons)) return;
    const globeMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.96
    });
    const deskMat = new THREE.MeshBasicMaterial({
      color: 0xd97706,
      transparent: true,
      opacity: 0.95
    });

    // Prioritize top 10 largest polygons by bounding box so TubeGeometry stays crisp and fast even for Canada/Indonesia
    const ranked = feat.polygons
      .map((rings) => {
        const outer = rings[0];
        if (!outer || !outer.pts || outer.pts.length < 4) return null;
        let minLat = 90;
        let maxLat = -90;
        for (let i = 0; i < outer.pts.length; i++) {
          const py = outer.pts[i][1];
          if (py < minLat) minLat = py;
          if (py > maxLat) maxLat = py;
        }
        const span = Math.max(outer.maxLon - outer.minLon, maxLat - minLat);
        return { outer, areaProxy: (outer.maxLon - outer.minLon) * (maxLat - minLat), span };
      })
      .filter(Boolean)
      .sort((a, b) => b.areaProxy - a.areaProxy)
      .slice(0, 10);

    const maxSpan = ranked[0]?.span || 20;
    const tubeRadius = clamp(maxSpan * 0.0009 + 0.016, 0.018, 0.032);
    const deskRadius = clamp(maxSpan * 0.0007 + 0.014, 0.016, 0.028);

    for (const { outer } of ranked) {
      const pts = outer.pts;
      const step = pts.length > 140 ? Math.ceil(pts.length / 140) : 1;
      const gPts = [];
      let dSeg = [];
      const flushDeskSeg = () => {
        if (dSeg.length >= 2) {
          const dCurve = new THREE.CatmullRomCurve3(dSeg, false);
          const dSegs = Math.min(96, Math.max(8, dSeg.length * 2));
          const dm = new THREE.Mesh(new THREE.TubeGeometry(dCurve, dSegs, deskRadius, 4, false), deskMat);
          dm.userData.sharedMat = true;
          this.deskOverlayGroup.add(dm);
        }
        dSeg = [];
      };
      for (let i = 0; i < pts.length; i += step) {
        const [lon, lat] = pts[i];
        const gp = latLonToVec3(lat, lon, GLOBE_RADIUS + 0.042, new THREE.Vector3());
        if (gPts.length === 0 || gPts[gPts.length - 1].distanceToSquared(gp) > 0.0004) {
          gPts.push(gp);
        }
        const normLon = ((lon + 180) % 360 + 360) % 360 - 180;
        const dx = (normLon / 180) * 12.8;
        const dz = (-lat / 90) * 6.4;
        if (dSeg.length > 0 && Math.abs(dx - dSeg[dSeg.length - 1].x) > 10) {
          flushDeskSeg();
        }
        dSeg.push(new THREE.Vector3(dx, 0.145, dz));
      }
      if (gPts.length >= 3) {
        const curve = new THREE.CatmullRomCurve3(gPts, true);
        const segs = Math.min(180, Math.max(24, gPts.length * 2));
        const gm = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, tubeRadius, 4, true), globeMat);
        gm.userData.sharedMat = true;
        this.globeOverlayGroup.add(gm);
      }
      flushDeskSeg();
    }
  }

  _drawAntipodeTunnel(selGeo, antiGeo) {
    const pA = latLonToVec3(selGeo.lat, selGeo.lon, GLOBE_RADIUS + 0.12, new THREE.Vector3());
    const pB = latLonToVec3(antiGeo.lat, antiGeo.lon, GLOBE_RADIUS + 0.12, new THREE.Vector3());
    // Quiet Luxury Observatory colors: champagne gold core line + astronomical teal marker
    const coreLineGeo = new THREE.BufferGeometry().setFromPoints([pA, new THREE.Vector3(0, 0, 0), pB]);
    const coreLineMat = new THREE.LineDashedMaterial({
      color: 0xf59e0b,
      dashSize: 0.45,
      gapSize: 0.26,
      transparent: true,
      opacity: 0.85,
      depthTest: false
    });
    const coreLine = new THREE.Line(coreLineGeo, coreLineMat);
    coreLine.computeLineDistances();
    this.globeOverlayGroup.add(coreLine);

    const antiNorm = pB.clone().normalize();
    const antiPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.016, 0.72, 12),
      new THREE.MeshBasicMaterial({ color: 0x0d9488 })
    );
    antiPin.position.copy(antiNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.36));
    antiPin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), antiNorm);
    this.globeOverlayGroup.add(antiPin);

    const antiOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    antiOrb.position.copy(antiNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.74));
    this.globeOverlayGroup.add(antiOrb);

    const antiRing = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.36, 36),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92
      })
    );
    antiRing.position.copy(antiNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.08));
    antiRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), antiNorm);
    this.globeOverlayGroup.add(antiRing);
  }

  _rebuildOverlays() {
    if (this.disposed) return;
    this._clearGroup(this.globeOverlayGroup);
    this._clearGroup(this.deskOverlayGroup);
    this.flightCurve = null;
    this.flightPulseMesh = null;
    this.deskFlightCurve = null;
    this.deskPulseMesh = null;

    if (!this.selectedItem) {
      if (this.hudEl) {
        this.hudEl.textContent = '世界全体';
      }
      this._updateScreenLabel();
      return;
    }

    const sel = this.selectedItem;
    const selGeo = resolveItemLatLon(sel);
    const selGeom = classifyItemGeometry(sel);
    const isBroadArea = selGeom.kind === 'area' || selGeom.kind === 'line';

    // Origin point: custom selected originItem or default Japan (Tokyo)
    const originCoords = this.originItem
      ? (() => {
          const og = resolveItemLatLon(this.originItem);
          return { ...og, name: this.originItem.name };
        })()
      : { sheet: 'right', x: 88.8, y: 45.2, lat: 35.69, lon: 139.69, name: '日本（東京）' };
    const origGeo = { lat: originCoords.lat, lon: originCoords.lon };
    const distKm = Math.round(haversineKm(origGeo.lat, origGeo.lon, selGeo.lat, selGeo.lon));

    // Highlight selected country's 3D vector border cleanly on globe & desk
    if (this.selectedFeature && sel.category === 'country') {
      this._drawSelectedCountryBorders(this.selectedFeature);
    }

    // Draw Earth-piercing Antipode tunnel & portal marker when active
    if (this.antipodeMode && !isBroadArea) {
      const antiGeo = getAntipode(selGeo.lat, selGeo.lon);
      this.antipodeLatLon = antiGeo;
      this._drawAntipodeTunnel(selGeo, antiGeo);
    }

    // Draw subtle category-colored base dots & dashed relational lines for relatedPins
    const anchor = this.contextAnchorItem || sel;
    const anchorGeo = resolveItemLatLon(anchor);
    const dAnchorPos = this._deskCoordsForItem(anchor);
    const relatedIds = new Set();

    if (this.relatedPins.length > 0) {
      const baseDotGeo = new THREE.SphereGeometry(0.068, 10, 10);
      for (const rel of this.relatedPins) {
        if (!rel || rel.id === sel.id) continue;
        relatedIds.add(rel.id);
        const rGeo = resolveItemLatLon(rel);
        const roleMeta = classifyPinRole(rel);
        const relPos = latLonToVec3(rGeo.lat, rGeo.lon, GLOBE_RADIUS + 0.08, new THREE.Vector3());
        const dotMat = new THREE.MeshBasicMaterial({ color: roleMeta.hex });
        const relDot = new THREE.Mesh(baseDotGeo, dotMat);
        relDot.position.copy(relPos);
        this.globeOverlayGroup.add(relDot);

        const dRel = this._deskCoordsForItem(rel);
        const dDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.062, 10, 10),
          new THREE.MeshBasicMaterial({ color: roleMeta.hex })
        );
        dDot.position.set(dRel.x, dRel.y + 0.05, dRel.z);
        this.deskOverlayGroup.add(dDot);

        if (this.showOverlayLines && rel.id !== anchor.id) {
          this._addDashedConnectionGlobe(anchorGeo, rGeo, 0xfef08a);
          this._addDashedConnectionDesk(dAnchorPos, dRel, 0xf59e0b);
        }
      }
      baseDotGeo.dispose();
    }

    // Subtle terrain dots when filtering/theming/nearby search is active (without cluttering view)
    if (this.showSubPins && this.filteredItems.length > 1) {
      const maxPins = 60;
      const step = this.filteredItems.length > maxPins ? Math.ceil(this.filteredItems.length / maxPins) : 1;
      const subDotGeo = new THREE.SphereGeometry(0.075, 8, 8);
      for (let idx = 0; idx < this.filteredItems.length; idx += step) {
        const item = this.filteredItems[idx];
        if (item.id === sel.id || relatedIds.has(item.id)) continue;
        const gKind = classifyItemGeometry(item).kind;
        if (gKind === 'line') continue;
        const { lat, lon } = resolveItemLatLon(item);
        const roleMeta = classifyPinRole(item);
        const pos = latLonToVec3(lat, lon, GLOBE_RADIUS + 0.08, new THREE.Vector3());
        const m = new THREE.Mesh(subDotGeo, new THREE.MeshBasicMaterial({ color: roleMeta.hex }));
        m.position.copy(pos);
        this.globeOverlayGroup.add(m);

        const dp = this._deskCoordsForItem(item);
        const dm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8),
          new THREE.MeshBasicMaterial({ color: roleMeta.hex })
        );
        dm.position.set(dp.x, dp.y + 0.08, dp.z);
        this.deskOverlayGroup.add(dm);
      }
      subDotGeo.dispose();
    }

    const selPos = latLonToVec3(selGeo.lat, selGeo.lon, GLOBE_RADIUS, new THREE.Vector3());
    const selNorm = selPos.clone().normalize();
    const dSelPos = this._deskCoordsForItem(sel);

    if (selGeom.kind === 'line') {
      this._drawLineFeature(selGeom.lineId);
    } else if (selGeom.kind === 'area') {
      const areaColor = sel.category === 'ocean' ? 0x06b6d4 : 0x10b981;
      this._drawGlobeAreaPatch(selGeo.lat, selGeo.lon, selGeom.radiusDeg, areaColor);
      this._drawDeskAreaPatch(dSelPos, selGeom.radiusDeg, areaColor);
    } else {
      // Precision-tip slender 3D Pin (narrow bottom tip lands right on exact coordinates)
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.014, 0.62, 12),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.95 })
      );
      pillar.position.copy(selNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.31));
      pillar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), selNorm);
      this.globeOverlayGroup.add(pillar);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.115, 14, 14),
        new THREE.MeshBasicMaterial({ color: 0xffe4e6 })
      );
      orb.position.copy(selNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.64));
      this.globeOverlayGroup.add(orb);

      const haloRing = new THREE.Mesh(
        new THREE.RingGeometry(0.15, 0.25, 32),
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92
        })
      );
      haloRing.position.copy(selNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.07));
      haloRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), selNorm);
      this.globeOverlayGroup.add(haloRing);

      // Desk precision-tip 3D pin
      const dPin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.015, 0.56, 12),
        new THREE.MeshBasicMaterial({ color: 0xe11d48 })
      );
      dPin.position.set(dSelPos.x, dSelPos.y + 0.28, dSelPos.z);
      this.deskOverlayGroup.add(dPin);

      const dHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.115, 14, 14),
        new THREE.MeshBasicMaterial({ color: 0xffe4e6 })
      );
      dHead.position.set(dSelPos.x, dSelPos.y + 0.58, dSelPos.z);
      this.deskOverlayGroup.add(dHead);

      const dHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.14, 0.23, 28),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      dHalo.rotation.x = -Math.PI / 2;
      dHalo.position.set(dSelPos.x, dSelPos.y + 0.03, dSelPos.z);
      this.deskOverlayGroup.add(dHalo);
    }

    // Origin marker on globe & desk when showing another destination
    if (distKm > 180) {
      const origNorm = latLonToVec3(origGeo.lat, origGeo.lon, 1, new THREE.Vector3()).normalize();
      const gOrigPin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.012, 0.46, 10),
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      gOrigPin.position.copy(origNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.23));
      gOrigPin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), origNorm);
      this.globeOverlayGroup.add(gOrigPin);

      const gOrigHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xa7f3d0 })
      );
      gOrigHead.position.copy(origNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.48));
      this.globeOverlayGroup.add(gOrigHead);

      const dOrigPos = this._deskCoordsForItem(originCoords);
      const jPin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.012, 0.44, 10),
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      jPin.position.set(dOrigPos.x, dOrigPos.y + 0.22, dOrigPos.z);
      this.deskOverlayGroup.add(jPin);

      const jHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xd1fae5 })
      );
      jHead.position.set(dOrigPos.x, dOrigPos.y + 0.46, dOrigPos.z);
      this.deskOverlayGroup.add(jHead);
    }

    // Flight Arc from Origin to selected point (or non-line point)
    if (this.showOverlayLines && !isBroadArea && distKm > 180) {
      const startVec = latLonToVec3(origGeo.lat, origGeo.lon, GLOBE_RADIUS + 0.08, new THREE.Vector3());
      const endVec = selPos.clone().normalize().multiplyScalar(GLOBE_RADIUS + 0.08);
      const arcPts = [];
      const arcSteps = 56;
      const peakLift = clamp((distKm / 20000) * 5.2, 0.8, 5.5);
      for (let i = 0; i <= arcSteps; i++) {
        const t = i / arcSteps;
        const p = new THREE.Vector3().lerpVectors(startVec, endVec, t).normalize();
        const elev = Math.sin(t * Math.PI) * peakLift;
        p.multiplyScalar(GLOBE_RADIUS + 0.08 + elev);
        arcPts.push(p);
      }
      this.flightCurve = new THREE.CatmullRomCurve3(arcPts);
      this.globeOverlayGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(this.flightCurve, 56, 0.05, 8, false),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.88 })
        )
      );
      this.flightPulseMesh = this._createFlightPlaneMesh(1.15);
      this.globeOverlayGroup.add(this.flightPulseMesh);

      const dOrigPos = this._deskCoordsForItem(originCoords);
      const spanDist = dOrigPos.distanceTo(dSelPos);
      const lift = clamp(spanDist * 0.11, 0.5, 2.1);
      const mid = new THREE.Vector3().lerpVectors(dOrigPos, dSelPos, 0.5);
      mid.y += lift;
      this.deskFlightCurve = new THREE.QuadraticBezierCurve3(dOrigPos, mid, dSelPos);
      this.deskOverlayGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(this.deskFlightCurve, 48, 0.036, 8, false),
          new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.8 })
        )
      );
      this.deskPulseMesh = this._createFlightPlaneMesh(0.9);
      this.deskOverlayGroup.add(this.deskPulseMesh);
    }

    if (this.hudEl) {
      this.hudEl.textContent = sel.name;
    }
    this._updateScreenLabel();
  }

  _spawnRipple(worldPos, normalVec) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 0.35, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    mesh.position.copy(worldPos).addScaledVector(normalVec, 0.12);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normalVec);
    this.scene.add(mesh);
    this.ripples.push({ mesh, age: 0 });
  }

  _bindInteractions() {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    let isPointerDown = false;
    let lastHoverTs = 0;

    this.controlsEl.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
      isPointerDown = true;
    });

    this.controlsEl.addEventListener('pointermove', (e) => {
      if (!this.onHoverGeo || isPointerDown || e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastHoverTs < 50) return;
      lastHoverTs = now;
      if (e.target.closest?.('[data-pin-id]')) {
        this.canvas.style.cursor = 'pointer';
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      pointer.x = (px / rect.width) * 2 - 1;
      pointer.y = -(py / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, this.camera);
      if (this.mode === 'globe') {
        const hits = raycaster.intersectObject(this.earthMesh, false);
        if (hits.length > 0) {
          this.canvas.style.cursor = 'grab';
          const { lat, lon } = vec3ToLatLon(hits[0].point);
          this.onHoverGeo({ lat, lon });
        } else {
          this.canvas.style.cursor = 'default';
          this.onHoverGeo(null);
        }
      } else if (this.mode === 'desk3d') {
        const hits = raycaster.intersectObject(this.desk4kMesh, false);
        if (hits.length > 0) {
          this.canvas.style.cursor = 'grab';
          const lon = (hits[0].uv.x - 0.5) * 360;
          const lat = (hits[0].uv.y - 0.5) * 180;
          this.onHoverGeo({ lat, lon });
        } else {
          this.canvas.style.cursor = 'default';
          this.onHoverGeo(null);
        }
      }
    });

    this.controlsEl.addEventListener('pointerleave', () => {
      isPointerDown = false;
      if (this.onHoverGeo) this.onHoverGeo(null);
    });

    this.controlsEl.addEventListener('pointerup', (e) => {
      isPointerDown = false;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const dt = performance.now() - downTime;
      if (dist > 7 || dt > 380) return;

      const rect = this.canvas.getBoundingClientRect();
      const tapX = e.clientX - rect.left;
      const tapY = e.clientY - rect.top;

      // 1) Priority Check: Pin hit button or within 22px (44x44px hit box) around any visible pin
      const hitBtn = e.target.closest?.('[data-pin-id]');
      let tappedPin = null;
      if (hitBtn) {
        const hitId = hitBtn.dataset.pinId;
        tappedPin = this.projectedPins.find((p) => p.item.id === hitId) || null;
      }
      if (!tappedPin && this.projectedPins.length > 0) {
        let bestDist = 23;
        for (const p of this.projectedPins) {
          const d = Math.hypot(tapX - p.sx, tapY - p.sy);
          if (d < bestDist) {
            bestDist = d;
            tappedPin = p;
          }
        }
      }

      if (tappedPin) {
        this._spawnRipple(tappedPin.worldAnchor, tappedPin.surfNorm);
        if (this.onPinTap) this.onPinTap(tappedPin.item);
        return;
      }

      // 2) Fallback: Surface reverse-geocode tap
      pointer.x = (tapX / rect.width) * 2 - 1;
      pointer.y = -(tapY / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, this.camera);

      if (this.mode === 'globe') {
        const hits = raycaster.intersectObject(this.earthMesh, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const { lat, lon } = vec3ToLatLon(hit.point);
          const { sheet, x, y } = latLonToSheetXY(lat, lon);
          this._spawnRipple(hit.point, hit.point.clone().normalize());
          if (this.onReversePick) this.onReversePick({ sheet, x, y, lat, lon });
        }
      } else if (this.mode === 'desk3d') {
        const hits = raycaster.intersectObject(this.desk4kMesh, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const lon = (hit.uv.x - 0.5) * 360;
          const lat = (hit.uv.y - 0.5) * 180;
          const { sheet, x, y } = latLonToSheetXY(lat, lon);
          this._spawnRipple(hit.point, new THREE.Vector3(0, 1, 0));
          if (this.onReversePick) this.onReversePick({ sheet, x, y, lat, lon });
        }
      }
    });

    this.controlsEl.addEventListener('dragover', (e) => e.preventDefault());
    this.controlsEl.addEventListener('drop', (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file && /\.(glb|gltf)$/i.test(file.name)) {
        this.loadCustomGlb(URL.createObjectURL(file), file.name);
      }
    });
  }

  loadCustomGlb(url, label = 'Blender 3Dモデル') {
    const loader = new GLTFLoader();
    if (this.onStatus) this.onStatus(`${label} を読み込み中...`);
    loader.load(
      url,
      (gltf) => {
        while (this.glbGroup.children.length > 0) this.glbGroup.remove(this.glbGroup.children[0]);
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = (GLOBE_RADIUS * 2.15) / maxDim;
        model.scale.setScalar(scale);
        model.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(scale));
        this.glbGroup.add(model);
        this.hasCustomGlb = true;
        this.showGlb = true;
        this.setStageMode('globe');
        if (this.onStatus) this.onStatus(`GLB読込完了: ${label}`);
      },
      undefined,
      (err) => {
        console.warn('GLB load failed:', err);
        if (this.onStatus) this.onStatus(`GLB読込失敗: ${err.message || '形式確認'}`);
      }
    );
  }

  async tryLoadBundledGlb(manifestUrl = './assets/glb_manifest.json') {
    try {
      const res = await fetch(manifestUrl, { cache: 'no-cache' });
      if (!res.ok) return false;
      const meta = await res.json();
      if (meta && meta.bundled && meta.path) {
        this.loadCustomGlb(meta.path, 'Blender 3D地球儀 (world_map_globe.glb)');
        return true;
      }
    } catch (_) {}
    return false;
  }

  toggleGlbVisibility(forceState) {
    if (!this.hasCustomGlb) return false;
    this.showGlb = typeof forceState === 'boolean' ? forceState : !this.showGlb;
    this.setStageMode(this.mode);
    return this.showGlb;
  }

  resize() {
    if (this.disposed || !this.canvas.parentElement) return;
    const w = this.canvas.parentElement.clientWidth;
    const h = this.canvas.parentElement.clientHeight;
    if (w < 10 || h < 10) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _getOrCreatePinNode(item, isSelected, roleMeta) {
    let entry = this._pinNodes.get(item.id);
    if (!entry) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.pinId = item.id;
      btn.setAttribute('aria-label', `${item.name}（${roleMeta.label}）を選択`);
      btn.className = 'pin-hit-btn pointer-events-auto touch-none absolute top-0 left-0 w-11 h-11 flex items-center justify-center bg-transparent border-0 p-0 focus:outline-none select-none';
      btn.addEventListener('click', (e) => {
        if (e.detail === 0 && this.onPinTap) this.onPinTap(entry.item);
      });

      const visual = document.createElement('span');
      visual.className = 'pin-visual relative inline-flex items-center justify-center transition-transform duration-150 pointer-events-none';
      btn.appendChild(visual);

      const labelEl = document.createElement('span');
      labelEl.className = 'pin-label pointer-events-none absolute left-1/2 bottom-full mb-0.5 -translate-x-1/2 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-bold shadow-md';
      visual.appendChild(labelEl);

      entry = { btn, visual, labelEl, item, isSelected: null, role: null };
      this._pinNodes.set(item.id, entry);
    }

    entry.item = item;
    if (entry.isSelected !== isSelected || entry.role !== roleMeta.role) {
      entry.isSelected = isSelected;
      entry.role = roleMeta.role;
      entry.btn.style.zIndex = isSelected ? '25' : '15';
      const labelHtml = `<span class="pin-label pointer-events-none absolute left-1/2 bottom-full mb-1 -translate-x-1/2 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-bold shadow-lg ${
        isSelected
          ? 'bg-rose-600/95 text-white border border-white/40'
          : 'bg-slate-900/85 text-slate-100 border border-white/20 text-[10px] px-1.5 py-0'
      }">${item.name}</span>`;

      if (isSelected) {
        entry.visual.innerHTML = `${labelHtml}<span class="relative flex flex-col items-center">
          <span class="w-4 h-4 rounded-full bg-rose-600 border-2 border-white shadow-[0_2px_8px_rgba(225,29,72,0.75)] flex items-center justify-center text-white [&>svg]:w-2.5 [&>svg]:h-2.5">${roleMeta.svg}</span>
          <span class="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[6px] border-l-transparent border-r-transparent border-t-white -mt-[1px] drop-shadow"></span>
        </span>`;
      } else {
        entry.visual.innerHTML = `${labelHtml}<span class="relative flex flex-col items-center">
          <span class="w-3 h-3 rounded-full border-[1.5px] border-white shadow-md flex items-center justify-center text-white [&>svg]:w-2 [&>svg]:h-2" style="background:${roleMeta.bg}">${roleMeta.svg}</span>
          <span class="w-1 h-1 rounded-full bg-white/95 -mt-[1px] shadow"></span>
        </span>`;
      }
      entry.labelEl = entry.visual.querySelector('.pin-label');
    }
    return entry;
  }

  _projectItemToScreen(item, { isSelected = false, liftOverride = null } = {}) {
    const selGeom = classifyItemGeometry(item);
    let worldAnchor;
    let worldTip;
    let surfNorm;
    let visible = true;

    if (this.mode === 'globe') {
      const { lat, lon } = resolveItemLatLon(item);
      surfNorm = latLonToVec3(lat, lon, 1, new THREE.Vector3()).normalize();
      worldAnchor = surfNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.08);
      const camDir = this.camera.position.clone().sub(worldAnchor).normalize();
      visible = camDir.dot(surfNorm) > (isSelected ? 0.06 : 0.14);
      const lift = liftOverride !== null ? liftOverride : (isSelected && selGeom.kind === 'point' ? 0.72 : 0.12);
      worldTip = surfNorm.clone().multiplyScalar(GLOBE_RADIUS + lift);
    } else {
      const dp = this._deskCoordsForItem(item);
      surfNorm = new THREE.Vector3(0, 1, 0);
      worldAnchor = new THREE.Vector3(dp.x, dp.y + 0.06, dp.z);
      const lift = liftOverride !== null ? liftOverride : (isSelected && selGeom.kind === 'point' ? 0.65 : 0.12);
      worldTip = new THREE.Vector3(dp.x, dp.y + lift, dp.z);
    }

    if (!visible) return null;
    const proj = worldTip.clone().project(this.camera);
    if (proj.z > 1) return null;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const sx = (proj.x * 0.5 + 0.5) * w;
    const sy = (-proj.y * 0.5 + 0.5) * h;
    if (sx < 12 || sx > w - 12 || sy < 12 || sy > h - 12) return null;
    return { item, sx, sy, worldAnchor, surfNorm, isSelected };
  }

  _getOrCreateLodNode(item) {
    let entry = this._lodNodes.get(item.id);
    if (!entry) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.pinId = item.id;
      const dotColor = item.category === 'country'
        ? '#34d399'
        : (item.category === 'ocean' || item.category === 'lake')
          ? '#38bdf8'
          : item.category === 'city'
            ? '#fbbf24'
            : '#a3e635';
      const borderCls = item.category === 'country'
        ? 'border-emerald-300/40'
        : (item.category === 'ocean' || item.category === 'lake')
          ? 'border-sky-300/40'
          : 'border-amber-200/35';
      btn.className = `lod-pin-btn pointer-events-auto cursor-pointer absolute top-0 left-0 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold bg-slate-950/90 hover:bg-slate-800 text-slate-100 border ${borderCls} shadow-md transition-colors`;
      const dot = document.createElement('span');
      dot.className = 'w-1.5 h-1.5 rounded-full shrink-0';
      dot.style.backgroundColor = dotColor;
      const label = document.createElement('span');
      label.textContent = item.name.replace(/（[^）]*）/g, '').trim();
      btn.appendChild(dot);
      btn.appendChild(label);
      btn.addEventListener('click', (e) => {
        if (e.detail === 0 && this.onPinTap) this.onPinTap(entry.item);
      });
      entry = { btn, item };
      this._lodNodes.set(item.id, entry);
    }
    entry.item = item;
    return entry;
  }

  _updateChallengeBadges() {
    if (!this.pinLayerEl) return;
    if (!this.challengeMode || !this.challengePins || this.challengePins.length === 0) {
      if (this._challengeBadgeEls) {
        for (const el of this._challengeBadgeEls) el.style.display = 'none';
      }
      return;
    }
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    while (this._challengeBadgeEls.length < this.challengePins.length) {
      const el = document.createElement('div');
      el.className = 'challenge-pin-badge pointer-events-none absolute top-0 left-0 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap shadow-xl border z-20';
      this.pinLayerEl.appendChild(el);
      this._challengeBadgeEls.push(el);
    }
    const placed = [];
    for (let i = 0; i < this.challengePins.length; i++) {
      const cp = this.challengePins[i];
      const el = this._challengeBadgeEls[i];
      const camDir = this.camera.position.clone().sub(cp.worldAnchor).normalize();
      if (camDir.dot(cp.surfNorm) < 0.02) {
        el.style.display = 'none';
        continue;
      }
      const pr = cp.worldAnchor.clone().project(this.camera);
      if (pr.z > 1) {
        el.style.display = 'none';
        continue;
      }
      const sx = clamp((pr.x * 0.5 + 0.5) * w, 58, w - 58);
      const bottomSafe = (w < 640 || sx > w - 430) ? h - 196 : h - 68;
      let sy = clamp((-pr.y * 0.5 + 0.5) * h - 14, 96, Math.max(122, bottomSafe));
      if (placed.some((p) => Math.abs(sx - p.sx) < 88 && Math.abs(sy - p.sy) < 24)) {
        sy = Math.max(96, sy - 26);
      }
      placed.push({ sx, sy });
      el.textContent = cp.label;
      el.className = cp.kind === 'target'
        ? 'challenge-pin-badge pointer-events-none absolute top-0 left-0 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap shadow-xl border border-emerald-200/80 bg-rose-600/95 text-white z-20'
        : 'challenge-pin-badge pointer-events-none absolute top-0 left-0 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap shadow-xl border border-sky-200/75 bg-slate-950/95 text-sky-200 z-20';
      el.style.display = 'inline-block';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
    for (let i = this.challengePins.length; i < this._challengeBadgeEls.length; i++) {
      this._challengeBadgeEls[i].style.display = 'none';
    }
  }

  _updateScreenLabel() {
    this.projectedPins = [];

    if (!this.active || this.challengeMode || !this.selectedItem) {
      if (this.pinOverlay) this.pinOverlay.classList.add('hidden');
      if (this.pinLayerEl) {
        this._pinNodes.forEach((entry) => {
          entry.btn.style.display = 'none';
        });
        this._lodNodes.forEach((entry) => {
          entry.btn.style.display = 'none';
        });
      }
      this._updateChallengeBadges();
      return;
    }
    this._updateChallengeBadges();

    if (!this.pinLayerEl) {
      if (!this.pinOverlay) return;
      const p = this._projectItemToScreen(this.selectedItem, { isSelected: true });
      if (!p) {
        this.pinOverlay.classList.add('hidden');
        return;
      }
      this.pinOverlay.classList.remove('hidden');
      this.pinOverlay.style.transform = `translate3d(${p.sx.toFixed(1)}px, ${p.sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      this.pinOverlay.textContent = `${this.selectedItem.name} (${this.selectedItem.grid})`;
      this.projectedPins.push(p);
      return;
    }

    if (this.pinOverlay) this.pinOverlay.classList.add('hidden');

    const camDist = this.mode === 'globe'
      ? this.camera.position.length()
      : this.camera.position.distanceTo(this.controls.target);
    const zoomScale = clamp(27.5 / Math.max(camDist, 10), 0.8, 1.32);
    const showRelLabels = zoomScale >= 1.06;

    const candidates = [{ item: this.selectedItem, isSelected: true }];
    const seenIds = new Set([this.selectedItem.id]);

    if (this.contextAnchorItem && !seenIds.has(this.contextAnchorItem.id)) {
      seenIds.add(this.contextAnchorItem.id);
      candidates.push({ item: this.contextAnchorItem, isSelected: false });
    }
    for (const rel of this.relatedPins) {
      if (!rel || seenIds.has(rel.id)) continue;
      seenIds.add(rel.id);
      candidates.push({ item: rel, isSelected: false });
    }
    if (this.relatedPins.length === 0 && this.showSubPins) {
      let added = 0;
      for (const sub of this.filteredItems) {
        if (!sub || seenIds.has(sub.id) || classifyItemGeometry(sub).kind === 'line') continue;
        seenIds.add(sub.id);
        candidates.push({ item: sub, isSelected: false });
        if (++added >= 10) break;
      }
    }

    const activeIds = new Set();
    const placedIcons = [];
    const placedRects = [];
    const rectsOverlap = (a, b) => !(a.r < b.l || a.l > b.r || a.b < b.t || a.t > b.b);

    for (const cand of candidates) {
      const proj = this._projectItemToScreen(cand.item, { isSelected: cand.isSelected });
      if (!proj) continue;
      // Keep non-selected pin icons spaced >= 25px apart so hit targets never overlap
      if (!cand.isSelected && placedIcons.some((p) => {
        const dx = Math.abs(proj.sx - p.sx);
        const dy = Math.abs(proj.sy - p.sy);
        return Math.max(dx, dy) < (p.isSelected ? 26 : 25);
      })) {
        continue;
      }
      placedIcons.push({ sx: proj.sx, sy: proj.sy, isSelected: cand.isSelected });
      activeIds.add(cand.item.id);
      this.projectedPins.push(proj);

      const roleMeta = classifyPinRole(cand.item);
      const entry = this._getOrCreatePinNode(cand.item, cand.isSelected, roleMeta);
      if (!entry.btn.parentElement) this.pinLayerEl.appendChild(entry.btn);
      entry.btn.style.display = 'flex';
      entry.btn.style.transform = `translate3d(${proj.sx.toFixed(1)}px, ${proj.sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      const scaleVal = cand.isSelected ? clamp(zoomScale * 1.04, 0.92, 1.32) : zoomScale;
      entry.visual.style.transform = `scale(${scaleVal.toFixed(2)})`;

      // Icon bounding box
      const iconHalf = cand.isSelected ? 11 * scaleVal : 8 * scaleVal;
      const iconRect = { l: proj.sx - iconHalf, r: proj.sx + iconHalf, t: proj.sy - iconHalf, b: proj.sy + iconHalf };

      // Estimate label pill box (approx width by char count, conservative to guarantee zero overlap)
      const nameStr = cand.item.name || '';
      let estW = 20;
      for (let i = 0; i < nameStr.length; i++) {
        estW += nameStr.charCodeAt(i) > 255 ? 11.2 : 6.6;
      }
      estW = (estW + 10) * (cand.isSelected ? 1.06 : 0.95) * clamp(scaleVal, 0.9, 1.15);
      const estH = (cand.isSelected ? 22 : 18) * clamp(scaleVal, 0.9, 1.15);
      const lblTop = proj.sy - iconHalf - 5 - estH;
      const lblRect = { l: proj.sx - estW / 2 - 4, r: proj.sx + estW / 2 + 4, t: lblTop - 3, b: lblTop + estH + 3 };

      let canShowLabel = false;
      if (cand.isSelected) {
        canShowLabel = true;
        placedRects.push(iconRect, lblRect);
      } else {
        const collides = placedRects.some((r) => rectsOverlap(lblRect, r));
        if (!collides && (showRelLabels || this.relatedPins.length > 0)) {
          canShowLabel = true;
          placedRects.push(iconRect, lblRect);
        } else {
          placedRects.push(iconRect);
        }
      }
      if (entry.labelEl) {
        entry.labelEl.dataset.collided = canShowLabel ? '0' : '1';
        entry.labelEl.style.display = canShowLabel ? 'inline-block' : '';
      }
    }

    this._pinNodes.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        entry.btn.style.display = 'none';
      }
    });

    // Multi-LOD dynamic zoom labels (3 tiers covering unbaked countries, seas, core cities & landmarks)
    const activeLodIds = new Set();
    const maxTier = this.mode === 'globe'
      ? (camDist < 14.8 ? 3 : camDist < 18.8 ? 2 : camDist < 23.8 ? 1 : 0)
      : (camDist < 9.5 ? 3 : camDist < 13.5 ? 2 : camDist < 18.5 ? 1 : 0);
    if (maxTier > 0 && this.lodCandidates.length > 0 && this.pinLayerEl) {
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      const camPosNorm = this.camera.position.clone().normalize();
      let lodAdded = 0;
      for (let i = 0; i < this.lodCandidates.length && lodAdded < 22; i++) {
        const lc = this.lodCandidates[i];
        if (lc.tier > maxTier || activeIds.has(lc.item.id)) continue;
        let worldPt;
        if (this.mode === 'globe') {
          if (camPosNorm.dot(lc.surfNorm) < 0.34) continue;
          worldPt = lc.surfNorm.clone().multiplyScalar(GLOBE_RADIUS + 0.08);
          const camDir = this.camera.position.clone().sub(worldPt).normalize();
          if (camDir.dot(lc.surfNorm) < 0.36) continue;
        } else {
          const dp = this._deskCoordsForItem(lc.item);
          worldPt = new THREE.Vector3(dp.x, dp.y + 0.1, dp.z);
        }
        const pr = worldPt.project(this.camera);
        if (pr.z > 1) continue;
        const sx = (pr.x * 0.5 + 0.5) * w;
        const sy = (-pr.y * 0.5 + 0.5) * h;
        if (sx < 44 || sx > w - 44 || sy < 44 || sy > h - 44) continue;
        const nm = lc.item.name.replace(/（[^）]*）/g, '').trim();
        let lw = 22;
        for (let k = 0; k < nm.length; k++) lw += nm.charCodeAt(k) > 255 ? 10.2 : 6.0;
        const rect = { l: sx - lw / 2 - 4, r: sx + lw / 2 + 4, t: sy - 11, b: sy + 11 };
        if (placedRects.some((r) => rectsOverlap(rect, r))) continue;
        placedRects.push(rect);
        activeLodIds.add(lc.item.id);
        lodAdded++;
        const node = this._getOrCreateLodNode(lc.item);
        if (!node.btn.parentElement) this.pinLayerEl.appendChild(node.btn);
        node.btn.style.display = 'inline-flex';
        node.btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        this.projectedPins.push({ item: lc.item, sx, sy, worldAnchor: worldPt, surfNorm: lc.surfNorm, isSelected: false });
      }
    }
    this._lodNodes.forEach((entry, id) => {
      if (!activeLodIds.has(id)) entry.btn.style.display = 'none';
    });
  }

  _loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._loop());
    if (!this.active || (typeof document !== 'undefined' && document.hidden)) return;

    if (this.flyTargetPos) {
      const alpha = this.mode === 'desk3d' ? 0.24 : 0.13;
      this.camera.position.lerp(this.flyTargetPos, alpha);
      this.controls.target.lerp(this.flyLookAt, alpha);
      if (this.mode === 'globe') {
        const targetDist = this.flyTargetPos.length();
        const curDist = this.camera.position.length();
        if (curDist > 0.01) {
          this.camera.position.setLength(curDist + (targetDist - curDist) * 0.14);
        }
      }
      if (this.camera.position.distanceTo(this.flyTargetPos) < 0.12) {
        this.flyTargetPos = null;
      }
    } else if (this.autoRotate && this.mode === 'globe') {
      const rot = 0.0018;
      const x = this.camera.position.x;
      const z = this.camera.position.z;
      this.camera.position.x = x * Math.cos(rot) - z * Math.sin(rot);
      this.camera.position.z = x * Math.sin(rot) + z * Math.cos(rot);
    }

    this.controls.update();

    if (this.mode === 'globe') {
      // Scale drag sensitivity smoothly with zoom distance so close-up reading feels precise
      const camDist = this.camera.position.length();
      this.controls.rotateSpeed = clamp((camDist - 10.6) / 24, 0.20, 0.72);
      // Keep the champagne-gold meridian bezel framing the globe silhouette instead of slicing across the front country
      if (this.merRing) {
        this.merRing.rotation.y = Math.atan2(this.camera.position.x, this.camera.position.z);
      }
    }

    if (this.mode === 'desk3d') {
      const clampedX = clamp(this.controls.target.x, -13.2, 13.2);
      const clampedZ = clamp(this.controls.target.z, -6.8, 6.8);
      if (clampedX !== this.controls.target.x || clampedZ !== this.controls.target.z || this.controls.target.y !== 0) {
        const dx = clampedX - this.controls.target.x;
        const dz = clampedZ - this.controls.target.z;
        this.controls.target.set(clampedX, 0, clampedZ);
        this.camera.position.x += dx;
        this.camera.position.z += dz;
      }
    }

    if (this.cloudMesh && this.cloudMesh.visible && this.mode === 'globe') {
      this.cloudMesh.rotation.y += 0.00022;
    }

    this.flightProgress = (this.flightProgress + 0.0068) % 1;
    if (this.flightCurve && this.flightPulseMesh && this.mode === 'globe') {
      const pos = this.flightCurve.getPointAt(this.flightProgress);
      const nextPos = this.flightCurve.getPointAt(Math.min(0.999, this.flightProgress + 0.015));
      this.flightPulseMesh.position.copy(pos);
      this.flightPulseMesh.up.copy(pos).normalize();
      this.flightPulseMesh.lookAt(nextPos);
    }
    if (this.deskFlightCurve && this.deskPulseMesh && this.mode === 'desk3d') {
      const pos = this.deskFlightCurve.getPointAt(this.flightProgress);
      const nextPos = this.deskFlightCurve.getPointAt(Math.min(0.999, this.flightProgress + 0.015));
      this.deskPulseMesh.position.copy(pos);
      this.deskPulseMesh.up.set(0, 1, 0);
      this.deskPulseMesh.lookAt(nextPos);
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.age += 0.032;
      rp.mesh.scale.setScalar(1 + rp.age * 7.5);
      rp.mesh.material.opacity = Math.max(0, 0.95 - rp.age * 1.15);
      if (rp.age >= 0.85) {
        this.scene.remove(rp.mesh);
        rp.mesh.geometry.dispose();
        rp.mesh.material.dispose();
        this.ripples.splice(i, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
    this._updateScreenLabel();
  }
}
