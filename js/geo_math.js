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

export function lonToUtcOffset(lon) {
  if (lon === 180) return 12;
  if (lon === -180) return -12;
  return Math.round(lon / 15);
}

export function formatUtc(offset) {
  if (offset === 0) return 'UTC±0';
  return offset > 0 ? `UTC+${offset}` : `UTC${offset}`;
}

export function formatJstDiff(offset) {
  const diff = offset - 9;
  if (diff === 0) return '日本と同じ (0時間)';
  return diff > 0 ? `日本より +${diff}時間` : `日本より ${diff}時間`;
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
