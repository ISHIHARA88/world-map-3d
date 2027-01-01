// ふりがな抽出・日英音声読み上げ・PWA インストール制御

const HAS_KANJI_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

function titleCase(str) {
  return String(str || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const lw = w.toLowerCase();
      if (['of', 'and', 'the', 'de', 'da', 'la', 'le'].includes(lw)) return lw;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

export function extractReadingMeta(item, englishTopoName = '') {
  if (!item) return { furigana: '', englishName: '', hasKanji: false };
  const name = item.name || '';
  const hasKanji = HAS_KANJI_RE.test(name);
  const yomiRaw = String(item.yomi || '').trim();
  const tokens = yomiRaw.split(/\s+/).filter(Boolean);

  // Extract first hiragana reading token
  let furigana = '';
  for (const t of tokens) {
    if (/^[\u3040-\u309f\u30fc・]+$/.test(t)) {
      furigana = t;
      break;
    }
  }

  // Extract English name (prefer verified Natural Earth TopoJSON name)
  let englishName = '';
  if (englishTopoName && typeof englishTopoName === 'string') {
    englishName = englishTopoName.trim();
  } else {
    let enTokens = tokens.filter((t) => /^[A-Za-z][A-Za-z'\-]*$/.test(t));
    const lowerSet = new Set(enTokens.map((t) => t.toLowerCase()));
    enTokens = enTokens.filter((t) => {
      const lw = t.toLowerCase();
      if (lw === 'soul') return false;
      if (lw === 'usa' && lowerSet.has('united')) return false;
      if (lw === 'uk' && lowerSet.has('britain')) return false;
      return true;
    });
    if (enTokens.length === 2 && /[（(][^）)]+[）)]/.test(name)) {
      englishName = `${titleCase(enTokens[0])} (${titleCase(enTokens[1])})`;
    } else if (enTokens.length > 0) {
      englishName = titleCase(enTokens.join(' '));
    }
  }

  return { furigana, englishName, hasKanji };
}

let speakingActive = false;

export function isSpeaking() {
  return speakingActive;
}

export function stopSpeaking() {
  speakingActive = false;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch (_) {}
}

export function speakPlaceName(item, englishName = '', onEnd = null) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !item) {
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const cleanJa = String(item.name || '').replace(/（[^）]*）/g, '').trim();
    if (!cleanJa) return false;
    speakingActive = true;

    const uJa = new SpeechSynthesisUtterance(cleanJa);
    uJa.lang = 'ja-JP';
    uJa.rate = 0.96;

    if (englishName && /[A-Za-z]/.test(englishName)) {
      const uEn = new SpeechSynthesisUtterance(englishName);
      uEn.lang = 'en-US';
      uEn.rate = 0.92;
      uJa.onend = () => {
        if (!speakingActive) return;
        synth.speak(uEn);
      };
      uEn.onend = () => {
        speakingActive = false;
        if (onEnd) onEnd();
      };
      uEn.onerror = () => {
        speakingActive = false;
        if (onEnd) onEnd();
      };
    } else {
      uJa.onend = () => {
        speakingActive = false;
        if (onEnd) onEnd();
      };
    }
    uJa.onerror = () => {
      speakingActive = false;
      if (onEnd) onEnd();
    };
    synth.speak(uJa);
    return true;
  } catch (_) {
    speakingActive = false;
    return false;
  }
}

export function speakLessonText(text, onEnd = null) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const clean = String(text).replace(/\s+/g, ' ').trim();
    if (!clean) return false;
    speakingActive = true;
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'ja-JP';
    u.rate = 1.02;
    u.onend = () => {
      speakingActive = false;
      if (onEnd) onEnd();
    };
    u.onerror = () => {
      speakingActive = false;
      if (onEnd) onEnd();
    };
    synth.speak(u);
    return true;
  } catch (_) {
    speakingActive = false;
    return false;
  }
}

export function initPwaInstall(installBtnEl) {
  if (typeof window === 'undefined') return;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  if (!installBtnEl) return;
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtnEl.classList.remove('hidden');
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installBtnEl.classList.add('hidden');
  });
  installBtnEl.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch (_) {}
    deferredPrompt = null;
    installBtnEl.classList.add('hidden');
  });
}
