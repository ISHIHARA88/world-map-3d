// 非重複シャッフルバッグ（問題のかぶり防止・localStorage永続化）

const STORAGE_KEY = 'world_map_3d_deck_bags_v1';
const memFallback = {};

export function shuffleArray(arr) {
  const a = Array.isArray(arr) ? arr.slice() : [];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function loadBags() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch (_) {}
  return { ...memFallback };
}

function saveBags(bags) {
  Object.assign(memFallback, bags);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bags));
    }
  } catch (_) {}
}

/**
 * Draws `count` unique items from `pool` without repeating previously drawn IDs
 * until the entire pool for `bagKey` has been exhausted.
 */
export function drawFromBag(bagKey, pool, count, getId = (x) => x.id) {
  if (!Array.isArray(pool) || pool.length === 0 || count <= 0) return [];
  const n = Math.min(count, pool.length);
  const bags = loadBags();
  const prevSeen = Array.isArray(bags[bagKey]) ? bags[bagKey] : [];
  const seenSet = new Set(prevSeen);

  const unseen = [];
  const seen = [];
  const poolIds = new Set();
  for (const item of pool) {
    const id = String(getId(item));
    if (poolIds.has(id)) continue;
    poolIds.add(id);
    if (seenSet.has(id)) seen.push(item);
    else unseen.push(item);
  }

  let picked;
  let nextSeen;
  if (unseen.length >= n) {
    picked = shuffleArray(unseen).slice(0, n);
    nextSeen = prevSeen.filter((id) => poolIds.has(String(id))).concat(picked.map((x) => String(getId(x))));
  } else {
    const first = shuffleArray(unseen);
    const need = n - first.length;
    const rest = shuffleArray(seen).slice(0, need);
    picked = first.concat(rest);
    // Keep all items drawn this round in the reset bag so the very next round doesn't repeat them
    nextSeen = picked.map((x) => String(getId(x)));
  }

  bags[bagKey] = nextSeen;
  saveBags(bags);
  return picked;
}

export function resetBag(bagKey) {
  const bags = loadBags();
  if (bagKey) delete bags[bagKey];
  else {
    for (const k of Object.keys(bags)) delete bags[k];
  }
  saveBags(bags);
}
