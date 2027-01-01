// Shared coordinate projection, great-circle distance, and timezone math
// Unified global Mercator projection matching all 2,226 MAP_ITEMS:
//   lon = (x / 100) * 360 - 180
//   y = 64.0 - 28.23 * ln(tan(pi/4 + lat/2))

export const MERCATOR_EQ_Y = 64.0;
export const MERCATOR_SCALE = 28.23;

export const Y_LAT_KNOTS_LEFT = [
  [0.0, 86.0],
  [6.0, 78.2],
  [21.0, 64.1],
  [31.0, 51.5],
  [41.0, 35.7],
  [50.0, 18.5],
  [59.5, 0.0],
  [73.5, -33.9],
  [82.0, -45.0],
  [88.0, -56.0],
  [95.0, -68.0],
  [100.0, -82.0]
];

export const Y_LAT_KNOTS_RIGHT = [
  [0.0, 86.0],
  [5.0, 79.0],
  [10.0, 72.0],
  [20.0, 64.0],
  [30.0, 49.3],
  [35.0, 40.7],
  [40.0, 34.0],
  [46.0, 20.4],
  [54.0, 0.0],
  [58.0, -13.0],
  [64.0, -22.9],
  [70.5, -34.6],
  [78.0, -43.0],
  [88.0, -54.0],
  [95.0, -68.0],
  [100.0, -82.0]
];

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function interpKnotsLatToY(knots, lat) {
  const l = clamp(lat, -82, 86);
  for (let i = 0; i < knots.length - 1; i++) {
    const [y0, l0] = knots[i];
    const [y1, l1] = knots[i + 1];
    if (l <= l0 && l >= l1) {
      const t = (l - l0) / (l1 - l0);
      return y0 + t * (y1 - y0);
    }
  }
  return 56;
}

export function sheetXYToLatLon(_sheet, xPct, yPct) {
  const lon = ((clamp(xPct, 0, 100) / 100) * 360) - 180;
  const mercY = (MERCATOR_EQ_Y - clamp(yPct, 0, 100)) / MERCATOR_SCALE;
  const lat = clamp((2 * Math.atan(Math.exp(mercY)) - Math.PI / 2) * (180 / Math.PI), -85, 85);
  return { lat, lon };
}

export function latLonToSheetXY(lat, lon) {
  const normLon = ((lon + 180) % 360 + 360) % 360 - 180;
  const x = clamp(((normLon + 180) / 360) * 100, 0, 100);
  const clampedLat = clamp(lat, -85, 85);
  const latRad = (clampedLat * Math.PI) / 180;
  const mercY = Math.log(Math.tan(Math.PI / 4 + latRad / 2));
  const y = clamp(MERCATOR_EQ_Y - MERCATOR_SCALE * mercY, 0, 100);
  const sheet = normLon >= -24.6 && normLon <= 152.0 ? 'left' : 'right';
  return { sheet, x, y };
}

export function latToYPctBySheet(lat, sheet) {
  return sheet === 'right'
    ? interpKnotsLatToY(Y_LAT_KNOTS_RIGHT, lat)
    : interpKnotsLatToY(Y_LAT_KNOTS_LEFT, lat);
}

/**
 * Matches Three.js SphereGeometry(radius, segW, segH) equirectangular UV mapping:
 * u = (lon + 180) / 360, v = (lat + 90) / 180
 */
export function latLonToVec3(lat, lon, radius, target) {
  const latRad = (lat * Math.PI) / 180;
  const lonRad = (lon * Math.PI) / 180;
  const cosLat = Math.cos(latRad);
  const x = radius * cosLat * Math.cos(lonRad);
  const y = radius * Math.sin(latRad);
  const z = -radius * cosLat * Math.sin(lonRad);
  if (target) {
    target.set(x, y, z);
    return target;
  }
  return { x, y, z };
}

export function vec3ToLatLon(v) {
  const r = Math.hypot(v.x, v.y, v.z) || 1;
  const lat = (Math.asin(clamp(v.y / r, -1, 1)) * 180) / Math.PI;
  const lon = (Math.atan2(-v.z, v.x) * 180) / Math.PI;
  return { lat, lon };
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const OFFICIAL_UTC_OFFSETS = {
  // Fractional zones (30m / 45m)
  in: 5.5, lk: 5.5, np: 5.75, ir: 3.5, af: 4.5, mm: 6.5,
  // Asia & Pacific
  jp: 9, tokyo: 9, osaka: 9, sapporo: 9, fukuoka: 9, kr: 9, kp: 9, pw: 9, tl: 9,
  cn: 8, beijing: 8, shanghai: 8, tw: 8, ph: 8, my: 8, sg: 8, mn: 8, bn: 8,
  th: 7, vn: 7, kh: 7, laos: 7, id: 7,
  bd: 6, bt: 6, kg: 6,
  pk: 5, uz: 5, tm: 5, tj: 5, kz: 5, mv: 5,
  ae: 4, om: 4, az: 4, am: 4, ge: 4, mu: 4, sc: 4,
  // Europe, Middle East & Africa
  ru: 3, moscow: 3, tr: 3, sa: 3, iq: 3, kw: 3, bh: 3, qa: 3, ye: 3, jo: 3, sy: 3,
  ke: 3, et: 3, tz: 3, ug: 3, mg: 3, so: 3,
  gr: 2, fi: 2, ee: 2, lv: 2, lt: 2, ua: 2, md: 2, ro: 2, bg: 2, cy: 2, lb: 2, il: 2,
  eg: 2, cairo: 2, ly: 2, sd: 2, za: 2, capetown: 2, zm: 2, zw: 2, bw: 2, mz: 2, na: 2, rw: 2,
  fr: 1, paris: 1, es: 1, de: 1, it: 1, nl: 1, be: 1, lu: 1, ch: 1, at: 1, pl: 1, cz: 1,
  sk: 1, hu: 1, si: 1, hr: 1, ba: 1, rs: 1, me: 1, mk: 1, al: 1, no: 1, se: 1, dk: 1,
  mt: 1, mc: 1, ad: 1, li: 1, sm: 1, va: 1, dz: 1, tn: 1, ma: 1, ng: 1, cm: 1, cd: 1,
  ao: 1, ga: 1, td: 1, ne: 1,
  uk: 0, london: 0, ie: 0, pt: 0, is: 0, gh: 0, sn: 0, ml: 0, ci: 0, bf: 0, gn: 0,
  sl: 0, lr: 0, mr: 0, gm: 0, tg: 0,
  cv: -1, gl: -2,
  // Americas
  br: -3, rio: -3, ar: -3, buenos: -3, uy: -3, sr: -3,
  cl: -4, bo: -4, py: -4, ve: -4, gy: -4, do: -4, tt: -4, bb: -4,
  ny: -5, pe: -5, co: -5, ec: -5, pa: -5, cu: -5, jm: -5, ht: -5, bs: -5,
  us: -6, ca: -5, mx: -6, cr: -6, gt: -6, hn: -6, sv: -6, ni: -6, bz: -6,
  sf: -8, la: -8, alaska: -9, hawaii: -10,
  // Oceania
  au: 10, sydney: 10, pg: 10, sb: 11, vu: 11, nz: 12, auckland: 12, fj: 12, mh: 12,
  nr: 12, ki: 12, to: 13, ws: 13
};

export function lonToUtcOffset(lon) {
  if (lon === 180) return 12;
  if (lon === -180) return -12;
  return Math.round(lon / 15);
}

export function resolveItemUtcOffset(item) {
  if (!item) return 0;
  if (Object.prototype.hasOwnProperty.call(OFFICIAL_UTC_OFFSETS, item.id)) {
    return OFFICIAL_UTC_OFFSETS[item.id];
  }
  return lonToUtcOffset(item.lonBand);
}

export function formatUtc(offset) {
  const totalMins = Math.round(offset * 60);
  if (totalMins === 0) return 'UTC±0';
  const sign = totalMins > 0 ? '+' : '-';
  const abs = Math.abs(totalMins);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, '0')}`;
}

export function formatJstDiff(offset) {
  const diffMins = Math.round((offset - 9) * 60);
  if (diffMins === 0) return '日本と同じ (0時間)';
  const sign = diffMins > 0 ? '+' : '-';
  const abs = Math.abs(diffMins);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (m === 0) return `日本より ${sign}${h}時間`;
  return `日本より ${sign}${h}時間${m}分`;
}

export function formatShortJstDiff(offset) {
  const diffMins = Math.round((offset - 9) * 60);
  if (diffMins === 0) return '時差0';
  const val = diffMins / 60;
  const formatted = Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return `時差${val > 0 ? '+' : ''}${formatted}h`;
}

export function initialBearingDeg(lat1, lon1, lat2, lon2) {
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const COMPASS_DIRS_8 = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
export function bearingToJaDir(deg) {
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return COMPASS_DIRS_8[idx];
}

export function getAntipode(lat, lon) {
  const antiLat = clamp(-lat, -85, 85);
  let antiLon = lon > 0 ? lon - 180 : lon + 180;
  if (antiLon > 180) antiLon -= 360;
  if (antiLon < -180) antiLon += 360;
  return { lat: antiLat, lon: antiLon };
}
