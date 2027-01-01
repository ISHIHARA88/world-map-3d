// 3D地球儀 直接タップ型「ピンポイント地理ゲーム」（5問連続・誤差km採点）

const TOTAL_ROUNDS = 5;

const EASY_IDS = [
  'jp', 'us', 'fr', 'uk', 'au', 'br', 'eg', 'in', 'cn', 'it', 'es', 'de', 'ca', 'mx', 'ar',
  'kr', 'th', 'id', 'za', 'ru', 'tr', 'gr', 'nz', 'tokyo', 'ny', 'london'
];
const NORMAL_IDS = [
  'canal_suez', 'canal_panama', 'sea_mediterranean', 'sea_red', 'sea_persian',
  'lake_baikal', 'lake_caspian', 'lake_superior', 'cl', 'pe', 'no', 'se', 'fi', 'is', 'ke',
  'ma', 'ng', 'vn', 'ph', 'sa', 'ae', 'ir', 'ch', 'pt', 'pl', 'ua', 'cu', 'sg'
];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function minPolygonDistKm(lat, lon, feat, haversineKm) {
  if (!feat || !Array.isArray(feat.polygons)) return Infinity;
  let best = Infinity;
  for (const rings of feat.polygons) {
    const outer = rings[0];
    if (!outer || !outer.pts) continue;
    const step = Math.max(1, Math.floor(outer.pts.length / 80));
    for (let i = 0; i < outer.pts.length; i += step) {
      const [plon, plat] = outer.pts[i];
      const d = haversineKm(lat, lon, plat, plon);
      if (d < best) best = d;
    }
  }
  return best;
}

export function createGeoChallenge3D({
  hudMountEl,
  mapItems,
  getStage3d,
  findCountryIdAtLatLon,
  findFeatureForItem,
  resolveItemLatLon,
  haversineKm,
  playSound,
  getBestScore,
  onBestScore,
  onExit
}) {
  const byId = new Map(mapItems.map((i) => [i.id, i]));
  const st = {
    active: false,
    difficulty: 'easy', // 'easy' | 'normal' | 'hard'
    deck: [],
    round: 0,
    score: 0,
    phase: 'aim', // 'aim' | 'result' | 'finish'
    lastResult: null,
    history: []
  };

  function buildDeck(diff) {
    let pool = [];
    if (diff === 'easy') {
      pool = EASY_IDS.map((id) => byId.get(id)).filter(Boolean);
    } else if (diff === 'normal') {
      pool = NORMAL_IDS.map((id) => byId.get(id)).filter(Boolean);
      if (pool.length < TOTAL_ROUNDS) {
        pool = pool.concat(EASY_IDS.map((id) => byId.get(id)).filter(Boolean));
      }
    } else {
      pool = mapItems.filter((i) => (i.category === 'country' || i.category === 'city') && !i.id.startsWith('cx_'));
    }
    return shuffle(pool).slice(0, TOTAL_ROUNDS);
  }

  function rankForScore(score) {
    if (score >= 4300) return { label: 'S', title: '地球儀マスター', color: 'text-amber-300' };
    if (score >= 3200) return { label: 'A', title: '世界ナビゲーター', color: 'text-lime-300' };
    if (score >= 2000) return { label: 'B', title: '大陸エクスプローラー', color: 'text-sky-300' };
    return { label: 'C', title: '見習いトラベラー', color: 'text-slate-200' };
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

    if (st.phase === 'finish') {
      const rk = rankForScore(st.score);
      hudMountEl.innerHTML = `
        <div class="rounded-2xl bg-slate-900/92 border border-amber-300/45 backdrop-blur-md p-3.5 sm:p-4 text-slate-100 shadow-2xl space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/50 text-lg font-extrabold ${rk.color}">${rk.label}</span>
              <div>
                <div class="text-sm font-extrabold text-white">結果：${st.score.toLocaleString()} / 5,000 pt</div>
                <div class="text-[11px] text-amber-200">称号：${rk.title}（最高 ${Math.max(best, st.score).toLocaleString()} pt）</div>
              </div>
            </div>
            <button type="button" data-gc-act="exit" class="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-100 cursor-pointer">終了</button>
          </div>
          <div class="flex flex-wrap gap-1.5 text-[10px]">
            ${st.history.map((h) => `<span class="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-slate-200">${h.name}: 誤差${h.errKm.toLocaleString()}km (+${h.pts})</span>`).join('')}
          </div>
          <div class="flex items-center justify-end gap-2">
            <button type="button" data-gc-act="restart" class="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer">もう一度あそぶ</button>
          </div>
        </div>
      `;
      return;
    }

    const diffBtns = [
      { id: 'easy', label: '初級' },
      { id: 'normal', label: '中級' },
      { id: 'hard', label: '上級' }
    ].map((d) => `<button type="button" data-gc-diff="${d.id}" class="px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition ${
      st.difficulty === d.id ? 'bg-amber-400 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-slate-200'
    }">${d.label}</button>`).join('');

    const hintTxt = cur
      ? (cur.category === 'country' ? `ヒント：${cur.region}` : `ヒント：${cur.region}の${cur.category === 'city' ? '都市' : cur.category === 'ocean' ? '海・運河' : '湖・地形'}`)
      : '';

    hudMountEl.innerHTML = `
      <div class="rounded-2xl bg-slate-900/92 border border-amber-300/45 backdrop-blur-md p-3 text-slate-100 shadow-2xl space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5 text-[11px] font-bold text-amber-200 tabular-nums">
            <span>第 ${st.round + 1} / ${TOTAL_ROUNDS} 問</span>
            <span class="text-slate-400">·</span>
            <span class="text-white">合計 ${st.score.toLocaleString()} pt</span>
          </div>
          <div class="flex items-center gap-1">
            ${diffBtns}
            <button type="button" data-gc-act="exit" class="ml-1 px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-bold text-slate-200 cursor-pointer">終了</button>
          </div>
        </div>
        ${st.phase === 'aim' ? `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="min-w-0">
              <div class="text-sm sm:text-base font-extrabold text-white leading-snug">「${cur?.name || ''}」はどこ？</div>
              <div class="text-[11px] text-slate-300">地球儀を回して、ここだと思う場所をタップ！ <span class="text-lime-300 ml-1">${hintTxt}</span></div>
            </div>
          </div>
        ` : `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="text-xs leading-snug">
              <span class="font-extrabold ${st.lastResult.pts >= 800 ? 'text-lime-300' : st.lastResult.pts >= 450 ? 'text-amber-300' : 'text-rose-300'}">${st.lastResult.verdict}</span>
              <span class="text-white font-bold ml-1.5">誤差 ${st.lastResult.errKm.toLocaleString()} km</span>
              <span class="text-amber-200 font-bold ml-1.5 tabular-nums">+${st.lastResult.pts} pt</span>
              <div class="text-[10px] text-slate-300 mt-0.5">青ピン＝あなたの予想 / 赤ピン＝正解（${cur?.name || ''}）</div>
            </div>
            <button type="button" data-gc-act="next" class="shrink-0 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer">${st.round + 1 >= TOTAL_ROUNDS ? '結果を見る' : '次の問題 →'}</button>
          </div>
        `}
      </div>
    `;
  }

  function start(diff = st.difficulty) {
    st.difficulty = diff;
    st.active = true;
    st.deck = buildDeck(diff);
    st.round = 0;
    st.score = 0;
    st.phase = 'aim';
    st.lastResult = null;
    st.history = [];
    const s3 = getStage3d();
    if (s3) {
      s3.setStageMode('globe');
      s3.setChallengeMode(true);
      s3.resetWorldOverview();
    }
    render();
  }

  function stop() {
    if (!st.active) return;
    st.active = false;
    const s3 = getStage3d();
    if (s3) {
      s3.setChallengeMode(false);
    }
    render();
    if (onExit) onExit();
  }

  function handleGlobeTap({ lat, lon }) {
    if (!st.active || st.phase !== 'aim') return false;
    const target = st.deck[st.round];
    if (!target) return false;
    const tGeo = resolveItemLatLon(target);
    const tFeat = target.category === 'country' ? findFeatureForItem(target) : null;

    let errKm = Math.round(haversineKm(lat, lon, tGeo.lat, tGeo.lon));
    let exactHit = false;
    if (target.category === 'country') {
      const hitId = findCountryIdAtLatLon(lat, lon);
      if (hitId === target.id) {
        errKm = 0;
        exactHit = true;
      } else if (tFeat) {
        const edgeDist = minPolygonDistKm(lat, lon, tFeat, haversineKm);
        if (edgeDist < errKm) errKm = Math.round(edgeDist);
      }
    }

    const pts = exactHit ? 1000 : Math.round(1000 * Math.exp(-errKm / 1800));
    const verdict = exactHit ? 'ピタリ命中！' : pts >= 800 ? 'ほぼ正解！' : pts >= 450 ? 'おしい！' : 'もう一歩！';
    st.score += pts;
    st.phase = 'result';
    st.lastResult = { errKm, pts, verdict, exactHit };
    st.history.push({ name: target.name, errKm, pts });

    if (playSound) playSound(pts >= 650 ? 'correct' : 'wrong');

    const s3 = getStage3d();
    if (s3) {
      s3.showChallengeResult({
        guessLatLon: { lat, lon },
        targetLatLon: tGeo,
        targetFeature: tFeat
      });
    }
    render();
    return true;
  }

  if (hudMountEl) {
    hudMountEl.addEventListener('click', (e) => {
      const diffBtn = e.target.closest('[data-gc-diff]');
      if (diffBtn) {
        start(diffBtn.dataset.gcDiff);
        return;
      }
      const actBtn = e.target.closest('[data-gc-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.gcAct;
      if (act === 'exit') stop();
      else if (act === 'restart') start(st.difficulty);
      else if (act === 'next') {
        if (st.round + 1 >= TOTAL_ROUNDS) {
          st.phase = 'finish';
          if (onBestScore) onBestScore(st.score);
          if (playSound) playSound('finish');
          render();
        } else {
          st.round += 1;
          st.phase = 'aim';
          st.lastResult = null;
          const s3 = getStage3d();
          if (s3) {
            s3.clearChallengeOverlay();
            s3.resetWorldOverview();
          }
          render();
        }
      }
    });
  }

  return {
    isActive: () => st.active,
    start,
    stop,
    handleGlobeTap
  };
}
