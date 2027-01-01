// URL ディープリンク同期 ＆ 1200×675 図解カード PNG 生成

const VALID_SEASONS = new Set(['realtime', 'equinox', 'summer', 'winter']);

export function parseDeepLinkParams(mapItems) {
  const res = {};
  if (typeof window === 'undefined') return res;
  const sp = new URLSearchParams(window.location.search);
  const byId = new Set((mapItems || []).map((i) => i.id));

  const spot = sp.get('spot');
  if (spot && byId.has(spot)) res.selectedId = spot;

  const from = sp.get('from');
  if (from && byId.has(from)) res.originId = from;

  const mode = sp.get('mode');
  if (mode === 'desk3d' || mode === 'globe') res.mainMode = mode;

  const tex = sp.get('tex');
  if (tex === 'sat') res.texStyle = 'satellite4k';
  else if (tex === 'vec') res.texStyle = 'vector4k';

  if (sp.get('anti') === '1') res.antipodeMode = true;
  if (sp.get('ts') === '1') res.trueSizeOpen = true;

  const cmp = sp.get('cmp');
  if (cmp && byId.has(cmp)) res.trueSizeCompareId = cmp;

  const season = sp.get('season');
  if (season && VALID_SEASONS.has(season)) res.solarSeason = season;

  return res;
}

export function buildShareQuery(state, texStyle = 'vector4k') {
  const sp = new URLSearchParams();
  if (state.selectedId && state.selectedId !== 'jp') sp.set('spot', state.selectedId);
  if (state.originId) sp.set('from', state.originId);
  if (state.mainMode === 'desk3d') sp.set('mode', 'desk3d');
  if (texStyle === 'satellite4k') sp.set('tex', 'sat');
  if (state.antipodeMode) sp.set('anti', '1');
  if (state.trueSizeOpen) sp.set('ts', '1');
  if (state.selectedId === 'jp' && state.trueSizeOpen && state.trueSizeCompareId && state.trueSizeCompareId !== 'us') {
    sp.set('cmp', state.trueSizeCompareId);
  }
  if (state.solarSeason && state.solarSeason !== 'realtime') sp.set('season', state.solarSeason);
  return sp.toString();
}

export function buildShareUrl(state, texStyle = 'vector4k') {
  const qs = buildShareQuery(state, texStyle);
  const base = `${window.location.origin}${window.location.pathname}`;
  return qs ? `${base}?${qs}` : base;
}

export function syncDeepLinkUrl(state, texStyle = 'vector4k') {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  const qs = buildShareQuery(state, texStyle);
  const target = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  if (`${window.location.pathname}${window.location.search}` !== target) {
    try {
      window.history.replaceState(null, '', target);
    } catch (_) {}
  }
}

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const NO_LINE_START_RE = /^[、。，．・：；？！）」』】〕〉》ー]/;

function wrapLines(ctx, text, maxWidth, maxLines = 4) {
  const chars = Array.from(String(text || ''));
  const lines = [];
  let line = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      if (NO_LINE_START_RE.test(ch)) {
        if (ctx.measureText(test).width <= maxWidth + 22 || line.length <= 1) {
          line = test;
          continue;
        }
        const prev = line.slice(-1);
        lines.push(line.slice(0, -1));
        line = prev + ch;
      } else {
        lines.push(line);
        line = ch;
      }
      if (lines.length >= maxLines) {
        lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function exportInfographicPng({
  stageCanvas = null,
  stageSnapshotUrl = null,
  item,
  readingMeta = {},
  originLabel = '日本（東京）',
  distText = '—',
  dirText = '—',
  localTimeText = '—',
  timeDiffText = '—',
  coordText = '—',
  areaText = '',
  summary = '',
  download = true
}) {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Deep Observatory backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#091322');
  bg.addColorStop(0.55, '#102038');
  bg.addColorStop(1, '#08111f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle stars
  let seed = 4207;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 110; i++) {
    const sx = rand() * W;
    const sy = rand() * H;
    const sr = 0.6 + rand() * 1.4;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(186, 230, 253, 0.55)' : 'rgba(248, 250, 252, 0.35)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Champagne gold outer frame
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(22, 22, W - 44, H - 44, 24);
  ctx.stroke();

  // Left: 3D Globe Snapshot Frame
  const snapX = 48;
  const snapY = 58;
  const snapW = 540;
  const snapH = 520;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(snapX, snapY, snapW, snapH, 20);
  ctx.fillStyle = '#07101c';
  ctx.fill();
  ctx.clip();
  if (stageCanvas && stageCanvas.width > 0 && stageCanvas.height > 0) {
    try {
      const scale = Math.max(snapW / stageCanvas.width, snapH / stageCanvas.height);
      const dw = stageCanvas.width * scale;
      const dh = stageCanvas.height * scale;
      ctx.drawImage(stageCanvas, snapX + (snapW - dw) / 2, snapY + (snapH - dh) / 2, dw, dh);
    } catch (_) {}
  } else if (stageSnapshotUrl) {
    try {
      const img = await loadImg(stageSnapshotUrl);
      const scale = Math.max(snapW / img.width, snapH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, snapX + (snapW - dw) / 2, snapY + (snapH - dh) / 2, dw, dh);
    } catch (_) {}
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(148, 184, 224, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(snapX, snapY, snapW, snapH, 20);
  ctx.stroke();

  // Right: Editorial Metadata Panel
  const rx = 626;
  const rw = W - rx - 50;

  ctx.fillStyle = '#bef264';
  ctx.font = '700 18px "Inter", "Noto Sans JP", sans-serif';
  ctx.fillText('世界全図 3D  ·  地理インフォグラフィック', rx, 88);

  if (readingMeta.furigana) {
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '600 17px "Noto Sans JP", sans-serif';
    ctx.fillText(readingMeta.furigana, rx, 130);
  }

  ctx.fillStyle = '#f8fafc';
  const titleFontSize = (item?.name || '').length > 9 ? 40 : 48;
  ctx.font = `800 ${titleFontSize}px "Noto Sans JP", "Inter", sans-serif`;
  ctx.fillText(item?.name || '世界全図 3D', rx, readingMeta.furigana ? 182 : 162, rw);

  const subEn = [readingMeta.englishName, item?.region].filter(Boolean).join('  ·  ');
  if (subEn) {
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 20px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillText(subEn, rx, readingMeta.furigana ? 218 : 202, rw);
  }

  // 4-Metric Cards
  const cards = [
    { label: `${originLabel}からの距離`, value: distText, accent: '#f8fafc' },
    { label: '最短方角', value: dirText, accent: '#6ee7b7' },
    { label: '現地時刻', value: localTimeText, sub: timeDiffText, accent: '#fde68a' },
    { label: '座標・面積', value: coordText, sub: areaText, accent: '#7dd3fc' }
  ];
  const cw = (rw - 16) / 2;
  const ch = 100;
  const cy0 = 250;
  cards.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = rx + col * (cw + 16);
    const y = cy0 + row * (ch + 16);
    ctx.fillStyle = 'rgba(18, 32, 54, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 184, 224, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#9fb3c8';
    ctx.font = '600 14px "Noto Sans JP", sans-serif';
    ctx.fillText(c.label, x + 16, y + 28, cw - 32);

    ctx.fillStyle = c.accent;
    ctx.font = '800 22px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillText(c.value, x + 16, y + 60, cw - 32);

    if (c.sub) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 13px "Noto Sans JP", sans-serif';
      ctx.fillText(c.sub, x + 16, y + 84, cw - 32);
    }
  });

  // Summary block
  ctx.fillStyle = '#dbe7f5';
  ctx.font = '500 18px "Noto Sans JP", sans-serif';
  const lines = wrapLines(ctx, summary, rw, 3);
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, rx, 514 + idx * 30);
  });

  // Footer watermark
  ctx.fillStyle = 'rgba(159, 179, 200, 0.85)';
  ctx.font = '600 15px "Inter", "Noto Sans JP", sans-serif';
  ctx.fillText('world-map-3d.pages.dev  |  完全無料・広告なしの3D地理学習アプリ', snapX, 616);

  if (download) {
    const filename = `world-map-3d_${item?.id || 'view'}.png`;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 2000);
      return url;
    }
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 1000);
    return dataUrl;
  }
  return canvas.toDataURL('image/png');
}
