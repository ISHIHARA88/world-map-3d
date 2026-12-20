function starPts(cx, cy, rOut, rIn, points = 5, startDeg = -90) {
      const pts = [];
      const step = Math.PI / points;
      let a = (startDeg * Math.PI) / 180;
      for (let i = 0; i < points * 2; i++) {
        const r = i % 2 === 0 ? rOut : rIn;
        pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
        a += step;
      }
      return pts.join(' ');
    }

    function wrapFlag(inner) {
      return `<svg viewBox="0 0 900 600" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
    }

    function hStripes(colors, extra = '') {
      const h = 600 / colors.length;
      return wrapFlag(
        colors.map((c, i) => `<rect y="${(i * h).toFixed(1)}" width="900" height="${(h + 1).toFixed(1)}" fill="${c}"/>`).join('') + extra
      );
    }

    function vStripes(colors, extra = '') {
      const w = 900 / colors.length;
      return wrapFlag(
        colors.map((c, i) => `<rect x="${(i * w).toFixed(1)}" width="${(w + 1).toFixed(1)}" height="600" fill="${c}"/>`).join('') + extra
      );
    }

    function nordicCross(bg, cross, border = null) {
      const b = border
        ? `<rect x="255" y="0" width="150" height="600" fill="${border}"/><rect x="0" y="225" width="900" height="150" fill="${border}"/>`
        : '';
      return wrapFlag(`
        <rect width="900" height="600" fill="${bg}"/>
        ${b}
        <rect x="285" y="0" width="90" height="600" fill="${cross}"/>
        <rect x="0" y="255" width="900" height="90" fill="${cross}"/>
      `);
    }

    function unionJackGroup(w = 900, h = 600) {
      return `
        <g transform="scale(${w / 900} ${h / 600})">
          <rect width="900" height="600" fill="#012169"/>
          <path d="M0,0 L900,600 M900,0 L0,600" stroke="#FFFFFF" stroke-width="116"/>
          <path d="M0,0 L900,600 M900,0 L0,600" stroke="#C8102E" stroke-width="44"/>
          <path d="M450,0 L450,600 M0,300 L900,300" stroke="#FFFFFF" stroke-width="180"/>
          <path d="M450,0 L450,600 M0,300 L900,300" stroke="#C8102E" stroke-width="108"/>
        </g>
      `;
    }

    function buildUSAFlag() {
      let s = `<rect width="900" height="600" fill="#FFFFFF"/>`;
      for (let i = 0; i < 13; i += 2) {
        s += `<rect y="${(i * 600 / 13).toFixed(1)}" width="900" height="${(600 / 13).toFixed(1)}" fill="#B22234"/>`;
      }
      let stars = '';
      for (let r = 0; r < 9; r++) {
        const even = r % 2 === 0;
        const cols = even ? 6 : 5;
        const sx = even ? 30 : 60;
        const y = 32 + r * 32.5;
        for (let c = 0; c < cols; c++) {
          stars += `<polygon points="${starPts(sx + c * 60, y, 10, 4)}" fill="#FFFFFF"/>`;
        }
      }
      return wrapFlag(`${s}<rect width="360" height="323" fill="#3C3B6E"/>${stars}`);
    }

    function buildIndiaFlag() {
      let spokes = '';
      for (let i = 0; i < 24; i++) {
        spokes += `<line x1="450" y1="300" x2="450" y2="230" stroke="#000080" stroke-width="3" transform="rotate(${i * 15} 450 300)"/>`;
      }
      return hStripes(['#FF9933', '#FFFFFF', '#138808'], `
        <circle cx="450" cy="300" r="76" fill="none" stroke="#000080" stroke-width="7"/>
        <circle cx="450" cy="300" r="12" fill="#000080"/>
        ${spokes}
      `);
    }

    function buildKoreaFlag() {
      return wrapFlag(`
        <rect width="900" height="600" fill="#FFFFFF"/>
        <g transform="rotate(-33.7 450 300)">
          <circle cx="450" cy="300" r="144" fill="#0047A0"/>
          <path d="M 306,300 A 144,144 0 0,1 594,300 A 72,72 0 0,1 450,300 A 72,72 0 0,0 306,300 Z" fill="#CD2E3A"/>
        </g>
        <g transform="translate(215,145) rotate(-56.3)">
          <rect x="-70" y="-36" width="140" height="17" fill="#000"/><rect x="-70" y="-9" width="140" height="17" fill="#000"/><rect x="-70" y="18" width="140" height="17" fill="#000"/>
        </g>
        <g transform="translate(685,455) rotate(-56.3)">
          <rect x="-70" y="-36" width="64" height="17" fill="#000"/><rect x="6" y="-36" width="64" height="17" fill="#000"/>
          <rect x="-70" y="-9" width="64" height="17" fill="#000"/><rect x="6" y="-9" width="64" height="17" fill="#000"/>
          <rect x="-70" y="18" width="64" height="17" fill="#000"/><rect x="6" y="18" width="64" height="17" fill="#000"/>
        </g>
        <g transform="translate(685,145) rotate(56.3)">
          <rect x="-70" y="-36" width="64" height="17" fill="#000"/><rect x="6" y="-36" width="64" height="17" fill="#000"/>
          <rect x="-70" y="-9" width="140" height="17" fill="#000"/>
          <rect x="-70" y="18" width="64" height="17" fill="#000"/><rect x="6" y="18" width="64" height="17" fill="#000"/>
        </g>
        <g transform="translate(215,455) rotate(56.3)">
          <rect x="-70" y="-36" width="140" height="17" fill="#000"/>
          <rect x="-70" y="-9" width="64" height="17" fill="#000"/><rect x="6" y="-9" width="64" height="17" fill="#000"/>
          <rect x="-70" y="18" width="140" height="17" fill="#000"/>
        </g>
      `);
    }

    function buildTaiwanFlag() {
      return wrapFlag(`
        <rect width="900" height="600" fill="#FE0000"/>
        <rect width="450" height="300" fill="#000095"/>
        <polygon points="${starPts(225, 150, 108, 56, 12)}" fill="#FFFFFF"/>
        <circle cx="225" cy="150" r="64" fill="#000095"/>
        <circle cx="225" cy="150" r="56" fill="#FFFFFF"/>
      `);
    }

    function buildMalaysiaFlag() {
      let s = `<rect width="900" height="600" fill="#FFFFFF"/>`;
      for (let i = 0; i < 14; i += 2) {
        s += `<rect y="${(i * 600 / 14).toFixed(1)}" width="900" height="${(600 / 14).toFixed(1)}" fill="#CC0001"/>`;
      }
      return wrapFlag(`
        ${s}
        <rect width="450" height="343" fill="#010066"/>
        <circle cx="178" cy="171" r="98" fill="#FFCC00"/>
        <circle cx="204" cy="171" r="84" fill="#010066"/>
        <polygon points="${starPts(284, 171, 64, 24, 14)}" fill="#FFCC00"/>
      `);
    }

    function buildSingaporeFlag() {
      const cx = 290, cy = 150, r = 64;
      let stars = '';
      for (let i = 0; i < 5; i++) {
        const rad = (-90 + i * 72) * Math.PI / 180;
        stars += `<polygon points="${starPts(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r, 23, 9)}" fill="#FFFFFF"/>`;
      }
      return hStripes(['#EF3340', '#FFFFFF'], `
        <circle cx="195" cy="150" r="102" fill="#FFFFFF"/>
        <circle cx="232" cy="150" r="92" fill="#EF3340"/>
        ${stars}
      `);
    }

    function buildIranFlag() {
      return hStripes(['#239F40', '#FFFFFF', '#DA0000'], `
        <line x1="0" y1="194" x2="900" y2="194" stroke="#FFFFFF" stroke-width="10" stroke-dasharray="28 16"/>
        <line x1="0" y1="406" x2="900" y2="406" stroke="#FFFFFF" stroke-width="10" stroke-dasharray="28 16"/>
        <g transform="translate(450,300)" fill="#DA0000">
          <rect x="-8" y="-76" width="16" height="152" rx="6"/>
          <path d="M -52,-54 C -84,-20 -78,48 -20,66 C -48,44 -56,-8 -32,-42 Z"/>
          <path d="M 52,-54 C 84,-20 78,48 20,66 C 48,44 56,-8 32,-42 Z"/>
          <path d="M -26,-52 C -46,-18 -40,36 -10,56 C -26,34 -30,-10 -14,-40 Z"/>
          <path d="M 26,-52 C 46,-18 40,36 10,56 C 26,34 30,-10 14,-40 Z"/>
          <path d="M -20,-84 Q 0,-64 20,-84 Q 0,-74 -20,-84 Z"/>
        </g>
      `);
    }

    function buildKazakhstanFlag() {
      let rays = '';
      for (let i = 0; i < 32; i++) {
        rays += `<polygon points="480,156 485,204 475,204" fill="#FEC50C" transform="rotate(${i * 11.25} 480 285)"/>`;
      }
      return wrapFlag(`
        <rect width="900" height="600" fill="#00AFCA"/>
        <rect x="38" y="24" width="68" height="552" fill="none" stroke="#FEC50C" stroke-width="8" stroke-dasharray="28 12"/>
        ${rays}
        <circle cx="480" cy="285" r="74" fill="#FEC50C"/>
        <path d="M 332,374 C 378,342 426,368 480,396 C 534,368 582,342 628,374 C 588,396 544,424 480,432 C 416,424 372,396 332,374 Z" fill="#FEC50C"/>
        <path d="M 456,424 L 480,462 L 504,424 Z" fill="#FEC50C"/>
      `);
    }

    function buildUAEFlag() {
      return wrapFlag(`
        <rect x="225" y="0" width="675" height="201" fill="#00732F"/>
        <rect x="225" y="200" width="675" height="201" fill="#FFFFFF"/>
        <rect x="225" y="400" width="675" height="200" fill="#000000"/>
        <rect x="0" y="0" width="226" height="600" fill="#FF0000"/>
      `);
    }

    function buildPNGFlag() {
      return wrapFlag(`
        <rect width="900" height="600" fill="#000000"/>
        <polygon points="0,0 900,0 900,600" fill="#CE1126"/>
        <polygon points="${starPts(225, 290, 34, 13)}" fill="#FFFFFF"/>
        <polygon points="${starPts(135, 390, 34, 13)}" fill="#FFFFFF"/>
        <polygon points="${starPts(300, 375, 32, 12)}" fill="#FFFFFF"/>
        <polygon points="${starPts(225, 515, 36, 14)}" fill="#FFFFFF"/>
        <polygon points="${starPts(268, 438, 18, 7)}" fill="#FFFFFF"/>
        <!-- 極楽鳥のシルエット -->
        <path d="M 555,215 C 588,162 652,134 716,136 C 698,166 676,188 668,214 C 710,196 760,188 806,200 C 770,224 728,242 694,254 C 722,272 752,306 774,344 C 734,322 694,296 664,268 C 656,288 648,314 636,338 C 632,302 630,276 626,256 C 594,252 562,248 532,242 C 546,232 552,224 555,215 Z" fill="#FCD116"/>
      `);
    }

    /**
     * ============================================================
     * 全50カ国マスターデータ（指定50カ国完全収録）
     * ============================================================
     */
    export const COUNTRIES_50 = [
      // --- アジア & ユーラシア ---
      {
        id: 'japan', iso: '392', name: '日本', capital: '東京', capitalCoord: [139.69, 35.69],
        region: 'アジア', groups: ['asia'], center: [137.5, 36.2],
        boxes: [[122.5, 23.8, 146.5, 45.8]],
        trivia: '北海道・本州・四国・九州・沖縄と瀬戸内海の多島美など、約1万4千の島々からなる弓なりの島国です。',
        flag: wrapFlag(`<rect width="900" height="600" fill="#FFFFFF"/><circle cx="450" cy="300" r="180" fill="#BC002D"/>`)
      },
      {
        id: 'russia', iso: '643', name: 'ロシア', capital: 'モスクワ', capitalCoord: [37.62, 55.75],
        region: 'ヨーロッパ/アジア', groups: ['europe', 'asia'], center: [98.0, 64.0],
        trivia: '世界最大の面積を誇り、11のタイムゾーンを横断。カムチャツカ半島やサハリン、北極海の島々まで広大に広がります。',
        flag: hStripes(['#FFFFFF', '#0039A6', '#D52B1E'])
      },
      {
        id: 'china', iso: '156', name: '中国', capital: '北京', capitalCoord: [116.41, 39.90],
        region: 'アジア', groups: ['asia'], center: [104.0, 35.5],
        trivia: '東を向いた「雄鶏（おんどり）」に例えられる広大な国土を持ち、南端には熱帯の海南島があります。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#DE2910"/>
          <polygon points="${starPts(150, 150, 86, 33)}" fill="#FFDE00"/>
          <polygon points="${starPts(300, 60, 28, 11, 5, -65)}" fill="#FFDE00"/>
          <polygon points="${starPts(360, 120, 28, 11, 5, -45)}" fill="#FFDE00"/>
          <polygon points="${starPts(360, 210, 28, 11, 5, -90)}" fill="#FFDE00"/>
          <polygon points="${starPts(300, 270, 28, 11, 5, -110)}" fill="#FFDE00"/>
        `)
      },
      {
        id: 'south_korea', iso: '410', name: '韓国', capital: 'ソウル', capitalCoord: [126.98, 37.57],
        region: 'アジア', groups: ['asia'], center: [127.8, 36.0],
        trivia: '朝鮮半島の南半分を占め、西・南岸にはリアス式海岸と無数の島々、最南端には火山島の済州島があります。',
        flag: buildKoreaFlag()
      },
      {
        id: 'taiwan', iso: '158', name: '台湾', capital: '台北', capitalCoord: [121.56, 25.03],
        region: 'アジア', groups: ['asia'], center: [120.95, 23.7],
        trivia: '東シナ海と南シナ海の境に位置するサツマイモ型の島。中央を3,000m級の山脈が南北に貫いています。',
        flag: buildTaiwanFlag()
      },
      {
        id: 'india', iso: '356', name: 'インド', capital: 'ニューデリー', capitalCoord: [77.21, 28.61],
        region: 'アジア', groups: ['asia'], center: [82.0, 22.0],
        boxes: [[68.0, 6.5, 97.5, 36.0]],
        trivia: 'インド洋へ大きく突き出す逆三角形のデカン半島と、ベンガル湾に連なるアンダマン・ニコバル諸島が特徴です。',
        flag: buildIndiaFlag()
      },
      {
        id: 'indonesia', iso: '360', name: 'インドネシア', capital: 'ジャカルタ', capitalCoord: [106.85, -6.21],
        region: 'アジア', groups: ['asia'], center: [118.0, -2.0],
        trivia: '赤道上に約1万7千もの島々が連なる世界最大の群島国家。スマトラ・ジャワ・スラウェシ・カリマンタン島などが並びます。',
        flag: hStripes(['#FF0000', '#FFFFFF'])
      },
      {
        id: 'philippines', iso: '608', name: 'フィリピン', capital: 'マニラ', capitalCoord: [120.98, 14.60],
        region: 'アジア', groups: ['asia'], center: [122.0, 12.2],
        trivia: '北のルソン島、中央のビサヤ諸島、南のミンダナオ島、西に細長いパラワン島など7,600以上の島々からなります。',
        flag: wrapFlag(`
          <rect width="900" height="300" y="0" fill="#0038A8"/>
          <rect width="900" height="300" y="300" fill="#CE1126"/>
          <polygon points="0,0 420,300 0,600" fill="#FFFFFF"/>
          <polygon points="${starPts(168, 300, 86, 46, 8)}" fill="#FCD116"/>
          <circle cx="168" cy="300" r="46" fill="#FCD116"/>
          <polygon points="${starPts(56, 78, 28, 11)}" fill="#FCD116"/>
          <polygon points="${starPts(56, 522, 28, 11)}" fill="#FCD116"/>
          <polygon points="${starPts(346, 300, 28, 11)}" fill="#FCD116"/>
        `)
      },
      {
        id: 'vietnam', iso: '704', name: 'ベトナム', capital: 'ハノイ', capitalCoord: [105.85, 21.03],
        region: 'アジア', groups: ['asia'], center: [106.0, 16.0],
        trivia: 'インドシナ半島東岸に沿って南北約1,650kmに伸びる、優美な「S字型」の国土が特徴です。',
        flag: wrapFlag(`<rect width="900" height="600" fill="#DA251D"/><polygon points="${starPts(450, 300, 165, 63)}" fill="#FFFF00"/>`)
      },
      {
        id: 'thailand', iso: '764', name: 'タイ', capital: 'バンコク', capitalCoord: [100.50, 13.76],
        region: 'アジア', groups: ['asia'], center: [101.0, 13.0],
        trivia: 'マレー半島へ細長く伸びる南部が鼻に見えることから、「象の横顔」に例えられる特徴的な形をしています。',
        flag: wrapFlag(`
          <rect y="0" width="900" height="100" fill="#A51931"/>
          <rect y="100" width="900" height="100" fill="#F4F5F8"/>
          <rect y="200" width="900" height="200" fill="#2D2A4A"/>
          <rect y="400" width="900" height="100" fill="#F4F5F8"/>
          <rect y="500" width="900" height="100" fill="#A51931"/>
        `)
      },
      {
        id: 'malaysia', iso: '458', name: 'マレーシア', capital: 'クアラルンプール', capitalCoord: [101.69, 3.14],
        region: 'アジア', groups: ['asia'], center: [109.5, 4.0],
        trivia: '南シナ海を挟み、西のマレー半島南部と東のボルネオ島北部の2つの大きな地域に分かれた珍しい国土です。',
        flag: buildMalaysiaFlag()
      },
      {
        id: 'singapore', iso: '702', name: 'シンガポール', capital: 'シンガポール', capitalCoord: [103.85, 1.29],
        region: 'アジア', groups: ['asia'], center: [103.82, 1.35],
        trivia: 'マレー半島最南端に位置する東京23区ほどの都市国家。ひし形に近い本島と周辺の島々からなります。',
        flag: buildSingaporeFlag()
      },
      {
        id: 'saudi_arabia', iso: '682', name: 'サウジアラビア', capital: 'リヤド', capitalCoord: [46.68, 24.71],
        region: 'アジア', groups: ['asia'], center: [45.0, 24.0],
        trivia: 'アラビア半島の約8割を占める広大な砂漠の国。紅海とペルシャ湾の両方に面しています。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#006C35"/>
          <path d="M 220,255 Q 280,210 340,255 T 460,248 T 580,255 T 680,242" fill="none" stroke="#FFFFFF" stroke-width="20" stroke-linecap="round"/>
          <path d="M 250,295 L 650,295" stroke="#FFFFFF" stroke-width="14" stroke-dasharray="46 18 22 16" stroke-linecap="round"/>
          <rect x="235" y="385" width="420" height="16" rx="6" fill="#FFFFFF"/>
          <rect x="612" y="366" width="14" height="54" rx="4" fill="#FFFFFF"/>
          <polygon points="235,385 204,393 235,401" fill="#FFFFFF"/>
        `)
      },
      {
        id: 'uae', iso: '784', name: 'アラブ首長国連邦', capital: 'アブダビ', capitalCoord: [54.37, 24.45],
        region: 'アジア', groups: ['asia'], center: [54.0, 24.1],
        trivia: 'ペルシャ湾南岸に位置する7つの首長国からなる連邦国家。世界一高いビルのあるドバイや首都アブダビを擁します。',
        flag: buildUAEFlag()
      },
      {
        id: 'iran', iso: '364', name: 'イラン', capital: 'テヘラン', capitalCoord: [51.39, 35.69],
        region: 'アジア', groups: ['asia'], center: [53.7, 32.4],
        trivia: '北はカスピ海、南はペルシャ湾に面するイラン高原の大国。古代ペルシャ帝国の歴史を誇ります。',
        flag: buildIranFlag()
      },
      {
        id: 'kazakhstan', iso: '398', name: 'カザフスタン', capital: 'アスタナ', capitalCoord: [71.43, 51.16],
        region: 'アジア', groups: ['asia'], center: [67.0, 48.0],
        trivia: '世界最大の内陸国であり、日本の約7倍の面積を誇ります。西端はカスピ海に面しています。',
        flag: buildKazakhstanFlag()
      },
      {
        id: 'turkey', iso: '792', name: 'トルコ', capital: 'アンカラ', capitalCoord: [32.86, 39.93],
        region: 'アジア/ヨーロッパ', groups: ['asia', 'europe'], center: [35.2, 39.0],
        trivia: 'ボスポラス海峡を挟んでアジア側のアナトリア半島とヨーロッパ側のトラキアにまたがる文明の十字路です。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#E30A17"/>
          <circle cx="375" cy="300" r="150" fill="#FFFFFF"/>
          <circle cx="412" cy="300" r="120" fill="#E30A17"/>
          <polygon points="${starPts(545, 300, 72, 28, 5, -18)}" fill="#FFFFFF"/>
        `)
      },

      // --- ヨーロッパ ---
      {
        id: 'uk', iso: '826', name: 'イギリス', capital: 'ロンドン', capitalCoord: [-0.13, 51.51],
        region: 'ヨーロッパ', groups: ['europe'], center: [-3.5, 55.2],
        boxes: [[-8.8, 49.7, 2.2, 61.0]],
        trivia: 'グレートブリテン島・北アイルランドとスコットランド北方の諸島からなる島国。国旗はユニオンジャックです。',
        flag: wrapFlag(unionJackGroup(900, 600))
      },
      {
        id: 'france', iso: '250', name: 'フランス', capital: 'パリ', capitalCoord: [2.35, 48.86],
        region: 'ヨーロッパ', groups: ['europe'], center: [2.5, 46.5],
        boxes: [[-5.5, 41.0, 10.0, 51.5]],
        trivia: '本土が均整のとれた六角形に見えるため「レグザゴン」と呼ばれ、地中海にコルシカ島が浮かびます。',
        flag: vStripes(['#002395', '#FFFFFF', '#ED2939'])
      },
      {
        id: 'germany', iso: '276', name: 'ドイツ', capital: 'ベルリン', capitalCoord: [13.40, 52.52],
        region: 'ヨーロッパ', groups: ['europe'], center: [10.4, 51.2],
        trivia: 'ヨーロッパ中央に位置し9カ国と国境を接します。北は北海とバルト海に面し、南はアルプス山脈に接します。',
        flag: hStripes(['#000000', '#DD0000', '#FFCE00'])
      },
      {
        id: 'italy', iso: '380', name: 'イタリア', capital: 'ローマ', capitalCoord: [12.50, 41.90],
        region: 'ヨーロッパ', groups: ['europe'], center: [12.5, 41.9],
        trivia: '地中海に突き出す「長靴」の形が有名。つま先の先にシチリア島、西側にサルデーニャ島が並びます。',
        flag: vStripes(['#009246', '#FFFFFF', '#CE2B37'])
      },
      {
        id: 'spain', iso: '724', name: 'スペイン', capital: 'マドリード', capitalCoord: [-3.70, 40.42],
        region: 'ヨーロッパ', groups: ['europe'], center: [-3.5, 40.0],
        boxes: [[-9.6, 35.8, 4.6, 44.0]],
        trivia: 'イベリア半島の約8割を占める情熱の国。地中海側にはマヨルカ島などのバレアレス諸島があります。',
        flag: wrapFlag(`
          <rect width="900" height="150" y="0" fill="#AA151B"/>
          <rect width="900" height="300" y="150" fill="#F1BF00"/>
          <rect width="900" height="150" y="450" fill="#AA151B"/>
          <g transform="translate(275,300)">
            <rect x="-46" y="-54" width="92" height="106" rx="14" fill="#AA151B" stroke="#C89B00" stroke-width="6"/>
            <rect x="-46" y="0" width="46" height="52" fill="#F1BF00"/>
            <rect x="0" y="-54" width="46" height="54" fill="#FFFFFF"/>
            <ellipse cx="0" cy="-70" rx="34" ry="16" fill="#C89B00"/>
            <rect x="-70" y="-44" width="14" height="94" fill="#D1D5DB"/>
            <rect x="56" y="-44" width="14" height="94" fill="#D1D5DB"/>
          </g>
        `)
      },
      {
        id: 'portugal', iso: '620', name: 'ポルトガル', capital: 'リスボン', capitalCoord: [-9.14, 38.72],
        region: 'ヨーロッパ', groups: ['europe'], center: [-8.0, 39.6],
        boxes: [[-9.8, 36.8, -6.0, 42.3]],
        trivia: 'イベリア半島の西岸に縦長に位置し、ユーラシア大陸最西端のロカ岬がある大航海時代の先駆国です。',
        flag: wrapFlag(`
          <rect width="360" height="600" x="0" fill="#006600"/>
          <rect width="540" height="600" x="360" fill="#FF0000"/>
          <circle cx="360" cy="300" r="108" fill="none" stroke="#FFCC00" stroke-width="18"/>
          <line x1="252" y1="300" x2="468" y2="300" stroke="#FFCC00" stroke-width="14"/>
          <path d="M 322,250 L 398,250 L 398,314 Q 360,362 322,314 Z" fill="#FF0000" stroke="#FFCC00" stroke-width="6"/>
          <path d="M 336,264 L 384,264 L 384,308 Q 360,338 336,308 Z" fill="#FFFFFF"/>
        `)
      },
      {
        id: 'switzerland', iso: '756', name: 'スイス', capital: 'ベルン', capitalCoord: [7.45, 46.95],
        region: 'ヨーロッパ', groups: ['europe'], center: [8.2, 46.8],
        trivia: 'アルプス山脈に抱かれた永世中立国。赤地に白十字の国旗と、山岳に囲まれた精緻な国境線が特徴です。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#FF0000"/>
          <rect x="392" y="114" width="116" height="372" fill="#FFFFFF"/>
          <rect x="264" y="242" width="372" height="116" fill="#FFFFFF"/>
        `)
      },
      {
        id: 'netherlands', iso: '528', name: 'オランダ', capital: 'アムステルダム', capitalCoord: [4.90, 52.37],
        region: 'ヨーロッパ', groups: ['europe'], center: [5.3, 52.2],
        boxes: [[3.0, 50.5, 7.5, 54.0]],
        trivia: '国土の約4分の1が海面より低く、北部のアイセル湖や西フリースラント諸島の海岸線が印象的です。',
        flag: hStripes(['#AE1C28', '#FFFFFF', '#21468B'])
      },
      {
        id: 'belgium', iso: '056', name: 'ベルギー', capital: 'ブリュッセル', capitalCoord: [4.35, 50.85],
        region: 'ヨーロッパ', groups: ['europe'], center: [4.5, 50.5],
        trivia: 'EU本部が置かれるヨーロッパの交差点。北海に面する短い海岸線と、美食・建築文化で有名です。',
        flag: vStripes(['#000000', '#FDDA24', '#EF3340'])
      },
      {
        id: 'norway', iso: '578', name: 'ノルウェー', capital: 'オスロ', capitalCoord: [10.75, 59.91],
        region: 'ヨーロッパ', groups: ['europe'], center: [14.0, 64.8],
        boxes: [[4.0, 57.8, 31.5, 71.5]],
        trivia: '氷河が削った深い入り江「フィヨルド」と無数の沿岸の島々が生み出す、世界屈指の複雑な海岸線を持ちます。',
        flag: nordicCross('#BA0C2F', '#00205B', '#FFFFFF')
      },
      {
        id: 'sweden', iso: '752', name: 'スウェーデン', capital: 'ストックホルム', capitalCoord: [18.07, 59.33],
        region: 'ヨーロッパ', groups: ['europe'], center: [16.5, 62.5],
        trivia: 'スカンジナビア半島の東側を占める北欧最大の国。バルト海にはゴットランド島が浮かびます。',
        flag: nordicCross('#006AA7', '#FECC00')
      },
      {
        id: 'finland', iso: '246', name: 'フィンランド', capital: 'ヘルシンキ', capitalCoord: [24.94, 60.17],
        region: 'ヨーロッパ', groups: ['europe'], center: [25.5, 64.8],
        trivia: '「森と湖の国」と呼ばれ、18万以上の湖と南西部のオーランド諸島を有します。サウナの母国です。',
        flag: nordicCross('#FFFFFF', '#003580')
      },
      {
        id: 'denmark', iso: '208', name: 'デンマーク', capital: 'コペンハーゲン', capitalCoord: [12.57, 55.68],
        region: 'ヨーロッパ', groups: ['europe'], center: [10.5, 56.2],
        boxes: [[7.8, 54.4, 15.5, 58.0]],
        trivia: '北へ突き出すユトランド半島と首都があるシェラン島など400以上の島々からなる北欧の海洋国家です。',
        flag: nordicCross('#C8102E', '#FFFFFF')
      },
      {
        id: 'poland', iso: '616', name: 'ポーランド', capital: 'ワルシャワ', capitalCoord: [21.01, 52.23],
        region: 'ヨーロッパ', groups: ['europe'], center: [19.1, 52.0],
        trivia: '北はバルト海、南はカルパティア山脈に囲まれた丸みのある四角形の国土。ショパンの故郷です。',
        flag: hStripes(['#FFFFFF', '#DC143C'])
      },
      {
        id: 'ukraine', iso: '804', name: 'ウクライナ', capital: 'キーウ', capitalCoord: [30.52, 50.45],
        region: 'ヨーロッパ', groups: ['europe'], center: [31.2, 48.8],
        trivia: '肥沃な黒土地帯が広がる「ヨーロッパの穀倉」。南部の黒海に面し、国旗は青空と小麦畑を表します。',
        flag: hStripes(['#0057B7', '#FFD700'])
      },
      {
        id: 'greece', iso: '300', name: 'ギリシャ', capital: 'アテネ', capitalCoord: [23.73, 37.98],
        region: 'ヨーロッパ', groups: ['europe'], center: [23.8, 38.2],
        trivia: 'エーゲ海に散らばる数千の島々とペロポネソス半島、南に横たわるクレタ島が織りなす美しい多島海です。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#0D5EAF"/>
          <rect y="66.6" width="900" height="66.7" fill="#FFFFFF"/>
          <rect y="200" width="900" height="66.7" fill="#FFFFFF"/>
          <rect y="333.3" width="900" height="66.7" fill="#FFFFFF"/>
          <rect y="466.6" width="900" height="66.7" fill="#FFFFFF"/>
          <rect width="333.3" height="333.3" fill="#0D5EAF"/>
          <rect x="133.3" y="0" width="66.7" height="333.3" fill="#FFFFFF"/>
          <rect x="0" y="133.3" width="333.3" height="66.7" fill="#FFFFFF"/>
        `)
      },

      // --- アメリカ大陸 ---
      {
        id: 'usa', iso: '840', name: 'アメリカ合衆国', capital: 'ワシントンD.C.', capitalCoord: [-77.04, 38.91],
        region: '北アメリカ', groups: ['americas'], center: [-110.0, 44.0],
        boxes: [[-126.0, 24.0, -66.0, 50.0], [-180.0, 51.0, -129.0, 72.0], [170.0, 51.0, 180.0, 72.0], [-161.0, 18.5, -154.0, 22.5]],
        trivia: '50州からなる大国。本土48州に加え、北西の広大なアラスカ州と太平洋に浮かぶハワイ諸島で構成されます。',
        flag: buildUSAFlag()
      },
      {
        id: 'canada', iso: '124', name: 'カナダ', capital: 'オタワ', capitalCoord: [-75.70, 45.42],
        region: '北アメリカ', groups: ['americas'], center: [-96.0, 62.0],
        trivia: '世界第2位の面積と世界最長の海岸線を誇ります。中央のハドソン湾と北極諸島の複雑な島々が特徴です。',
        flag: wrapFlag(`
          <rect width="225" height="600" x="0" fill="#FF0000"/>
          <rect width="450" height="600" x="225" fill="#FFFFFF"/>
          <rect width="225" height="600" x="675" fill="#FF0000"/>
          <path d="M 450,115 L 478,198 L 520,186 L 502,265 L 578,235 L 564,276 L 616,296 L 570,342 L 584,380 L 506,366 L 516,406 L 462,396 L 464,488 L 436,488 L 438,396 L 384,406 L 394,366 L 316,380 L 330,342 L 284,296 L 336,276 L 322,235 L 398,265 L 380,186 L 422,198 Z" fill="#FF0000"/>
        `)
      },
      {
        id: 'mexico', iso: '484', name: 'メキシコ', capital: 'メキシコシティ', capitalCoord: [-99.13, 19.43],
        region: '北アメリカ', groups: ['americas'], center: [-102.5, 23.6],
        trivia: '北西に細長く伸びるバハ・カリフォルニア半島と、東に突き出すユカタン半島が左右の大きな特徴です。',
        flag: vStripes(['#006847', '#FFFFFF', '#CE1126'], `
          <circle cx="450" cy="300" r="64" fill="none" stroke="#006847" stroke-width="10" stroke-dasharray="165 65" stroke-dashoffset="-18"/>
          <path d="M 422,272 Q 450,250 478,272 L 466,318 L 450,330 L 434,318 Z" fill="#8B5A2B"/>
          <circle cx="450" cy="264" r="10" fill="#8B5A2B"/>
        `)
      },
      {
        id: 'brazil', iso: '076', name: 'ブラジル', capital: 'ブラジリア', capitalCoord: [-47.88, -15.79],
        region: '南アメリカ', groups: ['americas'], center: [-52.0, -14.2],
        trivia: '南アメリカ大陸の約半分を占める大国。アマゾン川の広大な河口デルタや長い大西洋岸を持ちます。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#009C3B"/>
          <polygon points="450,68 812,300 450,532 88,300" fill="#FFDF00"/>
          <circle cx="450" cy="300" r="148" fill="#002776"/>
          <path d="M 304,274 Q 450,240 596,318 L 591,340 Q 450,264 302,296 Z" fill="#FFFFFF"/>
          <circle cx="468" cy="246" r="7" fill="#FFFFFF"/><circle cx="420" cy="336" r="6" fill="#FFFFFF"/>
          <circle cx="450" cy="362" r="7" fill="#FFFFFF"/><circle cx="482" cy="342" r="6" fill="#FFFFFF"/>
          <circle cx="450" cy="396" r="6" fill="#FFFFFF"/><circle cx="372" cy="346" r="6" fill="#FFFFFF"/>
        `)
      },
      {
        id: 'argentina', iso: '032', name: 'アルゼンチン', capital: 'ブエノスアイレス', capitalCoord: [-58.38, -34.60],
        region: '南アメリカ', groups: ['americas'], center: [-64.0, -38.4],
        trivia: '南米南東部に縦長に広がる国。最南端のフエゴ島やパタゴニア地方、国旗の「五月の太陽」で知られます。',
        flag: hStripes(['#74ACDF', '#FFFFFF', '#74ACDF'], `
          <polygon points="${starPts(450, 300, 72, 42, 16)}" fill="#F6B40E"/>
          <circle cx="450" cy="300" r="36" fill="#F6B40E" stroke="#85340A" stroke-width="3"/>
        `)
      },
      {
        id: 'chile', iso: '152', name: 'チリ', capital: 'サンティアゴ', capitalCoord: [-70.67, -33.45],
        region: '南アメリカ', groups: ['americas'], center: [-71.5, -36.5],
        boxes: [[-76.0, -56.5, -66.0, -17.3]],
        trivia: '南北約4,300kmの極端に細長い国土を持ち、南部パタゴニアには無数の島とフィヨルドが連なります。',
        flag: wrapFlag(`
          <rect width="900" height="300" y="0" fill="#FFFFFF"/>
          <rect width="900" height="300" y="300" fill="#D52B1E"/>
          <rect width="300" height="300" fill="#0039A6"/>
          <polygon points="${starPts(150, 150, 76, 30)}" fill="#FFFFFF"/>
        `)
      },
      {
        id: 'peru', iso: '604', name: 'ペルー', capital: 'リマ', capitalCoord: [-77.04, -12.05],
        region: '南アメリカ', groups: ['americas'], center: [-75.0, -9.2],
        trivia: 'アンデス山脈の古代インカ遺跡「マチュピチュ」やナスカの地上絵、チチカカ湖を擁する南米の国です。',
        flag: vStripes(['#D91023', '#FFFFFF', '#D91023'])
      },
      {
        id: 'colombia', iso: '170', name: 'コロンビア', capital: 'ボゴタ', capitalCoord: [-74.07, 4.71],
        region: '南アメリカ', groups: ['americas'], center: [-74.3, 4.6],
        trivia: '南米で唯一、太平洋とカリブ海の両方に面する国。豊かなコーヒー産地と多様な生態系で知られます。',
        flag: wrapFlag(`
          <rect width="900" height="300" y="0" fill="#FCD116"/>
          <rect width="900" height="150" y="300" fill="#003893"/>
          <rect width="900" height="150" y="450" fill="#CE1126"/>
        `)
      },
      {
        id: 'cuba', iso: '192', name: 'キューバ', capital: 'ハバナ', capitalCoord: [-82.37, 23.11],
        region: '北アメリカ', groups: ['americas'], center: [-79.5, 21.5],
        trivia: 'カリブ海最大の島国。細長く弓なりに曲がった本島と南西のフベントゥド島は「カリブのワニ」に例えられます。',
        flag: hStripes(['#002A8F', '#FFFFFF', '#002A8F', '#FFFFFF', '#002A8F'], `
          <polygon points="0,0 450,300 0,600" fill="#CF142B"/>
          <polygon points="${starPts(155, 300, 78, 30)}" fill="#FFFFFF"/>
        `)
      },

      // --- アフリカ・オセアニア ---
      {
        id: 'egypt', iso: '818', name: 'エジプト', capital: 'カイロ', capitalCoord: [31.24, 30.04],
        region: 'アフリカ', groups: ['africa_oceania'], center: [30.8, 26.8],
        trivia: '西と南の国境がほぼ直線で四角い形をしており、紅海を挟んだ右上に三角形のシナイ半島が突き出ています。',
        flag: hStripes(['#CE1126', '#FFFFFF', '#000000'], `
          <g fill="#C09300">
            <path d="M 450,224 L 468,242 L 464,258 L 498,246 L 504,324 L 480,342 L 474,366 L 450,356 L 426,366 L 420,342 L 396,324 L 402,246 L 436,258 L 432,242 Z"/>
            <rect x="436" y="268" width="28" height="58" rx="6" fill="#FFFFFF" stroke="#C09300" stroke-width="5"/>
          </g>
        `)
      },
      {
        id: 'south_africa', iso: '710', name: '南アフリカ', capital: 'プレトリア', capitalCoord: [28.19, -25.75],
        region: 'アフリカ', groups: ['africa_oceania'], center: [25.0, -29.0],
        boxes: [[16.0, -35.2, 33.2, -22.0]],
        trivia: 'アフリカ大陸最南端を占める国。国土の内側にレソト王国がすっぽりと囲まれた独特の穴あき形状が特徴です。',
        flag: wrapFlag(`
          <rect width="900" height="300" y="0" fill="#DE3831"/>
          <rect width="900" height="300" y="300" fill="#002395"/>
          <path d="M 0,0 L 380,300 L 0,600" fill="none" stroke="#FFFFFF" stroke-width="196"/>
          <path d="M 350,300 L 900,300" stroke="#FFFFFF" stroke-width="196"/>
          <path d="M 0,0 L 380,300 L 0,600" fill="none" stroke="#007A4D" stroke-width="124"/>
          <path d="M 350,300 L 900,300" stroke="#007A4D" stroke-width="124"/>
          <polygon points="0,78 278,300 0,522" fill="#FFB612"/>
          <polygon points="0,126 218,300 0,474" fill="#000000"/>
        `)
      },
      {
        id: 'morocco', iso: '504', name: 'モロッコ', capital: 'ラバト', capitalCoord: [-6.84, 34.02],
        region: 'アフリカ', groups: ['africa_oceania'], center: [-7.1, 31.8],
        trivia: 'アフリカ北西端に位置し、ジブラルタル海峡を挟んでヨーロッパと向き合う歴史と色彩の国です。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#C1272D"/>
          <polygon points="${starPts(450, 300, 118, 46)}" fill="none" stroke="#006233" stroke-width="20" stroke-linejoin="miter"/>
        `)
      },
      {
        id: 'kenya', iso: '404', name: 'ケニア', capital: 'ナイロビ', capitalCoord: [36.82, -1.29],
        region: 'アフリカ', groups: ['africa_oceania'], center: [37.9, 0.2],
        trivia: '赤道直下の東アフリカの国。マサイマラ国立保護区の雄大なサバンナや大地溝帯で知られます。',
        flag: wrapFlag(`
          <rect y="0" width="900" height="180" fill="#000000"/>
          <rect y="180" width="900" height="30" fill="#FFFFFF"/>
          <rect y="210" width="900" height="180" fill="#BB0000"/>
          <rect y="390" width="900" height="30" fill="#FFFFFF"/>
          <rect y="420" width="900" height="180" fill="#006600"/>
          <line x1="365" y1="450" x2="535" y2="150" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/>
          <line x1="535" y1="450" x2="365" y2="150" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/>
          <ellipse cx="450" cy="300" rx="68" ry="128" fill="#BB0000" stroke="#FFFFFF" stroke-width="6"/>
          <ellipse cx="450" cy="300" rx="34" ry="120" fill="#000000"/>
          <ellipse cx="450" cy="300" rx="14" ry="26" fill="#FFFFFF"/>
        `)
      },
      {
        id: 'nigeria', iso: '566', name: 'ナイジェリア', capital: 'アブジャ', capitalCoord: [7.49, 9.06],
        region: 'アフリカ', groups: ['africa_oceania'], center: [8.7, 9.1],
        trivia: 'アフリカ最大の人口を誇る西アフリカの大国。南部はニジェール川デルタがギニア湾に広がります。',
        flag: vStripes(['#008751', '#FFFFFF', '#008751'])
      },
      {
        id: 'australia', iso: '036', name: 'オーストラリア', capital: 'キャンベラ', capitalCoord: [149.13, -35.28],
        region: 'オセアニア', groups: ['africa_oceania'], center: [134.0, -25.5],
        boxes: [[112.0, -44.5, 154.5, -9.5]],
        trivia: '一つの国で一つの大陸全体を占めます。北部のカーペンタリア湾のくぼみと南東のタスマニア島が特徴です。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#00008B"/>
          ${unionJackGroup(450, 300)}
          <polygon points="${starPts(225, 450, 72, 32, 7)}" fill="#FFFFFF"/>
          <polygon points="${starPts(675, 110, 36, 16, 7)}" fill="#FFFFFF"/>
          <polygon points="${starPts(580, 260, 36, 16, 7)}" fill="#FFFFFF"/>
          <polygon points="${starPts(765, 225, 36, 16, 7)}" fill="#FFFFFF"/>
          <polygon points="${starPts(675, 485, 36, 16, 7)}" fill="#FFFFFF"/>
          <polygon points="${starPts(725, 330, 20, 9, 5)}" fill="#FFFFFF"/>
        `)
      },
      {
        id: 'new_zealand', iso: '554', name: 'ニュージーランド', capital: 'ウェリントン', capitalCoord: [174.78, -41.29],
        region: 'オセアニア', groups: ['africa_oceania'], center: [172.5, -41.2],
        boxes: [[165.5, -47.8, 179.0, -34.0]],
        trivia: 'クック海峡を挟んだ北島と南島、最南端のスチュワート島からなる大自然の島国。フィヨルドランドも有名です。',
        flag: wrapFlag(`
          <rect width="900" height="600" fill="#00247D"/>
          ${unionJackGroup(450, 300)}
          <polygon points="${starPts(675, 120, 38, 15)}" fill="#CC142B" stroke="#FFFFFF" stroke-width="6"/>
          <polygon points="${starPts(575, 255, 34, 14)}" fill="#CC142B" stroke="#FFFFFF" stroke-width="6"/>
          <polygon points="${starPts(765, 230, 30, 12)}" fill="#CC142B" stroke="#FFFFFF" stroke-width="6"/>
          <polygon points="${starPts(675, 475, 42, 17)}" fill="#CC142B" stroke="#FFFFFF" stroke-width="6"/>
        `)
      },
      {
        id: 'papua_new_guinea', iso: '598', name: 'パプアニューギニア', capital: 'ポートモレスビー', capitalCoord: [147.18, -9.44],
        region: 'オセアニア', groups: ['africa_oceania'], center: [145.5, -6.3],
        boxes: [[140.5, -12.0, 156.5, -0.5]],
        trivia: '世界第2位の島ニューギニア島の東半分とニューブリテン島などの島嶼からなり、800以上の言語が話されます。',
        flag: buildPNGFlag()
      }
    ];

    

let _soundEnabled = true;
let audioCtx = null;
export function isGeoSoundEnabled() { return _soundEnabled; }
export function setGeoSoundEnabled(v) { _soundEnabled = Boolean(v); }
function playGeoTone(freq, duration, type = 'triangle', offset = 0, vol = 0.14) {
  if (!_soundEnabled) return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime + offset;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  } catch (_) {}
}
export function playGeoSound(kind) {
  if (!_soundEnabled) return;
  if (kind === 'correct') {
    playGeoTone(587.33, 0.12, 'triangle', 0, 0.14);
    playGeoTone(880.00, 0.24, 'triangle', 0.08, 0.16);
  } else if (kind === 'wrong') {
    playGeoTone(220.00, 0.14, 'sawtooth', 0, 0.10);
    playGeoTone(174.61, 0.24, 'sawtooth', 0.11, 0.10);
  } else if (kind === 'click') {
    playGeoTone(520, 0.045, 'sine', 0, 0.06);
  } else if (kind === 'finish') {
    playGeoTone(523.25, 0.14, 'triangle', 0, 0.13);
    playGeoTone(659.25, 0.14, 'triangle', 0.12, 0.13);
    playGeoTone(783.99, 0.14, 'triangle', 0.24, 0.13);
    playGeoTone(1046.50, 0.4, 'triangle', 0.36, 0.16);
  }
}

export const ISO_TO_MAP_ID = {
  '392': 'jp', '643': 'ru', '156': 'cn', '410': 'kr', '158': 'tw', '356': 'in', '360': 'id', '608': 'ph',
  '704': 'vn', '764': 'th', '458': 'my', '702': 'sg', '682': 'sa', '784': 'ae', '364': 'ir', '398': 'kz',
  '792': 'tr', '826': 'uk', '250': 'fr', '276': 'de', '380': 'it', '724': 'es', '620': 'pt', '756': 'ch',
  '528': 'nl', '056': 'be', '578': 'no', '752': 'se', '246': 'fi', '208': 'dk', '616': 'pl', '804': 'ua',
  '300': 'gr', '840': 'us', '124': 'ca', '484': 'mx', '076': 'br', '032': 'ar', '152': 'cl', '604': 'pe',
  '170': 'co', '192': 'cu', '818': 'eg', '710': 'za', '504': 'ma', '404': 'ke', '566': 'ng', '036': 'au',
  '554': 'nz', '598': 'pg'
};
export const MAP_ID_TO_C50 = Object.fromEntries(
  COUNTRIES_50.map((c) => [ISO_TO_MAP_ID[c.iso] || c.id, c])
);
