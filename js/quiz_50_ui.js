// 50カ国 国旗・シルエットクイズ ＆ 図鑑パネル（Canvas 1 統合版・絵文字ゼロ設計）
import {
  COUNTRIES_50,
  ISO_TO_MAP_ID,
  isGeoSoundEnabled,
  playGeoSound,
  setGeoSoundEnabled
} from './countries_50.js';
import {
  findFeatureForItem,
  resolveCountryMark,
  shapeSvg,
  shapesReady
} from './country_shapes.js';
import { drawFromBag, shuffleArray } from './deck_bag.js';

export function createQuiz50Controller({ mountEl, mapItems, onJumpToCountry }) {
  const itemById = new Map(mapItems.map(i => [i.id, i]));
  const st = {
    view: 'quiz', // 'quiz' | 'dex'
    mode: 'mix', // 'mix' | 'shape' | 'flag'
    region: 'ALL',
    limit: 10,
    deck: [],
    idx: 0,
    score: 0,
    streak: 0,
    maxStreak: 0,
    answeredChoiceId: null,
    finished: false,
    dexRegion: 'ALL'
  };

  function buildVisual(country, visualType, size = 148) {
    if (visualType === 'flag') {
      return `<div class="w-full max-w-[220px] aspect-[3/2] rounded-lg overflow-hidden border border-slate-200 shadow-sm bg-white flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:block">${country.flag}</div>`;
    }
    const mapId = ISO_TO_MAP_ID[country.iso];
    const item = itemById.get(mapId);
    const feat = item && shapesReady() ? findFeatureForItem(item) : null;
    if (feat) {
      const mark = resolveCountryMark(item, feat);
      const svg = shapeSvg(feat, {
        size,
        fill: '#84cc16',
        stroke: '#d9f99d',
        mark,
        boxes: country.boxes
      });
      if (svg) {
        return `<div class="w-[${size}px] h-[${size}px] rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center">${svg}</div>`;
      }
    }
    return `<div class="w-full max-w-[220px] aspect-[3/2] rounded-lg overflow-hidden border border-slate-200 shadow-sm bg-white flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:block">${country.flag}</div>`;
  }

  function makeQuestion(target, pool, visualType) {
    // Prefer at least 2 distractors from the same region for more engaging choices
    const sameReg = shuffleArray(pool.filter(c => c.id !== target.id && c.region === target.region));
    const otherPool = shuffleArray(pool.filter(c => c.id !== target.id && c.region !== target.region));
    const distractors = sameReg.slice(0, 2).concat(otherPool).slice(0, 3);
    if (distractors.length < 3) {
      const used = new Set([target.id, ...distractors.map(d => d.id)]);
      const extra = shuffleArray(COUNTRIES_50.filter(c => !used.has(c.id))).slice(0, 3 - distractors.length);
      distractors.push(...extra);
    }
    const choices = shuffleArray([target, ...distractors]);
    return { target, choices, visualType };
  }

  function startDeck() {
    const pool = st.region === 'ALL'
      ? COUNTRIES_50
      : COUNTRIES_50.filter(c => (c.groups || []).includes(st.region));
    const n = Math.min(st.limit, pool.length);
    const ordered = drawFromBag(`q50:${st.region}:${st.mode}`, pool, n, (c) => c.iso);
    const types = st.mode === 'mix'
      ? shuffleArray(ordered.map((_, i) => (i % 2 === 0 ? 'shape' : 'flag')))
      : ordered.map(() => st.mode);
    st.deck = ordered.map((c, i) => makeQuestion(c, pool, types[i]));
    st.idx = 0;
    st.score = 0;
    st.streak = 0;
    st.maxStreak = 0;
    st.answeredChoiceId = null;
    st.finished = false;
    render();
  }

  function renderHeaderControls() {
    const soundOn = isGeoSoundEnabled();
    return `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <div class="inline-flex items-center gap-1 bg-slate-200/70 p-0.5 rounded-lg">
          <button type="button" class="q50-view-btn px-2.5 py-1 rounded-md text-xs font-bold transition ${st.view === 'quiz' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}" data-q50view="quiz">50カ国クイズ</button>
          <button type="button" class="q50-view-btn px-2.5 py-1 rounded-md text-xs font-bold transition ${st.view === 'dex' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}" data-q50view="dex">50カ国図鑑</button>
        </div>
        <button type="button" id="q50SoundBtn" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition">
          <i data-lucide="${soundOn ? 'volume-2' : 'volume-x'}" class="w-3.5 h-3.5 ${soundOn ? 'text-lime-700' : 'text-slate-400'}" stroke-width="1.75"></i>
          <span>効果音 ${soundOn ? 'ON' : 'OFF'}</span>
        </button>
      </div>`;
  }

  function renderQuizView() {
    if (!st.deck.length) startDeck();
    const cur = st.deck[st.idx];
    const total = st.deck.length;

    const filterRow = `
      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div class="flex flex-wrap items-center gap-1">
          ${[
            { id: 'mix', label: 'ミックス' },
            { id: 'shape', label: '国の形だけ' },
            { id: 'flag', label: '国旗だけ' }
          ].map(m => `
            <button type="button" class="q50-mode-btn px-2 py-1 rounded-md font-semibold transition ${st.mode === m.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}" data-q50mode="${m.id}">${m.label}</button>
          `).join('')}
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <select id="q50RegionSel" class="bg-white border border-slate-200 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none">
            <option value="ALL" ${st.region === 'ALL' ? 'selected' : ''}>全地域 (50カ国)</option>
            <option value="アジア" ${st.region === 'アジア' ? 'selected' : ''}>アジア</option>
            <option value="ヨーロッパ" ${st.region === 'ヨーロッパ' ? 'selected' : ''}>ヨーロッパ</option>
            <option value="北米・南米" ${st.region === '北米・南米' ? 'selected' : ''}>北米・南米</option>
            <option value="アフリカ・大洋州" ${st.region === 'アフリカ・大洋州' ? 'selected' : ''}>アフリカ・大洋州</option>
          </select>
          <select id="q50LimitSel" class="bg-white border border-slate-200 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none">
            <option value="10" ${st.limit === 10 ? 'selected' : ''}>10問</option>
            <option value="20" ${st.limit === 20 ? 'selected' : ''}>20問</option>
            <option value="50" ${st.limit === 50 ? 'selected' : ''}>全50問</option>
          </select>
        </div>
      </div>`;

    if (st.finished) {
      const rate = total ? Math.round((st.score / total) * 100) : 0;
      mountEl.innerHTML = `
        <div class="space-y-3">
          ${renderHeaderControls()}
          ${filterRow}
          <div class="rounded-xl bg-white border border-slate-200 p-5 text-center space-y-3">
            <div class="inline-flex items-center justify-center w-11 h-11 rounded-full bg-lime-100 text-lime-800">
              <i data-lucide="award" class="w-5 h-5" stroke-width="1.75"></i>
            </div>
            <div class="text-base font-bold text-slate-900">結果発表：${st.score} / ${total} 問正解（${rate}%）</div>
            <p class="text-xs text-slate-600">最大連続正解：${st.maxStreak} 問。「50カ国図鑑」タブではすべての国の形・国旗・首都を一覧で確認できます。</p>
            <button type="button" id="q50RestartBtn" class="px-4 py-2 rounded-lg bg-lime-700 hover:bg-lime-800 text-white text-xs font-bold transition cursor-pointer">新しい問題で挑戦</button>
          </div>
        </div>`;
      return;
    }

    const answered = st.answeredChoiceId !== null;
    const isCorrect = answered && st.answeredChoiceId === cur.target.id;
    const mapId = ISO_TO_MAP_ID[cur.target.iso];

    mountEl.innerHTML = `
      <div class="space-y-3">
        ${renderHeaderControls()}
        ${filterRow}
        <div class="flex items-center justify-between text-xs text-slate-600">
          <span class="font-bold text-slate-800">第 ${st.idx + 1} 問 / ${total} 問（${cur.visualType === 'flag' ? '国旗当て' : '国の形当て'}）</span>
          <span class="inline-flex items-center gap-2 font-semibold tabular-nums">
            ${st.streak >= 2 ? `<span class="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[10px] font-bold text-amber-200">連続正解 ×${st.streak}</span>` : ''}
            <span>正答数: ${st.score}</span>
          </span>
        </div>
        <div class="flex flex-col sm:flex-row items-center gap-4 bg-white rounded-xl border border-slate-200 p-4">
          <div class="shrink-0 flex flex-col items-center gap-1.5">
            ${buildVisual(cur.target, cur.visualType, 140)}
            <span class="text-[10px] text-slate-400 font-medium">${cur.visualType === 'flag' ? 'どこの国の国旗？' : '赤い点はこの国の首都付近'}</span>
          </div>
          <div class="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${cur.choices.map(ch => {
              let cls = 'bg-slate-50 border-slate-200 hover:border-lime-600 text-slate-800';
              if (answered) {
                if (ch.id === cur.target.id) cls = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold';
                else if (ch.id === st.answeredChoiceId) cls = 'bg-rose-50 border-rose-400 text-rose-900';
                else cls = 'bg-white border-slate-200 text-slate-400 opacity-65';
              }
              return `<button type="button" class="q50-choice-btn text-left px-3 py-2.5 rounded-lg border text-xs font-semibold transition ${cls}" data-cid="${ch.id}">${ch.name}</button>`;
            }).join('')}
          </div>
        </div>
        ${answered ? `
          <div class="rounded-xl p-3.5 text-xs space-y-2 border ${isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-amber-50 border-amber-200 text-amber-950'}">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong>${isCorrect ? '正解！' : 'おしい！'}</strong>
                <span class="font-bold ml-1">${cur.target.name}</span>（首都: ${cur.target.capital} / ${cur.target.region}）
              </div>
              ${mapId ? `<button type="button" class="q50-jump-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-lime-700 hover:bg-lime-800 text-white text-[11px] font-bold transition" data-jump-id="${mapId}">
                <i data-lucide="globe-2" class="w-3.5 h-3.5" stroke-width="1.75"></i>
                <span>3D地球儀で見る</span>
              </button>` : ''}
            </div>
            <p class="leading-relaxed opacity-90">${cur.target.trivia}</p>
            <div class="flex justify-end">
              <button type="button" id="q50NextBtn" class="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition">${st.idx + 1 >= total ? '結果を見る' : '次の問題へ →'}</button>
            </div>
          </div>
        ` : ''}
      </div>`;
  }

  function renderDexView() {
    const list = st.dexRegion === 'ALL'
      ? COUNTRIES_50
      : COUNTRIES_50.filter(c => (c.groups || []).includes(st.dexRegion));

    mountEl.innerHTML = `
      <div class="space-y-3">
        ${renderHeaderControls()}
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1 text-[11px]">
            ${['ALL', 'アジア', 'ヨーロッパ', '北米・南米', 'アフリカ・大洋州'].map(r => `
              <button type="button" class="q50-dex-reg px-2.5 py-1 rounded-md font-semibold transition ${st.dexRegion === r ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}" data-dexreg="${r}">${r === 'ALL' ? 'すべて (50)' : r}</button>
            `).join('')}
          </div>
          <span class="text-[11px] text-slate-500">カードを押すと3D地球儀へ移動します</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${list.map(c => {
            const mapId = ISO_TO_MAP_ID[c.iso];
            return `
              <button type="button" class="q50-jump-btn text-left bg-white hover:border-lime-600 rounded-xl border border-slate-200 p-3 flex items-start gap-3 transition" data-jump-id="${mapId}">
                <div class="shrink-0 w-[64px] space-y-1.5">
                  <div class="w-[64px] h-[42px] rounded overflow-hidden border border-slate-200 [&>svg]:w-full [&>svg]:h-full [&>svg]:block">${c.flag}</div>
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-xs font-bold text-slate-900 truncate">${c.name}</div>
                  <div class="text-[11px] text-lime-800 font-semibold">首都: ${c.capital}</div>
                  <p class="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-snug">${c.trivia}</p>
                </div>
              </button>`;
          }).join('')}
        </div>
      </div>`;
  }

  function render() {
    if (st.view === 'dex') renderDexView();
    else renderQuizView();
    if (window.lucide) window.lucide.createIcons();
  }

  mountEl.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('.q50-view-btn');
    if (viewBtn) {
      playGeoSound('click');
      st.view = viewBtn.dataset.q50view;
      render();
      return;
    }

    if (e.target.closest('#q50SoundBtn')) {
      const next = !isGeoSoundEnabled();
      setGeoSoundEnabled(next);
      if (next) playGeoSound('click');
      render();
      return;
    }

    const modeBtn = e.target.closest('.q50-mode-btn');
    if (modeBtn) {
      playGeoSound('click');
      st.mode = modeBtn.dataset.q50mode;
      startDeck();
      return;
    }

    const dexReg = e.target.closest('.q50-dex-reg');
    if (dexReg) {
      playGeoSound('click');
      st.dexRegion = dexReg.dataset.dexreg;
      render();
      return;
    }

    const jumpBtn = e.target.closest('.q50-jump-btn');
    if (jumpBtn) {
      playGeoSound('click');
      const mapId = jumpBtn.dataset.jumpId;
      if (mapId && onJumpToCountry) onJumpToCountry(mapId);
      return;
    }

    const choiceBtn = e.target.closest('.q50-choice-btn');
    if (choiceBtn) {
      if (st.answeredChoiceId !== null) return;
      const cid = Number(choiceBtn.dataset.cid);
      const cur = st.deck[st.idx];
      st.answeredChoiceId = cid;
      if (cid === cur.target.id) {
        st.score += 1;
        st.streak += 1;
        if (st.streak > st.maxStreak) st.maxStreak = st.streak;
        playGeoSound('correct');
      } else {
        st.streak = 0;
        playGeoSound('wrong');
      }
      render();
      return;
    }

    if (e.target.closest('#q50NextBtn')) {
      playGeoSound('click');
      if (st.idx + 1 >= st.deck.length) {
        st.finished = true;
        playGeoSound('finish');
      } else {
        st.idx += 1;
        st.answeredChoiceId = null;
      }
      render();
      return;
    }

    if (e.target.closest('#q50RestartBtn')) {
      playGeoSound('click');
      startDeck();
    }
  });

  mountEl.addEventListener('change', (e) => {
    if (e.target.id === 'q50RegionSel') {
      st.region = e.target.value;
      startDeck();
    } else if (e.target.id === 'q50LimitSel') {
      st.limit = Number(e.target.value) || 10;
      startDeck();
    }
  });

  return {
    refresh: () => render(),
    rerenderShape: () => render(),
    restartDeck: () => startDeck(),
    getDeckIsos: () => st.deck.map(q => q.target.iso)
  };
}
