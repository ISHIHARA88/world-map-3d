// 3D地球儀 直接タップ型「ピンポイント地理ゲーム」（非重複バッグ・連続コンボ・詳細距離判定・非遮蔽HUD）
import { MAP_ID_TO_C50 } from './countries_50.js';
import { drawFromBag, shuffleArray } from './deck_bag.js';

const ICONIC_CITY_IDS = [
  'tokyo', 'osaka', 'sapporo', 'fukuoka', 'beijing', 'shanghai', 'hongkong', 'seoul',
  'bangkok', 'singapore_city', 'delhi', 'mumbai', 'dubai', 'istanbul', 'moscow',
  'london', 'paris', 'rome', 'madrid', 'berlin', 'athens', 'cairo', 'capetown', 'nairobi',
  'ny', 'la', 'sf', 'chicago', 'hawaii', 'mexico_city', 'rio', 'buenos', 'sydney', 'auckland'
];

const MAJOR_NATURE_IDS = [
  'pacific', 'atlantic_l', 'atlantic_r', 'indian', 'arctic', 'southern',
  'sea_japan', 'sea_southchina', 'sea_mediterranean', 'sea_red', 'sea_persian',
  'canal_suez', 'canal_panama', 'drake', 'lake_caspian', 'lake_baikal', 'lake_superior',
  'lake_titicaca', 'lake_victoria', 'isl_hokkaido', 'isl_honshu', 'isl_greenland'
];

const MAJOR_OCEAN_IDS = new Set(['pacific', 'atlantic_l', 'atlantic_r', 'indian', 'arctic', 'southern']);

const COUNTRY_NAME_TO_ID = new Map();

function buildCountryNameIndex(mapItems) {
  COUNTRY_NAME_TO_ID.clear();
  for (const it of mapItems) {
    if (it.category === 'country') {
      const clean = it.name.replace(/[（(][^）)]*[）)]/g, '').trim();
      if (clean) COUNTRY_NAME_TO_ID.set(clean, it.id);
      COUNTRY_NAME_TO_ID.set(it.name, it.id);
    }
  }
}

function groupKeyFor(item) {
  if (!item) return '';
  if (item.category === 'country') return `c:${item.id}`;
  const tags = item.tags || [];
  for (const t of tags) {
    if (COUNTRY_NAME_TO_ID.has(t)) return `c:${COUNTRY_NAME_TO_ID.get(t)}`;
  }
  return `i:${item.id}`;
}

function allowanceKmFor(item) {
  if (!item || item.category === 'country' || item.category === 'city') return 0;
  if (item.category === 'ocean') {
    if (MAJOR_OCEAN_IDS.has(item.id)) return 450;
    if (item.id.startsWith('canal_') || /海峡|運河/.test(item.name)) return 85;
    return 240;
  }
  if (item.category === 'landform') return 220;
  if (item.category === 'lake' || item.category === 'island') return 120;
  return 0;
}

function pointToSegKm(lat, lon, lat1, lon1, lat2, lon2) {
  const KM_PER_DEG = 111.32;
  const kx = Math.max(0.08, Math.cos((lat * Math.PI) / 180)) * KM_PER_DEG;
  const normDelta = (d) => ((d + 540) % 360) - 180;
  const ax = normDelta(lon1 - lon) * kx;
  const ay = (lat1 - lat) * KM_PER_DEG;
  const bx = normDelta(lon2 - lon) * kx;
  const by = (lat2 - lat) * KM_PER_DEG;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(ax, ay);
  const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function minPolygonDistKm(lat, lon, feat) {
  if (!feat || !Array.isArray(feat.polygons)) return Infinity;
  const topRings = feat.polygons
    .map((rings) => rings[0])
    .filter((r) => r && r.pts && r.pts.length >= 3)
    .slice(0, 12);
  let best = Infinity;
  for (const outer of topRings) {
    const pts = outer.pts;
    const n = pts.length;
    const step = Math.max(1, Math.ceil(n / 360));
    for (let i = 0; i < n; i += step) {
      const a = pts[i];
      const b = pts[(i + step) % n];
      const d = pointToSegKm(lat, lon, a[1], a[0], b[1], b[0]);
      if (d < best) best = d;
    }
  }
  return best;
}

function catLabelFor(item) {
  if (!item) return '';
  switch (item.category) {
    case 'country': return '国・地域';
    case 'city': return '都市';
    case 'ocean': return /運河|海峡/.test(item.name) ? '運河・海峡' : '海・海洋';
    case 'lake': return '湖';
    case 'island': return '島・諸島';
    case 'landform': return '地形・山脈';
    default: return '地理スポット';
  }
}

function firstSentence(text, maxLen = 68) {
  const s = String(text || '').trim();
  if (!s) return '';
  const m = s.match(/^[^。]+。/);
  const out = m ? m[0] : s;
  return out.length > maxLen ? `${out.slice(0, maxLen - 1)}…` : out;
}

export function createGeoChallenge3D({
  hudMountEl,
  mapItems,
  getStage3d,
  findCountryIdAtLatLon,
  findFeatureForItem,
  resolveItemLatLon,
  haversineKm,
  initialBearingDeg,
  bearingToJaDir,
  extractReadingMeta,
  getEnglishCountryName,
  playSound,
  getBestScore,
  onBestScore,
  onActiveChange,
  onJumpSpot,
  onExit
}) {
  const byId = new Map(mapItems.map((i) => [i.id, i]));
  buildCountryNameIndex(mapItems);

  const st = {
    active: false,
    difficulty: 'easy', // 'easy' | 'normal' | 'hard'
    catMode: 'all', // 'all' | 'country' | 'city' | 'nature'
    totalRounds: 5, // 5 | 10
    deck: [],
    round: 0,
    score: 0,
    streak: 0,
    maxStreak: 0,
    phase: 'aim', // 'aim' | 'result' | 'finish'
    roundStartMs: 0,
    hintUsed: false,
    lastResult: null,
    history: []
  };

  function getEasySet() {
    const ids = new Set(Object.keys(MAP_ID_TO_C50));
    for (const id of ICONIC_CITY_IDS) if (byId.has(id)) ids.add(id);
    for (const id of MAJOR_NATURE_IDS) if (byId.has(id)) ids.add(id);
    return Array.from(ids).map((id) => byId.get(id)).filter(Boolean);
  }

  function buildPool(diff, catMode) {
    let base;
    if (diff === 'easy') {
      base = getEasySet();
    } else if (diff === 'normal') {
      const easyIds = new Set(getEasySet().map((i) => i.id));
      base = mapItems.filter((i) => {
        if (!i || i.category === 'feature') return false;
        if (easyIds.has(i.id)) return true;
        if (i.category === 'country' && !i.id.startsWith('x_') && i.summary) return true;
        if ((i.category === 'ocean' || i.category === 'lake' || i.category === 'island' || i.category === 'landform') && !i.id.startsWith('cx_') && i.summary) return true;
        if (i.category === 'city' && !i.id.startsWith('cx_') && (i.tags || []).includes('首都')) return true;
        return false;
      });
    } else {
      base = mapItems.filter((i) => {
        if (!i || i.category === 'feature') return false;
        if (i.category === 'country') return true;
        return !i.id.startsWith('cx_');
      });
    }

    if (catMode === 'country') base = base.filter((i) => i.category === 'country');
    else if (catMode === 'city') base = base.filter((i) => i.category === 'city');
    else if (catMode === 'nature') base = base.filter((i) => i.category === 'ocean' || i.category === 'lake' || i.category === 'island' || i.category === 'landform');

    if (base.length < st.totalRounds) {
      base = mapItems.filter((i) => {
        if (!i || i.category === 'feature') return false;
        if (catMode === 'country') return i.category === 'country';
        if (catMode === 'city') return i.category === 'city' && !i.id.startsWith('cx_');
        if (catMode === 'nature') return ['ocean', 'lake', 'island', 'landform'].includes(i.category) && !i.id.startsWith('cx_');
        return true;
      });
    }
    return base;
  }

  function buildDeck(diff, catMode, totalRounds) {
    const pool = buildPool(diff, catMode);
    const bagKey = `geo3d:${diff}:${catMode}`;
    const candidateBatch = drawFromBag(bagKey, pool, Math.min(pool.length, Math.max(totalRounds * 2, totalRounds + 6)), (x) => x.id);
    const picked = [];
    const usedGroups = new Set();
    for (const item of candidateBatch) {
      if (picked.length >= totalRounds) break;
      const gk = groupKeyFor(item);
      if (usedGroups.has(gk)) continue;
      usedGroups.add(gk);
      picked.push(item);
    }
    if (picked.length < totalRounds) {
      const chosenIds = new Set(picked.map((x) => x.id));
      for (const item of shuffleArray(pool)) {
        if (picked.length >= totalRounds) break;
        if (chosenIds.has(item.id)) continue;
        picked.push(item);
        chosenIds.add(item.id);
      }
    }
    return picked;
  }

  function rankForScore(score, maxScore) {
    const pct = maxScore > 0 ? score / maxScore : 0;
    if (pct >= 0.85) return { label: 'S', title: '地球儀マスター', color: 'text-amber-300' };
    if (pct >= 0.65) return { label: 'A', title: '世界ナビゲーター', color: 'text-lime-300' };
    if (pct >= 0.42) return { label: 'B', title: '大陸エクスプローラー', color: 'text-sky-300' };
    return { label: 'C', title: '見習いトラベラー', color: 'text-slate-100' };
  }

  function readingCaption(item) {
    if (!item || !extractReadingMeta) return '';
    const en = getEnglishCountryName ? getEnglishCountryName(item) : '';
    const meta = extractReadingMeta(item, en);
    return [meta.furigana, meta.englishName].filter(Boolean).join(' · ');
  }

  function buildProgressDots() {
    const dots = [];
    for (let i = 0; i < st.deck.length; i++) {
      let cls = 'bg-white/20';
      if (i < st.history.length) {
        const h = st.history[i];
        cls = h.basePts >= 800 ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]'
          : h.basePts >= 450 ? 'bg-amber-400'
            : 'bg-rose-400';
      } else if (i === st.round && st.phase !== 'finish') {
        cls = 'bg-white ring-2 ring-amber-300/75';
      }
      dots.push(`<span class="inline-block w-2 h-2 rounded-full ${cls} transition-colors"></span>`);
    }
    return dots.join('');
  }

  function renderTopBar(cur) {
    const diffBtns = [
      { id: 'easy', label: '初級' },
      { id: 'normal', label: '中級' },
      { id: 'hard', label: '上級' }
    ].map((d) => `<button type="button" data-gc-diff="${d.id}" class="px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition whitespace-nowrap ${
      st.difficulty === d.id ? 'bg-amber-400 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-slate-100'
    }">${d.label}</button>`).join('');

    const catBtns = [
      { id: 'all', label: '総合' },
      { id: 'country', label: '国' },
      { id: 'city', label: '都市' },
      { id: 'nature', label: '自然' }
    ].map((c) => `<button type="button" data-gc-cat="${c.id}" class="px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition whitespace-nowrap ${
      st.catMode === c.id ? 'bg-sky-400 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-slate-100'
    }">${c.label}</button>`).join('');

    const roundBtns = [5, 10].map((r) => `<button type="button" data-gc-rounds="${r}" class="px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition whitespace-nowrap ${
      st.totalRounds === r ? 'bg-lime-300 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-slate-100'
    }">${r}問</button>`).join('');

    const streakHtml = st.streak >= 2
      ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[10px] font-extrabold text-amber-200 tabular-nums"><i data-lucide="flame" class="w-3 h-3 text-amber-300" stroke-width="2.2"></i>${st.streak}連続</span>`
      : '';

    const cap = cur ? readingCaption(cur) : '';
    const autoRegionHint = st.difficulty === 'easy' || st.hintUsed;
    const hintText = cur
      ? `${catLabelFor(cur)}${autoRegionHint ? ` · ${cur.region}` : ''}${st.hintUsed && cur.tokyoDir && cur.tokyoDir !== '中心' ? ` · 東京から${cur.tokyoDir}` : ''}${st.hintUsed && cur.summary ? ` — ${firstSentence(cur.summary, 42)}` : ''}`
      : '';

    return `
      <div class="pointer-events-auto absolute top-2.5 left-2.5 right-2.5 sm:right-[108px] rounded-2xl bg-slate-950/90 border border-amber-300/40 backdrop-blur-md px-3 py-2 text-slate-100 shadow-2xl space-y-1.5">
        <div class="flex items-center justify-between gap-1.5 flex-wrap">
          <div class="flex items-center gap-2 text-[11px] font-bold tabular-nums">
            <span class="inline-flex items-center gap-1">${buildProgressDots()}</span>
            <span class="text-amber-200">${st.phase === 'finish' ? '終了' : `${st.round + 1}/${st.deck.length}`}</span>
            <span class="text-white">${st.score.toLocaleString()} pt</span>
            ${streakHtml}
          </div>
          <div class="flex items-center gap-1 flex-wrap">
            <span class="inline-flex items-center gap-0.5">${catBtns}</span>
            <span class="inline-flex items-center gap-0.5 ml-0.5">${diffBtns}</span>
            <span class="hidden sm:inline-flex items-center gap-0.5 ml-0.5">${roundBtns}</span>
            <button type="button" data-gc-act="exit" class="ml-1 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-[10px] font-bold text-slate-100 cursor-pointer whitespace-nowrap">終了</button>
          </div>
        </div>
        ${st.phase === 'aim' && cur ? `
          <div class="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
            <div class="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span class="text-sm sm:text-base font-extrabold text-white leading-tight">「${cur.name}」はどこ？</span>
              ${cap ? `<span class="text-[10px] sm:text-[11px] font-medium text-amber-200/90 truncate">${cap}</span>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="hidden md:inline text-[10px] font-semibold text-lime-200 max-w-[240px] truncate">${hintText}</span>
              ${(!st.hintUsed && st.difficulty !== 'easy') ? `
                <button type="button" data-gc-act="hint" class="px-2 py-0.5 rounded-md bg-sky-500/25 hover:bg-sky-500/40 border border-sky-300/45 text-[10px] font-bold text-sky-100 cursor-pointer whitespace-nowrap">ヒント (-80pt)</button>
              ` : `
                <span class="md:hidden text-[10px] font-semibold text-lime-200 truncate max-w-[140px]">${catLabelFor(cur)}${autoRegionHint ? `·${cur.region}` : ''}</span>
              `}
            </div>
          </div>
          ${st.hintUsed ? `<div class="md:hidden text-[10px] text-lime-200 leading-snug">${hintText}</div>` : ''}
        ` : ''}
      </div>
    `;
  }

  function render() {
    if (!hudMountEl) return;
    if (!st.active) {
      hudMountEl.classList.add('hidden');
      hudMountEl.innerHTML = '';
      return;
    }
    hudMountEl.classList.remove('hidden');
    const cur = st.deck[st.round];
    const best = getBestScore ? getBestScore() : 0;
    const maxScore = st.deck.length * 1000;

    let dockHtml = '';
    if (st.phase === 'result' && st.lastResult && cur) {
      const r = st.lastResult;
      const badgeCls = r.basePts >= 800
        ? 'bg-emerald-500/25 border-emerald-300/60 text-emerald-200'
        : r.basePts >= 450
          ? 'bg-amber-500/25 border-amber-300/60 text-amber-200'
          : 'bg-rose-500/25 border-rose-300/60 text-rose-200';
      const bonusParts = [];
      if (r.streakBonus > 0) bonusParts.push(`連続 +${r.streakBonus}`);
      if (r.speedBonus > 0) bonusParts.push(`スピード +${r.speedBonus}`);
      if (r.hintPenalty > 0) bonusParts.push(`ヒント -${r.hintPenalty}`);
      dockHtml = `
        <div class="pointer-events-auto absolute bottom-14 left-2.5 right-2.5 sm:left-auto sm:right-3 sm:w-[404px] rounded-2xl bg-slate-950/95 border border-amber-300/45 backdrop-blur-md p-3.5 text-slate-100 shadow-2xl space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="space-y-1 min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-2 py-0.5 rounded-full border text-[11px] font-extrabold ${badgeCls}">${r.verdict}</span>
                <span class="text-xs font-extrabold text-white tabular-nums">誤差 ${r.errKm.toLocaleString()} km</span>
                <span class="text-xs font-extrabold text-amber-200 tabular-nums">+${r.totalPts} pt</span>
              </div>
              ${bonusParts.length ? `<div class="text-[10px] text-lime-200 tabular-nums">${bonusParts.join(' · ')}</div>` : ''}
            </div>
            <button type="button" data-gc-act="next" class="shrink-0 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap">${st.round + 1 >= st.deck.length ? '結果を見る' : '次へ →'}</button>
          </div>
          <div class="text-[11px] text-slate-200 leading-snug">
            <span class="font-bold text-rose-200">正解：${cur.name}</span>
            ${r.guessFeedback ? `<span class="text-slate-300"> ／ ${r.guessFeedback}</span>` : ''}
          </div>
          ${cur.summary ? `<div class="text-[10px] text-slate-300 leading-relaxed pt-1 border-t border-white/10">${firstSentence(cur.summary, 74)}</div>` : ''}
        </div>
      `;
    } else if (st.phase === 'finish') {
      const rk = rankForScore(st.score, maxScore);
      const bestShown = Math.max(best, st.score);
      dockHtml = `
        <div class="pointer-events-auto absolute bottom-14 left-2.5 right-2.5 sm:left-auto sm:right-3 sm:w-[432px] rounded-2xl bg-slate-950/95 border border-amber-300/50 backdrop-blur-md p-4 text-slate-100 shadow-2xl space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/55 text-xl font-extrabold ${rk.color}">${rk.label}</span>
              <div>
                <div class="text-sm font-extrabold text-white tabular-nums">${st.score.toLocaleString()} pt <span class="text-[11px] font-semibold text-slate-300">/ ${maxScore.toLocaleString()}</span></div>
                <div class="text-[11px] text-amber-200">称号：${rk.title} · 最大連続 ${st.maxStreak} · 最高 ${bestShown.toLocaleString()} pt</div>
              </div>
            </div>
            <button type="button" data-gc-act="restart" class="shrink-0 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap">もう一度</button>
          </div>
          <div class="flex flex-wrap gap-1.5 text-[10px] max-h-[88px] overflow-y-auto thin-scroll">
            ${st.history.map((h) => `<button type="button" data-gc-jump="${h.id}" class="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/25 border border-white/15 text-slate-100 cursor-pointer transition tabular-nums">${h.name}: ${h.errKm === 0 ? '命中' : `${h.errKm.toLocaleString()}km`} (+${h.pts})</button>`).join('')}
          </div>
          <div class="text-[10px] text-slate-300 flex items-center justify-between">
            <span>各地名チップをタップで解説へ移動</span>
            <button type="button" data-gc-act="exit" class="underline font-semibold text-slate-200 hover:text-white cursor-pointer">終了して地図へ</button>
          </div>
        </div>
      `;
    }

    hudMountEl.innerHTML = `${renderTopBar(cur)}${dockHtml}`;
    if (window.lucide) window.lucide.createIcons();
  }

  function start(diff = st.difficulty, catMode = st.catMode, totalRounds = st.totalRounds) {
    st.difficulty = diff;
    st.catMode = catMode;
    st.totalRounds = totalRounds;
    st.active = true;
    st.deck = buildDeck(diff, catMode, totalRounds);
    st.round = 0;
    st.score = 0;
    st.streak = 0;
    st.maxStreak = 0;
    st.phase = 'aim';
    st.roundStartMs = Date.now();
    st.hintUsed = false;
    st.lastResult = null;
    st.history = [];
    if (onActiveChange) onActiveChange(true);
    const s3 = getStage3d();
    if (s3) {
      s3.setStageMode('globe');
      s3.setChallengeMode(true);
      s3.resetWorldOverview();
    }
    render();
  }

  function stop(skipExitCallback = false) {
    if (!st.active) return;
    st.active = false;
    if (onActiveChange) onActiveChange(false);
    const s3 = getStage3d();
    if (s3) {
      s3.setChallengeMode(false);
    }
    render();
    if (!skipExitCallback && onExit) onExit();
  }

  function advanceRound() {
    if (st.round + 1 >= st.deck.length) {
      st.phase = 'finish';
      if (onBestScore) onBestScore(st.score);
      if (playSound) playSound('finish');
      render();
    } else {
      st.round += 1;
      st.phase = 'aim';
      st.hintUsed = false;
      st.roundStartMs = Date.now();
      st.lastResult = null;
      const s3 = getStage3d();
      if (s3) {
        s3.clearChallengeOverlay();
        s3.resetWorldOverview();
      }
      render();
    }
  }

  function handleGlobeTap({ lat, lon }) {
    if (!st.active || st.phase !== 'aim') return false;
    const target = st.deck[st.round];
    if (!target) return false;
    const tGeo = resolveItemLatLon(target);
    const tFeat = target.category === 'country' ? findFeatureForItem(target) : null;
    const rawCenterDist = haversineKm(lat, lon, tGeo.lat, tGeo.lon);

    const hitId = findCountryIdAtLatLon ? findCountryIdAtLatLon(lat, lon) : null;
    const hitItem = hitId ? byId.get(hitId) : null;
    const guessFeat = (hitItem && hitItem.id !== target.id && hitItem.category === 'country')
      ? findFeatureForItem(hitItem)
      : null;

    let errKm = Math.round(rawCenterDist);
    let exactHit = false;

    if (target.category === 'country') {
      if (hitId === target.id) {
        errKm = 0;
        exactHit = true;
      } else if (tFeat) {
        const segDist = minPolygonDistKm(lat, lon, tFeat);
        if (segDist < errKm) errKm = Math.round(segDist);
        if (errKm <= 30) {
          errKm = 0;
          exactHit = true;
        }
      }
    } else {
      const allow = allowanceKmFor(target);
      if (allow > 0) {
        errKm = Math.max(0, Math.round(rawCenterDist - allow));
        if (errKm === 0) exactHit = true;
      }
    }

    const basePts = exactHit ? 1000 : Math.round(1000 * Math.exp(-errKm / 1700));
    const isHitStreak = exactHit || errKm <= 350 || basePts >= 750;
    if (isHitStreak) {
      st.streak += 1;
      if (st.streak > st.maxStreak) st.maxStreak = st.streak;
    } else {
      st.streak = 0;
    }
    const streakBonus = st.streak >= 2 ? Math.min(300, (st.streak - 1) * 100) : 0;
    const elapsedSec = Math.max(0, (Date.now() - st.roundStartMs) / 1000);
    const speedBonus = (errKm <= 500 && elapsedSec < 10) ? Math.round((10 - elapsedSec) * 12) : 0;
    const hintPenalty = st.hintUsed ? Math.min(80, Math.max(0, basePts - 50)) : 0;
    const totalPts = Math.max(0, basePts + streakBonus + speedBonus - hintPenalty);

    const verdict = exactHit ? 'PERFECT! 命中' : basePts >= 800 ? 'GREAT! ほぼ正解' : basePts >= 450 ? 'GOOD! おしい' : 'もう一歩！';

    let guessFeedback = '';
    if (!exactHit) {
      const dir = (initialBearingDeg && bearingToJaDir)
        ? bearingToJaDir(initialBearingDeg(lat, lon, tGeo.lat, tGeo.lon))
        : '';
      const placeStr = hitItem ? `${hitItem.name}付近` : '海上エリア';
      guessFeedback = `${placeStr}をタップ${dir ? `（正解は${dir}方向）` : ''}`;
    } else if (target.category === 'country') {
      guessFeedback = `${target.region}の領土に命中`;
    }

    st.score += totalPts;
    st.phase = 'result';
    st.lastResult = { errKm, basePts, streakBonus, speedBonus, hintPenalty, totalPts, verdict, exactHit, guessFeedback };
    st.history.push({ id: target.id, name: target.name, errKm, basePts, pts: totalPts });

    if (playSound) playSound(basePts >= 650 ? 'correct' : 'wrong');

    const guessLabel = hitItem
      ? (hitItem.id === target.id ? '命中！' : `予想: ${hitItem.name}`)
      : '予想地点';
    const s3 = getStage3d();
    if (s3) {
      s3.showChallengeResult({
        guessLatLon: { lat, lon },
        targetLatLon: tGeo,
        targetFeature: tFeat,
        guessFeature: guessFeat,
        guessLabel,
        targetLabel: target.name
      });
    }
    render();
    return true;
  }

  const onKeyDown = (e) => {
    if (!st.active || st.phase !== 'result') return;
    if (e.key === 'Enter' || e.key === ' ') {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') return;
      e.preventDefault();
      advanceRound();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  if (hudMountEl) {
    hudMountEl.addEventListener('click', (e) => {
      const jumpBtn = e.target.closest('[data-gc-jump]');
      if (jumpBtn) {
        const spotId = jumpBtn.dataset.gcJump;
        stop(true);
        if (onJumpSpot) onJumpSpot(spotId);
        return;
      }
      const diffBtn = e.target.closest('[data-gc-diff]');
      if (diffBtn) {
        start(diffBtn.dataset.gcDiff, st.catMode, st.totalRounds);
        return;
      }
      const catBtn = e.target.closest('[data-gc-cat]');
      if (catBtn) {
        start(st.difficulty, catBtn.dataset.gcCat, st.totalRounds);
        return;
      }
      const rndBtn = e.target.closest('[data-gc-rounds]');
      if (rndBtn) {
        start(st.difficulty, st.catMode, parseInt(rndBtn.dataset.gcRounds, 10) || 5);
        return;
      }
      const actBtn = e.target.closest('[data-gc-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.gcAct;
      if (act === 'exit') stop();
      else if (act === 'restart') start(st.difficulty, st.catMode, st.totalRounds);
      else if (act === 'hint') {
        if (!st.hintUsed && st.phase === 'aim') {
          st.hintUsed = true;
          render();
        }
      } else if (act === 'next') {
        advanceRound();
      }
    });
  }

  return {
    isActive: () => st.active,
    getPhase: () => st.phase,
    getDeckIds: () => st.deck.map((i) => i.id),
    start,
    stop,
    handleGlobeTap
  };
}
