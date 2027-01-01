// Lazy-loaded 47 Prefectures (Shapes, Capitals, Areas & Interactive Quiz)
// Fetched only when the user opens the 都道府県 tab so initial startup remains 0 KB overhead.
import { decodeTopoCountries } from './globe_engine.js';
import { isGeoSoundEnabled, playGeoSound, setGeoSoundEnabled } from './countries_50.js';
import { formatArea, shapeSvg } from './country_shapes.js';
import { drawFromBag, shuffleArray } from './deck_bag.js';

export const PREF_REGIONS = [
  'すべて',
  '北海道・東北',
  '関東',
  '中部',
  '近畿',
  '中国・四国',
  '九州・沖縄'
];

export const PREF_47 = [
  { code: '01', name: '北海道', yomi: 'ほっかいどう hokkaido', region: '北海道・東北', capital: '札幌市', capYomi: 'さっぽろ sapporo', capitalCoord: [141.35, 43.06], areaKm2: 83424, diffCapital: true, note: '日本の最北・最大の自治体。日本の総面積の約5分の1を占めます。' },
  { code: '02', name: '青森県', yomi: 'あおもり aomori', region: '北海道・東北', capital: '青森市', capYomi: 'あおもり', capitalCoord: [140.74, 40.82], areaKm2: 9646, diffCapital: false, note: '本州最北端。りんご生産量日本一、青函トンネルで北海道と結ばれます。' },
  { code: '03', name: '岩手県', yomi: 'いわて iwate', region: '北海道・東北', capital: '盛岡市', capYomi: 'もりおか morioka', capitalCoord: [141.15, 39.70], areaKm2: 15275, diffCapital: true, note: '都道府県で北海道に次ぐ全国第2位の広さ。三陸海岸と世界遺産・平泉が有名。' },
  { code: '04', name: '宮城県', yomi: 'みやぎ miyagi', region: '北海道・東北', capital: '仙台市', capYomi: 'せんだい sendai', capitalCoord: [140.87, 38.27], areaKm2: 7282, diffCapital: true, note: '東北地方最大の都市・仙台を擁し、日本三景・松島がある太平洋側の県。' },
  { code: '05', name: '秋田県', yomi: 'あきた akita', region: '北海道・東北', capital: '秋田市', capYomi: 'あきた', capitalCoord: [140.10, 39.72], areaKm2: 11638, diffCapital: false, note: '米どころで日本一深い湖「田沢湖」や男鹿半島がある日本海側の県。' },
  { code: '06', name: '山形県', yomi: 'やまがた yamagata', region: '北海道・東北', capital: '山形市', capYomi: 'やまがた', capitalCoord: [140.36, 38.24], areaKm2: 9323, diffCapital: false, note: '県内全域に最上川が流れ、さくらんぼの生産量日本一を誇ります。' },
  { code: '07', name: '福島県', yomi: 'ふくしま fukushima', region: '北海道・東北', capital: '福島市', capYomi: 'ふくしま', capitalCoord: [140.47, 37.75], areaKm2: 13784, diffCapital: false, note: '全国第3位の広さ。浜通り・中通り・会津の3地域で気候が大きく異なります。' },

  { code: '08', name: '茨城県', yomi: 'いばらき ibaraki', region: '関東', capital: '水戸市', capYomi: 'みと mito', capitalCoord: [140.45, 36.34], areaKm2: 6097, diffCapital: true, note: '霞ヶ浦や筑波研究学園都市を擁し、れんこん・ピーマン等の農業も盛んです。' },
  { code: '09', name: '栃木県', yomi: 'とちぎ tochigi', region: '関東', capital: '宇都宮市', capYomi: 'うつのみや utsunomiya', capitalCoord: [139.88, 36.57], areaKm2: 6408, diffCapital: true, note: '日光や那須を擁する内陸県。県庁所在地の宇都宮はギョーザでも有名。' },
  { code: '10', name: '群馬県', yomi: 'ぐんま gunma', region: '関東', capital: '前橋市', capYomi: 'まえばし maebashi', capitalCoord: [139.06, 36.39], areaKm2: 6362, diffCapital: true, note: '「鶴舞う形の群馬県」。利根川の上流や草津温泉などの名湯が多い内陸県。' },
  { code: '11', name: '埼玉県', yomi: 'さいたま saitama', region: '関東', capital: 'さいたま市', capYomi: 'さいたま', capitalCoord: [139.65, 35.86], areaKm2: 3798, diffCapital: false, note: '荒川や利根川が流れる内陸県。2001年に浦和・大宮等が合併し「さいたま市」に。' },
  { code: '12', name: '千葉県', yomi: 'ちば chiba', region: '関東', capital: '千葉市', capYomi: 'ちば', capitalCoord: [140.12, 35.61], areaKm2: 5158, diffCapital: false, note: '房総半島を占め、周囲を海と川に囲まれています。成田国際空港があります。' },
  { code: '13', name: '東京都', yomi: 'とうきょう tokyo', region: '関東', capital: '東京（新宿区）', capYomi: 'とうきょう しんじゅく', capitalCoord: [139.69, 35.69], areaKm2: 2194, diffCapital: false, boxes: [[138.9, 35.4, 140.0, 36.0]], islandNote: true, note: '日本の首都。全国で3番目に狭い面積ですが、日本の人口の約1割が集まります。' },
  { code: '14', name: '神奈川県', yomi: 'かながわ kanagawa', region: '関東', capital: '横浜市', capYomi: 'よこはま yokohama', capitalCoord: [139.64, 35.45], areaKm2: 2416, diffCapital: true, note: '県庁所在地の横浜市は日本最大の市（約377万人）。箱根や鎌倉も人気。' },

  { code: '15', name: '新潟県', yomi: 'にいがた niigata', region: '中部', capital: '新潟市', capYomi: 'にいがた', capitalCoord: [139.02, 37.90], areaKm2: 12584, diffCapital: false, note: '佐渡島を含み日本海側に細長く伸び、日本一長い信濃川が注ぐ米どころ。' },
  { code: '16', name: '富山県', yomi: 'とやま toyama', region: '中部', capital: '富山市', capYomi: 'とやま', capitalCoord: [137.21, 36.70], areaKm2: 4248, diffCapital: false, note: '3,000m級の立山連峰と深い富山湾の地形差が生む豊かな水資源が特徴です。' },
  { code: '17', name: '石川県', yomi: 'いしかわ ishikawa', region: '中部', capital: '金沢市', capYomi: 'かなざわ kanazawa', capitalCoord: [136.63, 36.59], areaKm2: 4186, diffCapital: true, note: '日本海へ大きく突き出た能登半島と、伝統工芸が受け継がれる金沢市を擁します。' },
  { code: '18', name: '福井県', yomi: 'ふくい fukui', region: '中部', capital: '福井市', capYomi: 'ふくい', capitalCoord: [136.22, 36.07], areaKm2: 4190, diffCapital: false, note: '眼鏡枠の生産日本一、東尋坊や恐竜博物館で知られる若狭湾沿いの県。' },
  { code: '19', name: '山梨県', yomi: 'やまなし yamanashi', region: '中部', capital: '甲府市', capYomi: 'こうふ kofu', capitalCoord: [138.57, 35.66], areaKm2: 4465, diffCapital: true, note: '周囲を高い山に囲まれた内陸県。ぶどう・もも生産量日本一、富士山の北側です。' },
  { code: '20', name: '長野県', yomi: 'ながの nagano', region: '中部', capital: '長野市', capYomi: 'ながの', capitalCoord: [138.18, 36.65], areaKm2: 13562, diffCapital: false, note: '日本最多の8県と接する「日本の屋根」。全国第4位の広さを持つ内陸県。' },
  { code: '21', name: '岐阜県', yomi: 'ぎふ gifu', region: '中部', capital: '岐阜市', capYomi: 'ぎふ', capitalCoord: [136.72, 35.39], areaKm2: 10621, diffCapital: false, note: '北は飛騨山脈、南は濃尾平野。白川郷や木曽三川を抱える海なし県。' },
  { code: '22', name: '静岡県', yomi: 'しずおか shizuoka', region: '中部', capital: '静岡市', capYomi: 'しずおか', capitalCoord: [138.38, 34.98], areaKm2: 7777, diffCapital: false, note: '茶・みかんの生産やオートバイ・楽器等の工業が盛ん。富士山の南側を擁します。' },
  { code: '23', name: '愛知県', yomi: 'あいち aichi', region: '中部', capital: '名古屋市', capYomi: 'なごや nagoya', capitalCoord: [136.91, 35.18], areaKm2: 5173, diffCapital: true, note: '日本の真ん中に位置する自動車産業など製造品出荷額日本一の工業県。' },

  { code: '24', name: '三重県', yomi: 'みえ mie', region: '近畿', capital: '津市', capYomi: 'つ tsu', capitalCoord: [136.51, 34.73], areaKm2: 5774, diffCapital: true, note: '日本一短い県庁所在地名「津」。伊勢神宮や志摩半島のリアス海岸で有名。' },
  { code: '25', name: '滋賀県', yomi: 'しが shiga', region: '近畿', capital: '大津市', capYomi: 'おおつ otsu', capitalCoord: [135.87, 35.00], areaKm2: 4017, diffCapital: true, note: '中央に日本最大の湖「琵琶湖」があり、県面積の約6分の1を湖が占めます。' },
  { code: '26', name: '京都府', yomi: 'きょうと kyoto', region: '近畿', capital: '京都市', capYomi: 'きょうと', capitalCoord: [135.76, 35.02], areaKm2: 4612, diffCapital: false, note: '日本海（天橋立）から平安京の歴史ある京都市まで南北に細長い形です。' },
  { code: '27', name: '大阪府', yomi: 'おおさか osaka', region: '近畿', capital: '大阪市', capYomi: 'おおさか', capitalCoord: [135.52, 34.69], areaKm2: 1905, diffCapital: false, note: '西日本最大の商業・経済中心地。面積は全国で2番目に小さいです。' },
  { code: '28', name: '兵庫県', yomi: 'ひょうご hyogo', region: '近畿', capital: '神戸市', capYomi: 'こうべ kobe', capitalCoord: [135.18, 34.69], areaKm2: 8401, diffCapital: true, note: '北は日本海・南は瀬戸内海の両方に面し、日本の子午線・明石市や淡路島を含みます。' },
  { code: '29', name: '奈良県', yomi: 'なら nara', region: '近畿', capital: '奈良市', capYomi: 'なら', capitalCoord: [135.83, 34.69], areaKm2: 3691, diffCapital: false, note: '紀伊半島の中央に位置する内陸県。平城京や東大寺など古都の遺産が豊富です。' },
  { code: '30', name: '和歌山県', yomi: 'わかやま wakayama', region: '近畿', capital: '和歌山市', capYomi: 'わかやま', capitalCoord: [135.17, 34.23], areaKm2: 4725, diffCapital: false, note: '本州最南端の潮岬を擁し、みかん・梅の生産量日本一を誇ります。' },

  { code: '31', name: '鳥取県', yomi: 'とっとり tottori', region: '中国・四国', capital: '鳥取市', capYomi: 'とっとり', capitalCoord: [134.24, 35.50], areaKm2: 3507, diffCapital: false, note: '鳥取砂丘と二十世紀梨で知られ、都道府県の中で最も人口が少ない県です。' },
  { code: '32', name: '島根県', yomi: 'しまね shimane', region: '中国・四国', capital: '松江市', capYomi: 'まつえ matsue', capitalCoord: [133.05, 35.47], areaKm2: 6708, diffCapital: true, note: '出雲大社や石見銀山、沖合には隠岐諸島を抱える日本海側の県。' },
  { code: '33', name: '岡山県', yomi: 'おかやま okayama', region: '中国・四国', capital: '岡山市', capYomi: 'おかやま', capitalCoord: [133.93, 34.66], areaKm2: 7114, diffCapital: false, note: '瀬戸内海式気候で晴天が多く「晴れの国」と呼ばれます。白桃や倉敷美観地区が有名。' },
  { code: '34', name: '広島県', yomi: 'ひろしま hiroshima', region: '中国・四国', capital: '広島市', capYomi: 'ひろしま', capitalCoord: [132.46, 34.40], areaKm2: 8479, diffCapital: false, note: '中国・四国最大の都市広島を擁し、厳島神社や原爆ドームの2つの世界遺産があります。' },
  { code: '35', name: '山口県', yomi: 'やまぐち yamaguchi', region: '中国・四国', capital: '山口市', capYomi: 'やまぐち', capitalCoord: [131.47, 34.19], areaKm2: 6113, diffCapital: false, note: '本州最西端。関門トンネル・関門橋で九州とつながり、秋吉台などカルスト地形も有名。' },
  { code: '36', name: '徳島県', yomi: 'とくしま tokushima', region: '中国・四国', capital: '徳島市', capYomi: 'とくしま', capitalCoord: [134.56, 34.07], areaKm2: 4147, diffCapital: false, note: '吉野川下流の平野と鳴門海峡のうずしお、阿波おどりで知られる県。' },
  { code: '37', name: '香川県', yomi: 'かがわ kagawa', region: '中国・四国', capital: '高松市', capYomi: 'たかまつ takamatsu', capitalCoord: [134.04, 34.34], areaKm2: 1877, diffCapital: true, note: '47都道府県で最も面積が狭い県。瀬戸大橋で岡山と結ばれ、讃岐うどんが名物。' },
  { code: '38', name: '愛媛県', yomi: 'えひめ ehime', region: '中国・四国', capital: '松山市', capYomi: 'まつやま matsuyama', capitalCoord: [132.77, 33.84], areaKm2: 5676, diffCapital: true, note: '四国北西部に位置し、道後温泉やみかん栽培、しまなみ海道で知られます。' },
  { code: '39', name: '高知県', yomi: 'こうち kochi', region: '中国・四国', capital: '高知市', capYomi: 'こうち', capitalCoord: [133.53, 33.56], areaKm2: 7104, diffCapital: false, note: '太平洋に面した扇型の県。温暖な気候を活かした施設園芸（ナス・ピーマン等）が盛ん。' },

  { code: '40', name: '福岡県', yomi: 'ふくおか fukuoka', region: '九州・沖縄', capital: '福岡市', capYomi: 'ふくおか', capitalCoord: [130.42, 33.61], areaKm2: 4987, diffCapital: false, note: '九州の玄関口。県庁所在地の福岡市と北九州市の2つの政令指定都市があります。' },
  { code: '41', name: '佐賀県', yomi: 'さが saga', region: '九州・沖縄', capital: '佐賀市', capYomi: 'さが', capitalCoord: [130.30, 33.25], areaKm2: 2441, diffCapital: false, note: '玄界灘と有明海（日本最大の干満差）の2つの海に接し、有田焼・伊万里焼が有名。' },
  { code: '42', name: '長崎県', yomi: 'ながさき nagasaki', region: '九州・沖縄', capital: '長崎市', capYomi: 'ながさき', capitalCoord: [129.87, 32.74], areaKm2: 4131, diffCapital: false, note: '対馬・壱岐・五島列島など島の数が日本一多く、複雑な海岸線を持つ県。' },
  { code: '43', name: '熊本県', yomi: 'くまもと kumamoto', region: '九州・沖縄', capital: '熊本市', capYomi: 'くまもと', capitalCoord: [130.74, 32.79], areaKm2: 7409, diffCapital: false, note: '九州の中央に位置し、世界最大級のカルデラを持つ阿蘇山と「火の国」の湧水が豊富。' },
  { code: '44', name: '大分県', yomi: 'おおいた oita', region: '九州・沖縄', capital: '大分市', capYomi: 'おおいた', capitalCoord: [131.61, 33.24], areaKm2: 6341, diffCapital: false, note: '別府・由布院など源泉数・湧出量ともに日本一の「おんせん県」。' },
  { code: '45', name: '宮崎県', yomi: 'みやざき miyazaki', region: '九州・沖縄', capital: '宮崎市', capYomi: 'みやざき', capitalCoord: [131.42, 31.91], areaKm2: 7735, diffCapital: false, note: '日向灘に面し温暖で日照時間が長く、ピーマンやマンゴーなどの促成栽培が盛ん。' },
  { code: '46', name: '鹿児島県', yomi: 'かごしま kagoshima', region: '九州・沖縄', capital: '鹿児島市', capYomi: 'かごしま', capitalCoord: [130.56, 31.56], areaKm2: 9187, diffCapital: false, boxes: [[130.0, 30.2, 131.3, 32.3]], islandNote: true, note: '桜島や屋久島・奄美大島まで南北約600kmにわたる県。シラス台地を生かした畑作が盛ん。' },
  { code: '47', name: '沖縄県', yomi: 'おきなわ okinawa', region: '九州・沖縄', capital: '那覇市', capYomi: 'なは naha', capitalCoord: [127.68, 26.21], areaKm2: 2282, diffCapital: true, boxes: [[127.55, 26.0, 128.4, 27.0]], islandNote: true, note: '日本最南・最西端を含み、大小多数の亜熱帯の島々からなる唯一のすべてが島の県。' }
];

let prefFeaturesCache = null;

async function ensurePrefFeatures() {
  if (prefFeaturesCache) return prefFeaturesCache;
  const topo = await fetch('./assets/japan-pref-47.json').then((r) => r.json());
  const feats = decodeTopoCountries(topo, 'prefectures');
  const map = new Map();
  for (const f of feats) {
    map.set(f.name, f);
  }
  prefFeaturesCache = map;
  return map;
}

export async function mountPref47Panel({ mountEl, onJumpToCoord }) {
  mountEl.innerHTML = '<div class="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">47都道府県の地図データを読み込み中…</div>';
  const featMap = await ensurePrefFeatures();

  const st = {
    view: 'list', // 'list' | 'quiz'
    region: 'すべて',
    diffOnly: false,
    query: '',
    sort: 'code', // 'code' | 'area'
    qMode: 'mix', // 'mix' | 'shape' | 'cap'
    qRegion: 'すべて',
    deck: [],
    idx: 0,
    score: 0,
    streak: 0,
    maxStreak: 0,
    answeredCode: null,
    finished: false
  };

  function norm(s) {
    return (s || '').trim().toLowerCase();
  }

  function makeQuestion(target, pool, type) {
    const sameReg = shuffleArray(pool.filter((p) => p.code !== target.code && p.region === target.region));
    const otherPool = shuffleArray(pool.filter((p) => p.code !== target.code && p.region !== target.region));
    const distractors = sameReg.slice(0, 2).concat(otherPool).slice(0, 3);
    if (distractors.length < 3) {
      const used = new Set([target.code, ...distractors.map((d) => d.code)]);
      distractors.push(...shuffleArray(PREF_47.filter((p) => !used.has(p.code))).slice(0, 3 - distractors.length));
    }
    const choices = shuffleArray([target, ...distractors]);
    return { target, choices, type };
  }

  function startQuiz() {
    const pool = st.qRegion === 'すべて'
      ? PREF_47
      : PREF_47.filter((p) => p.region === st.qRegion);
    const n = Math.min(10, pool.length);
    const ordered = drawFromBag(`p47:${st.qRegion}:${st.qMode}`, pool, n, (p) => p.code);
    const types = st.qMode === 'mix'
      ? shuffleArray(ordered.map((_, i) => (i % 2 === 0 ? 'shape' : 'cap')))
      : ordered.map(() => st.qMode);
    st.deck = ordered.map((p, i) => makeQuestion(p, pool, types[i]));
    st.idx = 0;
    st.score = 0;
    st.streak = 0;
    st.maxStreak = 0;
    st.answeredCode = null;
    st.finished = false;
  }

  function prefSvgFor(pref, size = 128) {
    const feat = featMap.get(pref.name);
    if (!feat) return '';
    return shapeSvg(feat, {
      size,
      fill: '#84cc16',
      stroke: '#d9f99d',
      mark: { lon: pref.capitalCoord[0], lat: pref.capitalCoord[1] },
      boxes: pref.boxes || null
    });
  }

  function render() {
    const soundOn = isGeoSoundEnabled();
    const headerBar = `
      <div class="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 p-3 sm:p-4">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button type="button" class="p47-view-btn px-3 py-1 rounded-lg text-xs font-bold transition ${st.view === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}" data-p47view="list">47都道府県一覧</button>
              <button type="button" class="p47-view-btn px-3 py-1 rounded-lg text-xs font-bold transition ${st.view === 'quiz' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}" data-p47view="quiz">都道府県クイズ</button>
            </div>
            <button type="button" id="p47SoundBtn" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition">
              <i data-lucide="${soundOn ? 'volume-2' : 'volume-x'}" class="w-3.5 h-3.5 ${soundOn ? 'text-lime-700' : 'text-slate-400'}" stroke-width="1.75"></i>
              <span>効果音 ${soundOn ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <p class="text-[11px] text-slate-500 flex items-center gap-1.5 pt-0.5">
            <span class="inline-block w-2.5 h-2.5 rounded-full bg-rose-600 border border-white shadow-sm shrink-0"></span>
            <span>シルエット内の<strong>赤い点</strong>は「県庁所在地」の位置です（東京・鹿児島・沖縄は遠方離島を除く拡大図）。</span>
          </p>
        </div>
        ${st.view === 'list' ? `
          <div class="relative w-full sm:w-64">
            <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" stroke-width="1.75"></i>
            <input id="p47SearchInput" type="text" value="${st.query}" placeholder="都道府県名・県庁所在地で検索…" class="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:border-lime-700 outline-none text-xs" autocomplete="off" />
          </div>
        ` : ''}
      </div>`;

    if (st.view === 'list') {
      const q = norm(st.query);
      let list = PREF_47.filter((p) => {
        if (st.region !== 'すべて' && p.region !== st.region) return false;
        if (st.diffOnly && !p.diffCapital) return false;
        if (q && !norm(`${p.name} ${p.yomi} ${p.capital} ${p.capYomi} ${p.region}`).includes(q)) return false;
        return true;
      });
      if (st.sort === 'area') list = list.slice().sort((a, b) => b.areaKm2 - a.areaKm2);

      const controls = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1 overflow-x-auto thin-scroll pb-0.5">
            ${PREF_REGIONS.map((r) => `
              <button type="button" class="p47-reg-btn shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${st.region === r ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-400'}" data-p47reg="${r}">${r}</button>
            `).join('')}
          </div>
          <div class="flex flex-wrap items-center gap-2 text-[11px]">
            <button type="button" id="p47DiffBtn" class="px-2.5 py-1 rounded-lg font-semibold border transition ${st.diffOnly ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700 border-slate-200 hover:border-rose-300'}">県名と県庁所在地が違う (${PREF_47.filter((p) => p.diffCapital).length})</button>
            <select id="p47SortSel" class="bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-700 outline-none">
              <option value="code" ${st.sort === 'code' ? 'selected' : ''}>北から順 (47)</option>
              <option value="area" ${st.sort === 'area' ? 'selected' : ''}>広い順</option>
            </select>
          </div>
        </div>`;

      const cards = list.map((p) => `
        <button type="button" class="p47-card text-left rounded-2xl bg-white border border-slate-200 hover:border-lime-500 hover:shadow-md p-3.5 flex flex-col gap-2 transition" data-code="${p.code}">
          <div class="relative aspect-square w-full flex items-center justify-center bg-slate-50 rounded-xl">
            ${prefSvgFor(p, 128)}
            <span class="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-bold text-slate-600">${p.region.replace('・', '/')}</span>
            ${p.diffCapital ? '<span class="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-700">県名と別</span>' : ''}
          </div>
          <div class="flex items-baseline justify-between gap-1">
            <span class="text-xs sm:text-sm font-bold text-slate-900">${p.name}</span>
            <span class="text-[11px] font-semibold text-rose-700">● ${p.capital}</span>
          </div>
          <div class="text-[11px] text-slate-500">${formatArea(p.areaKm2)}</div>
          <p class="text-[11px] text-slate-600 leading-relaxed line-clamp-2">${p.note}</p>
        </button>`).join('');

      mountEl.innerHTML = `
        <div class="flex flex-col gap-3">
          ${headerBar}
          ${controls}
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">${cards || '<p class="text-xs text-slate-500 col-span-full py-6 text-center">該当する都道府県が見つかりませんでした。</p>'}</div>
        </div>`;
    } else {
      if (!st.deck.length) startQuiz();
      const cur = st.deck[st.idx];
      const total = st.deck.length;

      const qBar = `
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div class="flex flex-wrap items-center gap-1">
            ${[
              { id: 'mix', label: 'ミックス' },
              { id: 'shape', label: '形から県名' },
              { id: 'cap', label: '県庁所在地' }
            ].map((m) => `
              <button type="button" class="p47-qmode-btn px-2.5 py-1 rounded-md font-semibold transition ${st.qMode === m.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}" data-p47qmode="${m.id}">${m.label}</button>
            `).join('')}
          </div>
          <div class="flex items-center gap-1.5">
            <select id="p47QRegSel" class="bg-white border border-slate-200 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none">
              ${PREF_REGIONS.map((r) => `<option value="${r}" ${st.qRegion === r ? 'selected' : ''}>${r === 'すべて' ? '全国 (47)' : r}</option>`).join('')}
            </select>
            <button type="button" id="p47RestartBtn" class="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100">やり直し</button>
          </div>
        </div>`;

      if (st.finished) {
        const pct = Math.round((st.score / total) * 100);
        mountEl.innerHTML = `
          <div class="flex flex-col gap-3">
            ${headerBar}
            ${qBar}
            <div class="rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-3">
              <div class="text-xs font-bold text-lime-800 uppercase tracking-wider">都道府県クイズ 結果</div>
              <div class="text-3xl font-extrabold text-slate-900">${st.score} <span class="text-base font-semibold text-slate-500">/ ${total} 問正解 (${pct}%)</span></div>
              <p class="text-xs text-slate-600">${pct === 100 ? '全問正解です！都道府県マスターですね。' : pct >= 70 ? 'よくできました！もう少しで満点です。' : '一覧で形と赤い点（県庁所在地）を見て再挑戦してみましょう！'}</p>
              <button type="button" id="p47AgainBtn" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-lime-700 hover:bg-lime-800 text-white text-xs font-bold transition">もう一度チャレンジ</button>
            </div>
          </div>`;
      } else {
        const qTitle = cur.type === 'shape'
          ? 'このシルエットの都道府県はどれでしょう？（赤い点は県庁所在地）'
          : `「${cur.target.name}」の県庁所在地はどこでしょう？`;
        const visual = cur.type === 'shape'
          ? `<div class="w-[152px] h-[152px] rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center mx-auto">${prefSvgFor(cur.target, 144)}</div>`
          : `<div class="rounded-xl bg-lime-50 border border-lime-200 px-5 py-4 text-center space-y-1 max-w-md mx-auto">
               <div class="text-xs font-semibold text-lime-800">${cur.target.region}</div>
               <div class="text-xl font-extrabold text-slate-900">${cur.target.name}</div>
               <div class="text-[11px] text-slate-600">ヒント：${cur.target.diffCapital ? '県名とは別の名前の市です' : '県名と同じ読み・名前です'}</div>
             </div>`;
        const answered = st.answeredCode !== null;
        const isCorrect = st.answeredCode === cur.target.code;

        mountEl.innerHTML = `
          <div class="flex flex-col gap-3">
            ${headerBar}
            ${qBar}
            <div class="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
              <div class="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>第 ${st.idx + 1} 問 / 全 ${total} 問</span>
                <span class="inline-flex items-center gap-2 tabular-nums">
                  ${st.streak >= 2 ? `<span class="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[10px] font-bold text-amber-200">連続正解 ×${st.streak}</span>` : ''}
                  <span>スコア: ${st.score}</span>
                </span>
              </div>
              <p class="text-sm sm:text-base font-bold text-slate-900 text-center">${qTitle}</p>
              ${visual}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${cur.choices.map((c) => {
                  const label = cur.type === 'shape' ? c.name : c.capital;
                  let cls = 'border-slate-200 bg-white hover:border-lime-500 hover:bg-lime-50/40 text-slate-800';
                  if (answered) {
                    if (c.code === cur.target.code) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-400';
                    else if (c.code === st.answeredCode) cls = 'border-rose-400 bg-rose-50 text-rose-900';
                    else cls = 'border-slate-200 bg-slate-50 text-slate-400';
                  }
                  return `<button type="button" class="p47-choice px-4 py-3 rounded-xl border text-left text-xs sm:text-sm font-bold transition ${cls}" data-code="${c.code}" ${answered ? 'disabled' : ''}>${label}</button>`;
                }).join('')}
              </div>
              ${answered ? `
                <div class="rounded-xl p-3.5 text-xs space-y-2 ${isCorrect ? 'bg-emerald-50 border border-emerald-200 text-emerald-950' : 'bg-rose-50 border border-rose-200 text-rose-950'}">
                  <div class="font-bold">${isCorrect ? '正解！' : `惜しい！正解は「${cur.type === 'shape' ? cur.target.name : cur.target.capital}」でした`}</div>
                  <div class="text-slate-700 leading-relaxed">${cur.target.name}（県庁所在地：<strong>${cur.target.capital}</strong>・面積 ${formatArea(cur.target.areaKm2)}）— ${cur.target.note}</div>
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button type="button" class="p47-globe-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 font-semibold hover:bg-slate-100" data-code="${cur.target.code}">3D地球儀で場所を見る</button>
                    <button type="button" id="p47NextBtn" class="px-4 py-1.5 rounded-lg bg-lime-700 hover:bg-lime-800 text-white font-bold">${st.idx + 1 >= total ? '結果を見る' : '次の問題 →'}</button>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>`;
      }
    }

    bindEvents();
    if (window.lucide) lucide.createIcons();
  }

  function bindEvents() {
    mountEl.querySelectorAll('.p47-view-btn').forEach((b) => {
      b.addEventListener('click', () => {
        st.view = b.dataset.p47view;
        if (st.view === 'quiz' && !st.deck.length) startQuiz();
        render();
      });
    });
    const snd = mountEl.querySelector('#p47SoundBtn');
    if (snd) snd.addEventListener('click', () => { setGeoSoundEnabled(!isGeoSoundEnabled()); render(); });

    const srch = mountEl.querySelector('#p47SearchInput');
    if (srch) {
      srch.addEventListener('input', (e) => {
        st.query = e.target.value;
        const pos = srch.selectionStart;
        render();
        const inp2 = mountEl.querySelector('#p47SearchInput');
        if (inp2) { inp2.focus(); inp2.setSelectionRange(pos, pos); }
      });
    }
    mountEl.querySelectorAll('.p47-reg-btn').forEach((b) => {
      b.addEventListener('click', () => { st.region = b.dataset.p47reg; render(); });
    });
    const diffBtn = mountEl.querySelector('#p47DiffBtn');
    if (diffBtn) diffBtn.addEventListener('click', () => { st.diffOnly = !st.diffOnly; render(); });
    const sortSel = mountEl.querySelector('#p47SortSel');
    if (sortSel) sortSel.addEventListener('change', (e) => { st.sort = e.target.value; render(); });

    mountEl.querySelectorAll('.p47-card, .p47-globe-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const pref = PREF_47.find((p) => p.code === b.dataset.code);
        if (pref && onJumpToCoord) onJumpToCoord(pref);
      });
    });

    mountEl.querySelectorAll('.p47-qmode-btn').forEach((b) => {
      b.addEventListener('click', () => { st.qMode = b.dataset.p47qmode; startQuiz(); render(); });
    });
    const qReg = mountEl.querySelector('#p47QRegSel');
    if (qReg) qReg.addEventListener('change', (e) => { st.qRegion = e.target.value; startQuiz(); render(); });
    const rest = mountEl.querySelector('#p47RestartBtn, #p47AgainBtn');
    mountEl.querySelectorAll('#p47RestartBtn, #p47AgainBtn').forEach((b) => {
      b.addEventListener('click', () => { startQuiz(); render(); });
    });
    mountEl.querySelectorAll('.p47-choice').forEach((b) => {
      b.addEventListener('click', () => {
        if (st.answeredCode !== null) return;
        st.answeredCode = b.dataset.code;
        const ok = b.dataset.code === st.deck[st.idx].target.code;
        if (ok) {
          st.score += 1;
          st.streak += 1;
          if (st.streak > st.maxStreak) st.maxStreak = st.streak;
        } else {
          st.streak = 0;
        }
        playGeoSound(ok ? 'correct' : 'wrong');
        render();
      });
    });
    const nxt = mountEl.querySelector('#p47NextBtn');
    if (nxt) {
      nxt.addEventListener('click', () => {
        if (st.idx + 1 >= st.deck.length) st.finished = true;
        else { st.idx += 1; st.answeredCode = null; }
        render();
      });
    }
  }

  render();
}
