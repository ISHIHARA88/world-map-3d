import { decodeTopoCountries } from './globe_engine.js';
import { sheetXYToLatLon } from './geo_math.js';
import { ISO_TO_MAP_ID, MAP_ID_TO_C50 } from './countries_50.js';

const EARTH_R = 6371;
const ID_TO_TOPO = {
  jp: 'Japan', cn: 'China', kr: 'South Korea', mn: 'Mongolia', ru: 'Russia', kz: 'Kazakhstan', in: 'India', lk: 'Sri Lanka',
  pk: 'Pakistan', ir: 'Iran', sa: 'Saudi Arabia', th: 'Thailand', vn: 'Vietnam', my: 'Malaysia', ph: 'Philippines', id: 'Indonesia',
  uk: 'United Kingdom', ie: 'Ireland', is: 'Iceland', no: 'Norway', se: 'Sweden', fi: 'Finland', fr: 'France', es: 'Spain',
  de: 'Germany', it: 'Italy', tr: 'Turkey', dz: 'Algeria', ly: 'Libya', eg: 'Egypt', mr: 'Mauritania', ml: 'Mali', ne: 'Niger',
  td: 'Chad', sd: 'Sudan', cd: 'Dem. Rep. Congo', ke: 'Kenya', ao: 'Angola', zm: 'Zambia', na: 'Namibia', za: 'South Africa',
  mg: 'Madagascar', au: 'Australia', nz: 'New Zealand', fj: 'Fiji', to: 'Tonga', ws: 'Samoa', ki: 'Kiribati', fm: 'Micronesia',
  mh: 'Marshall Is.', ca: 'Canada', us: 'United States of America', mx: 'Mexico', cr: 'Costa Rica', gl: 'Greenland', br: 'Brazil',
  ar: 'Argentina', cl: 'Chile', bo: 'Bolivia', pe: 'Peru', co: 'Colombia', pt: 'Portugal', nl: 'Netherlands', be: 'Belgium',
  ch: 'Switzerland', at: 'Austria', dk: 'Denmark', pl: 'Poland', cz: 'Czechia', hu: 'Hungary', gr: 'Greece', ua: 'Ukraine',
  ro: 'Romania', hr: 'Croatia', bg: 'Bulgaria', kp: 'North Korea', tw: 'Taiwan', mm: 'Myanmar', kh: 'Cambodia', laos: 'Laos',
  sg: 'Singapore', bd: 'Bangladesh', np: 'Nepal', uz: 'Uzbekistan', af: 'Afghanistan', iq: 'Iraq', ae: 'United Arab Emirates',
  il: 'Israel', om: 'Oman', ma: 'Morocco', tn: 'Tunisia', ng: 'Nigeria', gh: 'Ghana', sn: 'Senegal', ci: "Côte d'Ivoire",
  et: 'Ethiopia', tz: 'Tanzania', ug: 'Uganda', mz: 'Mozambique', zw: 'Zimbabwe', bw: 'Botswana', cm: 'Cameroon', so: 'Somalia',
  cu: 'Cuba', jm: 'Jamaica', do: 'Dominican Rep.', gt: 'Guatemala', pa: 'Panama', ve: 'Venezuela', ec: 'Ecuador', py: 'Paraguay',
  uy: 'Uruguay', gy: 'Guyana', pg: 'Papua New Guinea', sb: 'Solomon Is.', vu: 'Vanuatu', bn: 'Brunei', tl: 'Timor-Leste',
  bt: 'Bhutan', mv: 'Maldives', am: 'Armenia', az: 'Azerbaijan', ge: 'Georgia', kg: 'Kyrgyzstan', tj: 'Tajikistan',
  tm: 'Turkmenistan', ye: 'Yemen', jo: 'Jordan', sy: 'Syria', lb: 'Lebanon', kw: 'Kuwait', bh: 'Bahrain', qa: 'Qatar',
  cy: 'Cyprus', lu: 'Luxembourg', mc: 'Monaco', ad: 'Andorra', li: 'Liechtenstein', sm: 'San Marino', va: 'Vatican', mt: 'Malta',
  sk: 'Slovakia', si: 'Slovenia', ee: 'Estonia', lv: 'Latvia', lt: 'Lithuania', by: 'Belarus', md: 'Moldova', rs: 'Serbia',
  ba: 'Bosnia and Herz.', me: 'Montenegro', mk: 'Macedonia', al: 'Albania', xk: 'Kosovo', gm: 'Gambia', gw: 'Guinea-Bissau',
  gn: 'Guinea', sl: 'Sierra Leone', lr: 'Liberia', bf: 'Burkina Faso', tg: 'Togo', bj: 'Benin', cv: 'Cabo Verde',
  cf: 'Central African Rep.', cg: 'Congo', ga: 'Gabon', gq: 'Eq. Guinea', st: 'São Tomé and Principe', ss: 'S. Sudan',
  er: 'Eritrea', dj: 'Djibouti', rw: 'Rwanda', bi: 'Burundi', mw: 'Malawi', ls: 'Lesotho', sz: 'eSwatini', km: 'Comoros',
  sc: 'Seychelles', mu: 'Mauritius', bz: 'Belize', sv: 'El Salvador', hn: 'Honduras', ni: 'Nicaragua', bs: 'Bahamas', ht: 'Haiti',
  kn: 'St. Kitts and Nevis', ag: 'Antigua and Barb.', dm: 'Dominica', lc: 'Saint Lucia', vc: 'St. Vin. and Gren.', gd: 'Grenada',
  bb: 'Barbados', tt: 'Trinidad and Tobago', sr: 'Suriname', pw: 'Palau', nr: 'Nauru', ck: 'Cook Is.', nu: 'Niue'
};
const TOPO_TO_ID = Object.fromEntries(
  Object.entries(ID_TO_TOPO).map(([id, name]) => [name, id])
);
let FEATURES = [];
const cache = new Map();
const envCache = new Map();

export async function loadCountryShapes() {
  const topo = await fetch('./assets/countries-50m.json').then((r) => r.json());
  FEATURES = decodeTopoCountries(topo).filter((f) => f.polygons.length > 0);
  return FEATURES.length;
}

export function shapesReady() {
  return FEATURES.length > 0;
}

function ringArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ax = (a[0] * Math.PI) / 180;
    const bx = (b[0] * Math.PI) / 180;
    const ay = Math.sin((a[1] * Math.PI) / 180);
    const by = Math.sin((b[1] * Math.PI) / 180);
    s += ax * by - bx * ay;
  }
  return (Math.abs(s) / 2) * EARTH_R * EARTH_R;
}

function polyArea(rings) {
  let a = ringArea(rings[0].pts);
  for (let i = 1; i < rings.length; i++) a -= ringArea(rings[i].pts);
  return Math.max(0, a);
}

function pointInRing(lon, lat, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function ringCenter(outer) {
  const lon = (outer.minLon + outer.maxLon) / 2;
  const lat = outer.pts.reduce((s, p) => s + p[1], 0) / outer.pts.length;
  return [lon, lat];
}

function featureContains(polys, lon, lat) {
  for (const poly of polys) {
    const outer = poly.rings[0];
    for (const shift of [0, 360, -360]) {
      const lo = lon + shift;
      if (lo < outer.minLon || lo > outer.maxLon) continue;
      if (!pointInRing(lo, lat, outer.pts)) continue;
      let inHole = false;
      for (let h = 1; h < poly.rings.length; h++) {
        if (pointInRing(lo, lat, poly.rings[h].pts)) inHole = true;
      }
      if (!inHole) return true;
    }
  }
  return false;
}

export function findFeatureForItem(item) {
  if (!shapesReady() || !item) return null;
  if (cache.has(item.id)) return cache.get(item.id);
  let found = null;
  const c50 = MAP_ID_TO_C50[item.id];
  if (c50?.iso) {
    found = FEATURES.find((f) => f.id === c50.iso) || null;
  }
  if (!found) {
    const topoName = ID_TO_TOPO[item.id];
    found = topoName ? FEATURES.find((f) => f.name === topoName) || null : null;
  }
  cache.set(item.id, found);
  return found;
}

/**
 * Point-in-polygon reverse lookup returning the MAP_ITEMS country id at (lat, lon).
 * Uses bounding-box pre-check and hole-aware ray casting with +/-360 antimeridian shifts.
 */
export function findCountryIdAtLatLon(lat, lon) {
  if (!shapesReady() || typeof lat !== 'number' || typeof lon !== 'number') return null;
  for (let i = 0; i < FEATURES.length; i++) {
    const feat = FEATURES[i];
    const polys = feat.polygons;
    for (let p = 0; p < polys.length; p++) {
      const rings = polys[p];
      const outer = rings[0];
      if (!outer || !outer.pts) continue;
      for (let s = 0; s < 3; s++) {
        const shift = s === 0 ? 0 : s === 1 ? 360 : -360;
        const lo = lon + shift;
        if (lo < outer.minLon || lo > outer.maxLon) continue;
        let minLat = 90;
        let maxLat = -90;
        for (let k = 0; k < outer.pts.length; k++) {
          const py = outer.pts[k][1];
          if (py < minLat) minLat = py;
          if (py > maxLat) maxLat = py;
        }
        if (lat < minLat || lat > maxLat) continue;
        if (!pointInRing(lo, lat, outer.pts)) continue;
        let inHole = false;
        for (let h = 1; h < rings.length; h++) {
          if (pointInRing(lo, lat, rings[h].pts)) {
            inHole = true;
            break;
          }
        }
        if (!inHole) {
          return ISO_TO_MAP_ID[feat.id] || TOPO_TO_ID[feat.name] || null;
        }
      }
    }
  }
  return null;
}

/**
 * Computes mainland visual center and angular span (cos-lat corrected) for camera framing & labeling.
 */
export function getCountryEnvelope(item) {
  if (!shapesReady() || !item) return null;
  if (envCache.has(item.id)) return envCache.get(item.id);
  const feat = findFeatureForItem(item);
  if (!feat) {
    envCache.set(item.id, null);
    return null;
  }
  const c50 = MAP_ID_TO_C50[item.id];
  const { polys } = featureStats(feat);
  const use = mainPolys(polys, c50?.boxes);
  if (!use.length) {
    envCache.set(item.id, null);
    return null;
  }
  const base = use[0].rings[0];
  const cLonBase = (base.minLon + base.maxLon) / 2;
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const u of use) {
    const r = u.rings[0];
    const rc = (r.minLon + r.maxLon) / 2;
    let shift = 0;
    while (rc + shift - cLonBase > 180) shift -= 360;
    while (rc + shift - cLonBase < -180) shift += 360;
    if (r.minLon + shift < minLon) minLon = r.minLon + shift;
    if (r.maxLon + shift > maxLon) maxLon = r.maxLon + shift;
    for (const pt of r.pts) {
      if (pt[1] < minLat) minLat = pt[1];
      if (pt[1] > maxLat) maxLat = pt[1];
    }
  }
  let lon = (minLon + maxLon) / 2;
  lon = ((lon + 180) % 360 + 360) % 360 - 180;
  const lat = (minLat + maxLat) / 2;
  const latSpan = Math.max(0.5, maxLat - minLat);
  const lonSpan = Math.max(0.5, (maxLon - minLon) * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const spanDeg = Math.max(latSpan, lonSpan);
  const res = { lat, lon, spanDeg };
  envCache.set(item.id, res);
  return res;
}

export function featureStats(feat) {
  const polys = feat.polygons.map((rings) => ({ rings, area: polyArea(rings) }));
  const total = polys.reduce((s, p) => s + p.area, 0);
  return { totalKm2: total, polys };
}

function mainPolys(polys, boxes = null) {
  const sorted = polys.slice().sort((a, b) => b.area - a.area);
  if (Array.isArray(boxes) && boxes.length) {
    const inBox = sorted.filter((p) => {
      const [cx, cy] = ringCenter(p.rings[0]);
      return boxes.some(([minX, minY, maxX, maxY]) => cx >= minX && cx <= maxX && cy >= minY && cy <= maxY);
    });
    if (inBox.length) return inBox;
  }
  const main = sorted[0];
  if (!main) return [];
  const mc = ringCenter(main.rings[0]);
  return sorted.filter((p) => {
    if (p === main || p.area >= main.area * 0.25) return true;
    const [cx, cy] = ringCenter(p.rings[0]);
    return Math.hypot(cx - mc[0], cy - mc[1]) < 24 && p.area > main.area * 0.0012;
  });
}

export function resolveCountryMark(item, feat) {
  const c50 = MAP_ID_TO_C50[item?.id];
  if (c50?.capitalCoord) {
    return { lon: c50.capitalCoord[0], lat: c50.capitalCoord[1], label: c50.capital };
  }
  if (typeof item?.lon === 'number' && typeof item?.lat === 'number') {
    return { lon: item.lon, lat: item.lat, label: null };
  }
  if (item) {
    const ll = sheetXYToLatLon(item.sheet, item.x, item.y);
    return { lon: ll.lon, lat: ll.lat, label: null };
  }
  return null;
}

/** Returns an SVG string of the country silhouette (accurate mainland framing + verified interior capital pin). */
export function shapeSvg(feat, { size = 160, fill = '#84cc16', stroke = '#3f6212', mark = null, boxes = null } = {}) {
  const { polys } = featureStats(feat);
  const use = mainPolys(polys, boxes);
  if (!use.length) return '';
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const base = use[0].rings[0];
  const cLon = (base.minLon + base.maxLon) / 2;
  const cLat = base.pts.reduce((s, p) => s + p[1], 0) / base.pts.length;
  const kx = Math.cos((cLat * Math.PI) / 180);
  const proj = (p) => [(p[0] - cLon) * kx, -p[1]];
  const rings = [];
  for (const u of use) {
    for (let i = 0; i < u.rings.length; i++) {
      const r = u.rings[i];
      const rc = (r.minLon + r.maxLon) / 2;
      let shift = 0;
      while (rc + shift - cLon > 180) shift -= 360;
      while (rc + shift - cLon < -180) shift += 360;
      const pts = r.pts.map((p) => proj([p[0] + shift, p[1]]));
      if (i === 0) {
        for (const [x, y] of pts) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      rings.push(pts);
    }
  }
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;
  const pad = 8;
  const sc = (size - pad * 2) / Math.max(w, h);
  const ox = (size - w * sc) / 2 - minX * sc;
  const oy = (size - h * sc) / 2 - minY * sc;
  let d = '';
  for (const pts of rings) {
    const step = Math.max(1, Math.floor(pts.length / 400));
    let first = true;
    for (let i = 0; i < pts.length; i += step) {
      const x = (pts[i][0] * sc + ox).toFixed(1);
      const y = (pts[i][1] * sc + oy).toFixed(1);
      d += `${first ? 'M' : 'L'}${x} ${y}`;
      first = false;
    }
    d += 'Z';
  }
  let markSvg = '';
  if (mark && typeof mark.lon === 'number' && typeof mark.lat === 'number') {
    let mlon = mark.lon;
    while (mlon - cLon > 180) mlon -= 360;
    while (mlon - cLon < -180) mlon += 360;
    // Only draw the red pin if it truly lies inside the rendered country landmass
    if (featureContains(use, mlon, mark.lat)) {
      const [mx, my] = proj([mlon, mark.lat]);
      const px = mx * sc + ox;
      const py = my * sc + oy;
      if (px > 2 && px < size - 2 && py > 2 && py < size - 2) {
        markSvg = `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.4" fill="#fb7185" stroke="#ffffff" stroke-width="1.6"/>`;
      }
    }
  }
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${feat.name}の形" xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill="${fill}" fill-opacity="0.82" stroke="${stroke}" stroke-width="1.1" stroke-linejoin="round" fill-rule="evenodd"/>${markSvg}</svg>`;
}

export function formatArea(km2) {
  if (km2 >= 1e6) return `約${(km2 / 1e4).toLocaleString('ja-JP', { maximumFractionDigits: 0 })}万km²`;
  if (km2 >= 1e4) return `約${(km2 / 1e4).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万km²`;
  return `約${Math.round(km2).toLocaleString('ja-JP')}km²`;
}

function projectPolysToLocalKm(feat, boxes = null) {
  const { totalKm2, polys } = featureStats(feat);
  const use = mainPolys(polys, boxes);
  if (!use.length) return null;
  const base = use[0].rings[0];
  const cLon = (base.minLon + base.maxLon) / 2;
  const cLat = base.pts.reduce((s, p) => s + p[1], 0) / base.pts.length;
  const KM_PER_DEG = 111.32;
  const kx = Math.cos((cLat * Math.PI) / 180) * KM_PER_DEG;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const rings = [];
  for (const u of use) {
    for (let i = 0; i < u.rings.length; i++) {
      const r = u.rings[i];
      const rc = (r.minLon + r.maxLon) / 2;
      let shift = 0;
      while (rc + shift - cLon > 180) shift -= 360;
      while (rc + shift - cLon < -180) shift += 360;
      const pts = r.pts.map((p) => [(p[0] + shift - cLon) * kx, -(p[1] - cLat) * KM_PER_DEG]);
      if (i === 0) {
        for (const [x, y] of pts) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      rings.push(pts);
    }
  }
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const centeredRings = rings.map((pts) => pts.map(([x, y]) => [x - midX, y - midY]));
  return {
    rings: centeredRings,
    widthKm: Math.max(1, maxX - minX),
    heightKm: Math.max(1, maxY - minY),
    totalKm2
  };
}

function ringsKmToSvgPath(rings, pxPerKm, cx = 0, cy = 0) {
  let d = '';
  for (const pts of rings) {
    const step = Math.max(1, Math.floor(pts.length / 360));
    let first = true;
    for (let i = 0; i < pts.length; i += step) {
      const x = (pts[i][0] * pxPerKm + cx).toFixed(1);
      const y = (pts[i][1] * pxPerKm + cy).toFixed(1);
      d += `${first ? 'M' : 'L'}${x} ${y}`;
      first = false;
    }
    d += 'Z';
  }
  return d;
}

/**
 * Builds an equal-scale (true-size km) overlay comparing target country vs Japan.
 * Both shapes share the exact same pxPerKm scale so users can drag & rotate Japan over any nation.
 */
export function buildTrueSizeOverlayData(targetFeat, jpFeat, { targetBoxes = null, jpBoxes = null, width = 320, height = 220 } = {}) {
  if (!targetFeat || !jpFeat) return null;
  const tProj = projectPolysToLocalKm(targetFeat, targetBoxes);
  const jProj = projectPolysToLocalKm(jpFeat, jpBoxes);
  if (!tProj || !jProj) return null;

  const pad = 20;
  const maxWKm = Math.max(tProj.widthKm, jProj.widthKm);
  const maxHKm = Math.max(tProj.heightKm, jProj.heightKm);
  const pxPerKm = Math.min((width - pad * 2) / maxWKm, (height - pad * 2) / maxHKm);

  // Pick a clean human-readable scale bar length
  const niceKmSteps = [50, 100, 200, 500, 1000, 2000, 3000, 5000];
  let scaleBarKm = 500;
  for (const km of niceKmSteps) {
    const px = km * pxPerKm;
    if (px >= 42 && px <= 120) {
      scaleBarKm = km;
      break;
    }
    if (px < 42) scaleBarKm = km;
  }

  return {
    width,
    height,
    cx: width / 2,
    cy: height / 2,
    pxPerKm,
    targetPath: ringsKmToSvgPath(tProj.rings, pxPerKm, width / 2, height / 2),
    japanPath: ringsKmToSvgPath(jProj.rings, pxPerKm, 0, 0),
    targetKm2: tProj.totalKm2,
    japanKm2: jProj.totalKm2,
    targetSpanKm: Math.round(Math.max(tProj.widthKm, tProj.heightKm)),
    scaleBarKm,
    scaleBarPx: Math.round(scaleBarKm * pxPerKm)
  };
}

export function getEnglishCountryName(item) {
  if (!item || item.category !== 'country') return '';
  if (ID_TO_TOPO[item.id]) return ID_TO_TOPO[item.id];
  const feat = findFeatureForItem(item);
  return feat?.name || '';
}

let cachedJpKmRings = null;
/**
 * Returns Japan's main islands (top 5 polygons) as local [eastKm, northKm] rings
 * anchored at (36.2°N, 138.2°E), resampled to <=90 pts/ring for smooth 3D Mercator projection.
 */
export function getJapanLocalKmRings() {
  if (cachedJpKmRings) return cachedJpKmRings;
  if (!shapesReady()) return null;
  const jpFeat = FEATURES.find((f) => f.id === '392' || f.name === 'Japan');
  if (!jpFeat) return null;
  const cLat = 36.2;
  const cLon = 138.2;
  const KM_PER_DEG = 111.32;
  const kx = Math.cos((cLat * Math.PI) / 180) * KM_PER_DEG;
  const ranked = jpFeat.polygons
    .map((rings) => ({ outer: rings[0], area: polyArea(rings) }))
    .filter((x) => x.outer && x.outer.pts && x.outer.pts.length >= 4)
    .sort((a, b) => b.area - a.area)
    .slice(0, 5);
  cachedJpKmRings = ranked.map(({ outer }) => {
    const pts = outer.pts;
    const step = Math.max(1, Math.ceil(pts.length / 90));
    const out = [];
    for (let i = 0; i < pts.length; i += step) {
      let lon = pts[i][0];
      while (lon - cLon > 180) lon -= 360;
      while (lon - cLon < -180) lon += 360;
      out.push([(lon - cLon) * kx, (pts[i][1] - cLat) * KM_PER_DEG]);
    }
    return out;
  });
  return cachedJpKmRings;
}
