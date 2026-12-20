// 世界の比べっこデータ（公表値の概数。「約」は概数・資料により差あり）
export const RECORD_CATS = [
  { id: 'mountain', label: '山の高さ', unit: 'm', ref: 'fuji', mode: 'vertical' },
  { id: 'river', label: '川の長さ', unit: 'km', ref: 'shinano', mode: 'horizontal' },
  { id: 'lake', label: '湖の広さ', unit: 'km²', ref: 'biwa', mode: 'disc' },
  { id: 'building', label: '高い建物', unit: 'm', ref: 'skytree', mode: 'vertical' },
  { id: 'landmark', label: '有名な建造物', unit: 'm', ref: 'tokyotower', mode: 'vertical' }
];

export const RECORDS = {
  mountain: [
    { id: 'everest', name: 'エベレスト', v: 8849, place: 'ネパール・中国', lat: 27.99, lon: 86.93, note: '世界一高い山。富士山を2つ積んでもまだ届きません。' },
    { id: 'k2', name: 'K2', v: 8611, place: 'パキスタン・中国', lat: 35.88, lon: 76.51, note: '世界第2位。登るのが特に難しい山として知られます。' },
    { id: 'kangchenjunga', name: 'カンチェンジュンガ', v: 8586, place: 'ネパール・インド', lat: 27.70, lon: 88.15, note: '世界第3位の高峰です。' },
    { id: 'aconcagua', name: 'アコンカグア', v: 6961, place: 'アルゼンチン', lat: -32.65, lon: -70.01, note: '南北アメリカ大陸で一番高い山。' },
    { id: 'denali', name: 'デナリ', v: 6190, place: 'アメリカ（アラスカ）', lat: 63.07, lon: -151.01, note: '北アメリカ最高峰。' },
    { id: 'kilimanjaro', name: 'キリマンジャロ', v: 5895, place: 'タンザニア', lat: -3.07, lon: 37.36, note: 'アフリカ最高峰。赤道の近くなのに山頂には氷河があります。' },
    { id: 'elbrus', name: 'エルブルス', v: 5642, place: 'ロシア', lat: 43.35, lon: 42.44, note: 'ヨーロッパ最高峰とされる火山。' },
    { id: 'vinson', name: 'ビンソン・マシフ', v: 4892, place: '南極', lat: -78.53, lon: -85.62, note: '南極大陸の最高峰。' },
    { id: 'montblanc', name: 'モンブラン', v: 4806, place: 'フランス・イタリア', lat: 45.83, lon: 6.87, note: 'アルプス山脈の最高峰。' },
    { id: 'matterhorn', name: 'マッターホルン', v: 4478, place: 'スイス・イタリア', lat: 45.98, lon: 7.66, note: 'とがった三角形の形で有名です。' },
    { id: 'fuji', name: '富士山', v: 3776, place: '日本', lat: 35.36, lon: 138.73, note: '日本一高い山。世界の山と比べる基準にしましょう。' },
    { id: 'kitadake', name: '北岳', v: 3193, place: '日本', lat: 35.67, lon: 138.24, note: '日本で2番目に高い山（山梨県）。' },
    { id: 'kosciuszko', name: 'コジアスコ山', v: 2228, place: 'オーストラリア', lat: -36.46, lon: 148.26, note: 'オーストラリア大陸の最高峰。意外と低い山です。' }
  ],
  river: [
    { id: 'nile', name: 'ナイル川', v: 6650, place: 'アフリカ', lat: 26.8, lon: 31.4, note: '世界一長いとされる川（資料により異なります）。' },
    { id: 'amazon', name: 'アマゾン川', v: 6400, place: '南アメリカ', lat: -3.1, lon: -60.0, note: '流れる水の量は世界一。ナイル川と1位を争います。' },
    { id: 'yangtze', name: '長江', v: 6300, place: '中国', lat: 30.6, lon: 114.3, note: 'アジアで一番長い川。' },
    { id: 'mississippi', name: 'ミシシッピ川', v: 6275, place: 'アメリカ', lat: 35.1, lon: -90.1, note: 'ミズーリ川と合わせた長さです。' },
    { id: 'yellow', name: '黄河', v: 5464, place: '中国', lat: 34.8, lon: 113.6, note: '中国文明が生まれた川。' },
    { id: 'mekong', name: 'メコン川', v: 4350, place: '東南アジア', lat: 15.1, lon: 105.8, note: '6か国を流れる国際河川。' },
    { id: 'danube', name: 'ドナウ川', v: 2850, place: 'ヨーロッパ', lat: 47.5, lon: 19.0, note: '10か国を流れる、世界で一番多くの国を通る川の一つ。' },
    { id: 'rhine', name: 'ライン川', v: 1230, place: 'ヨーロッパ', lat: 50.9, lon: 7.0, note: '工業と船の輸送で栄えた川。' },
    { id: 'shinano', name: '信濃川', v: 367, place: '日本', lat: 37.9, lon: 139.0, note: '日本一長い川。世界の大河と比べるととても短いです。' },
    { id: 'tone', name: '利根川', v: 322, place: '日本', lat: 35.9, lon: 140.5, note: '日本で2番目に長く、流域面積は日本一。' }
  ],
  lake: [
    { id: 'caspian', name: 'カスピ海', v: 371000, place: 'ロシアなど5か国', lat: 41.7, lon: 50.7, note: '世界一広い湖。日本の面積（約37.8万km²）とほぼ同じ！' },
    { id: 'superior', name: 'スペリオル湖', v: 82100, place: 'アメリカ・カナダ', lat: 47.7, lon: -87.5, note: '淡水の湖で世界最大級。' },
    { id: 'victoria', name: 'ビクトリア湖', v: 68800, place: 'ウガンダ・ケニア・タンザニア', lat: -1.0, lon: 33.0, note: 'アフリカ最大の湖。' },
    { id: 'huron', name: 'ヒューロン湖', v: 59600, place: 'アメリカ・カナダ', lat: 44.8, lon: -82.4, note: '五大湖の一つ。' },
    { id: 'michigan', name: 'ミシガン湖', v: 58000, place: 'アメリカ', lat: 43.9, lon: -87.1, note: '五大湖で唯一、全部がアメリカにあります。' },
    { id: 'tanganyika', name: 'タンガニーカ湖', v: 32900, place: 'アフリカ', lat: -6.2, lon: 29.6, note: '世界で2番目に深い湖。' },
    { id: 'baikal', name: 'バイカル湖', v: 31500, place: 'ロシア', lat: 53.5, lon: 108.2, note: '世界一深く、世界の淡水の約2割をたくわえます。' },
    { id: 'biwa', name: '琵琶湖', v: 669, place: '日本（滋賀県）', lat: 35.3, lon: 136.1, note: '日本一大きい湖。それでも世界の大きな湖に比べるととても小さいです。' },
    { id: 'kasumigaura', name: '霞ヶ浦', v: 168, place: '日本（茨城県）', lat: 36.0, lon: 140.4, note: '日本で2番目に広い湖。' }
  ],
  building: [
    { id: 'burj', name: 'ブルジュ・ハリファ', v: 828, place: 'アラブ首長国連邦', lat: 25.2, lon: 55.27, note: '世界一高いビル。東京タワーを2.5個積んだ高さです。' },
    { id: 'skytree', name: '東京スカイツリー', v: 634, place: '日本', lat: 35.71, lon: 139.81, note: '自立式の電波塔として世界一級の高さ。' },
    { id: 'shanghai', name: '上海タワー', v: 632, place: '中国', lat: 31.23, lon: 121.51, note: '世界で2番目に高いビル。' },
    { id: 'abraj', name: 'アブラージュ・アル・ベイト', v: 601, place: 'サウジアラビア', lat: 21.42, lon: 39.83, note: 'メッカにある巨大な時計塔ビル。' },
    { id: 'lotte', name: 'ロッテワールドタワー', v: 555, place: '韓国', lat: 37.51, lon: 127.1, note: '韓国で一番高いビル。' },
    { id: 'wtc', name: 'ワン・ワールド・トレード・センター', v: 541, place: 'アメリカ', lat: 40.71, lon: -74.01, note: '高さ1776フィート。アメリカ独立の年にちなみます。' },
    { id: 'taipei101', name: '台北101', v: 508, place: '台湾', lat: 25.03, lon: 121.56, note: '地震に強い巨大な振り子で揺れをおさえます。' },
    { id: 'empire', name: 'エンパイア・ステート・ビル', v: 443, place: 'アメリカ', lat: 40.75, lon: -73.99, note: 'アンテナを含む高さ。ニューヨークの象徴。' },
    { id: 'tokyotower', name: '東京タワー', v: 333, place: '日本', lat: 35.66, lon: 139.75, note: '1958年完成。パリのエッフェル塔より少し高い。' },
    { id: 'harukas', name: 'あべのハルカス', v: 300, place: '日本（大阪）', lat: 34.65, lon: 135.51, note: '日本で一番高いビル（超高層ビルとして）。' }
  ],
  landmark: [
    { id: 'tokyotower', name: '東京タワー', v: 333, place: '日本', lat: 35.66, lon: 139.75, note: '赤と白の電波塔。' },
    { id: 'eiffel', name: 'エッフェル塔', v: 330, place: 'フランス', lat: 48.86, lon: 2.29, note: '1889年のパリ万博のために建てられました。' },
    { id: 'washington', name: 'ワシントン記念塔', v: 169, place: 'アメリカ', lat: 38.89, lon: -77.04, note: '石でできた建物では世界一の高さ級。' },
    { id: 'cologne', name: 'ケルン大聖堂', v: 157, place: 'ドイツ', lat: 50.94, lon: 6.96, note: '完成まで600年以上かかりました。' },
    { id: 'pyramid', name: 'ギザの大ピラミッド', v: 139, place: 'エジプト', lat: 29.98, lon: 31.13, note: '約4500年前の建造。今の高さ（約139m）です。' },
    { id: 'ushiku', name: '牛久大仏', v: 120, place: '日本（茨城県）', lat: 35.98, lon: 140.22, note: '立つ仏像として世界級の高さ。' },
    { id: 'bigben', name: 'ビッグ・ベン（時計塔）', v: 96, place: 'イギリス', lat: 51.5, lon: -0.12, note: 'ロンドンの時計塔。正式名はエリザベス・タワー。' },
    { id: 'liberty', name: '自由の女神（台座まで）', v: 93, place: 'アメリカ', lat: 40.69, lon: -74.04, note: 'フランスからの贈り物。台座を含む高さです。' },
    { id: 'taj', name: 'タージ・マハル', v: 73, place: 'インド', lat: 27.17, lon: 78.04, note: '白い大理石の霊廟。' },
    { id: 'opera', name: 'シドニー・オペラハウス', v: 65, place: 'オーストラリア', lat: -33.86, lon: 151.22, note: '貝がらのような屋根が目印。' },
    { id: 'pisa', name: 'ピサの斜塔', v: 56, place: 'イタリア', lat: 43.72, lon: 10.4, note: '工事中から傾いた塔。' },
    { id: 'todaiji', name: '東大寺大仏殿', v: 49, place: '日本（奈良県）', lat: 34.69, lon: 135.84, note: '世界最大級の木造建築の一つ。' },
    { id: 'colosseum', name: 'コロッセオ', v: 48, place: 'イタリア', lat: 41.89, lon: 12.49, note: '古代ローマの円形闘技場。' }
  ]
};

export function formatRecordValue(cat, v) {
  if (cat.unit === 'km²') {
    return v >= 10000 ? `約${(v / 10000).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万km²` : `約${v.toLocaleString('ja-JP')}km²`;
  }
  return `約${v.toLocaleString('ja-JP')}${cat.unit}`;
}

// 日本国内比べっこ用データ（追加わずか ~4KB・同一3Dステージで描画）
export const JAPAN_RECORD_CATS = [
  { id: 'jp_mountain', label: '日本の山の高さ', unit: 'm', ref: 'fuji', mode: 'vertical' },
  { id: 'jp_river', label: '日本の川の長さ', unit: 'km', ref: 'shinano', mode: 'horizontal' },
  { id: 'jp_lake', label: '日本の湖の広さ', unit: 'km²', ref: 'biwa', mode: 'disc' },
  { id: 'jp_landmark', label: '日本の高い建造物', unit: 'm', ref: 'skytree', mode: 'vertical' }
];

export const JAPAN_RECORDS = {
  jp_mountain: [
    { id: 'fuji', name: '富士山', v: 3776, place: '山梨県・静岡県', lat: 35.36, lon: 138.73, note: '日本最高峰の独立峰（成層火山）。きれいな円すい形が特徴です。' },
    { id: 'kitadake', name: '北岳', v: 3193, place: '山梨県', lat: 35.67, lon: 138.24, note: '南アルプス最高峰で、日本で2番目に高い山です。' },
    { id: 'hotakadake', name: '奥穂高岳', v: 3190, place: '長野県・岐阜県', lat: 36.29, lon: 137.65, note: '北アルプス最高峰。国内3位タイの高峰です。' },
    { id: 'ainodake', name: '間ノ岳', v: 3190, place: '山梨県・静岡県', lat: 35.65, lon: 138.23, note: '北岳のすぐ南に連なる南アルプスの高峰（3位タイ）。' },
    { id: 'yarigatake', name: '槍ヶ岳', v: 3180, place: '長野県・岐阜県', lat: 36.34, lon: 137.65, note: 'とがった穂先のようなシルエットから「日本のマッターホルン」と呼ばれます。' },
    { id: 'ontake', name: '御嶽山', v: 3067, place: '長野県・岐阜県', lat: 35.89, lon: 137.48, note: '独立した大型の複成火山。古くから信仰の山として知られます。' },
    { id: 'tateyama', name: '立山（雄山）', v: 3015, place: '富山県', lat: 36.57, lon: 137.62, note: '富士山・白山と並ぶ日本三霊山のひとつ。' },
    { id: 'hakusan', name: '白山', v: 2702, place: '石川県・岐阜県', lat: 36.15, lon: 136.77, note: '加賀・飛騨・越前を見渡す日本三霊山のひとつ。' },
    { id: 'asahidake', name: '大雪山（旭岳）', v: 2291, place: '北海道', lat: 43.66, lon: 142.85, note: '北海道の最高峰。北の大地のため2,000m台でも森林限界が低く高山植物が豊富です。' },
    { id: 'daisen', name: '大山', v: 1729, place: '鳥取県', lat: 35.37, lon: 133.54, note: '中国地方の最高峰。「伯耆富士」とも呼ばれます。' },
    { id: 'aso', name: '阿蘇山', v: 1592, place: '熊本県', lat: 32.88, lon: 131.10, note: '世界有数の巨大カルデラを持つ九州を代表する活火山。' },
    { id: 'sakurajima', name: '桜島', v: 1117, place: '鹿児島県', lat: 31.58, lon: 130.66, note: '錦江湾に浮かぶ鹿児島のシンボルとなる活火山。' },
    { id: 'tsukuba', name: '筑波山', v: 877, place: '茨城県', lat: 36.23, lon: 140.11, note: '関東平野にそびえる「西の富士、東の筑波」と並び称される双耳峰。' },
    { id: 'takao', name: '高尾山', v: 599, place: '東京都', lat: 35.63, lon: 139.24, note: '都心から近く、世界で最も登山客が多い山のひとつ。' }
  ],
  jp_river: [
    { id: 'shinano', name: '信濃川', v: 367, place: '長野県・新潟県', lat: 37.9, lon: 139.0, note: '日本一長い川（長野県内では「千曲川」と呼ばれます）。' },
    { id: 'tone', name: '利根川', v: 322, place: '群馬県・千葉県ほか', lat: 35.9, lon: 140.5, note: '長さ全国2位、川の流域面積は日本一。「坂東太郎」の異名を持ちます。' },
    { id: 'ishikari', name: '石狩川', v: 268, place: '北海道', lat: 43.25, lon: 141.35, note: '長さ全国3位、北海道一の大河です。' },
    { id: 'teshio', name: '天塩川', v: 256, place: '北海道', lat: 44.88, lon: 141.75, note: '北海道北部の名寄盆地などを北流して日本海へ注ぐ長さ4位の川。' },
    { id: 'kitakami', name: '北上川', v: 249, place: '岩手県・宮城県', lat: 38.43, lon: 141.32, note: '東北地方で一番長く、広大な仙台平野などを潤す川。' },
    { id: 'abukuma', name: '阿武隈川', v: 239, place: '福島県・宮城県', lat: 38.05, lon: 140.91, note: '福島県の中通りを北流して宮城県太平洋岸へ注ぎます。' },
    { id: 'mogami', name: '最上川', v: 229, place: '山形県', lat: 38.92, lon: 139.83, note: 'ひとつの県の中だけを流れる川として日本最長です。' },
    { id: 'kiso', name: '木曽川', v: 227, place: '長野県・愛知県ほか', lat: 35.06, lon: 136.73, note: '濃尾平野を潤す木曽三川の中心。' },
    { id: 'tenryu', name: '天竜川', v: 213, place: '長野県・静岡県', lat: 34.65, lon: 137.80, note: '諏訪湖を水源として伊那谷や遠州平野を流れます。' },
    { id: 'shimanto', name: '四万十川', v: 196, place: '高知県', lat: 32.97, lon: 132.99, note: '本流に大きなダムがなく「日本最後の清流」とも呼ばれます。' },
    { id: 'yodo', name: '淀川', v: 75, place: '大阪府ほか', lat: 34.68, lon: 135.42, note: '琵琶湖から流れ出し（瀬田川・宇治川を経て）大阪湾へ注ぐ関西の大動脈。' },
    { id: 'sumida', name: '隅田川', v: 24, place: '東京都', lat: 35.71, lon: 139.80, note: '東京下町を流れ東京湾へ注ぐ歴史ある川。信濃川と比べると約15分の1の長さです。' }
  ],
  jp_lake: [
    { id: 'biwa', name: '琵琶湖', v: 669, place: '滋賀県', lat: 35.3, lon: 136.1, note: '日本最大の湖（滋賀県の面積の約6分の1）。約400万年の歴史を持つ古代湖です。' },
    { id: 'kasumigaura', name: '霞ヶ浦', v: 168, place: '茨城県', lat: 36.0, lon: 140.4, note: '日本で2番目に広い湖（西浦中心値）。かつて海とつながっていた海跡湖。' },
    { id: 'saroma', name: 'サロマ湖', v: 152, place: '北海道', lat: 44.14, lon: 143.82, note: '日本で3番目に広く、オホーツク海と細い砂州で隔てられた日本最大の汽水湖。' },
    { id: 'inawashiro', name: '猪苗代湖', v: 103, place: '福島県', lat: 37.47, lon: 140.09, note: '全国4位。「天鏡湖」とも呼ばれる磐梯山南麓の大きな湖。' },
    { id: 'nakaumi', name: '中海', v: 86, place: '鳥取県・島根県', lat: 35.47, lon: 133.19, note: '全国5位。宍道湖と大橋川でつながる汽水湖です。' },
    { id: 'kussharo', name: '屈斜路湖', v: 80, place: '北海道', lat: 43.62, lon: 144.32, note: '日本最大のカルデラ湖（面積全国6位）。湖の中央に大きな中島があります。' },
    { id: 'shinji', name: '宍道湖', v: 79, place: '島根県', lat: 35.44, lon: 132.96, note: '全国7位。ヤマトシジミ漁と夕日で有名な汽水湖。' },
    { id: 'shikotsu', name: '支笏湖', v: 78, place: '北海道', lat: 42.77, lon: 141.33, note: '全国8位。最大水深360mと日本第2の深さを誇る日本最北の不凍湖。' },
    { id: 'toya', name: '洞爺湖', v: 71, place: '北海道', lat: 42.60, lon: 140.85, note: '全国9位。南岸に昭和新山や有珠山がそびえるカルデラ湖。' },
    { id: 'hamana', name: '浜名湖', v: 65, place: '静岡県', lat: 34.74, lon: 137.58, note: '全国10位。太平洋と今切口でつながる汽水湖でウナギ養殖が有名。' },
    { id: 'towada', name: '十和田湖', v: 61, place: '青森県・秋田県', lat: 40.47, lon: 140.88, note: '全国12位。二重カルデラからなる美しい湖で奥入瀬渓流が流れ出します。' },
    { id: 'suwa', name: '諏訪湖', v: 13, place: '長野県', lat: 36.05, lon: 138.08, note: '標高759mにある信州最大の湖。冬の「御神渡り」で知られます。' },
    { id: 'ashi', name: '芦ノ湖', v: 7, place: '神奈川県', lat: 35.20, lon: 139.01, note: '箱根のカルデラ湖。琵琶湖と比べると約100分の1の広さです。' }
  ],
  jp_landmark: [
    { id: 'skytree', name: '東京スカイツリー', v: 634, place: '東京都', lat: 35.71, lon: 139.81, note: '高さ日本一・自立式電波塔として世界一のタワー（634m＝武蔵）。' },
    { id: 'tokyotower', name: '東京タワー', v: 333, place: '東京都', lat: 35.66, lon: 139.75, note: '1958年完成。赤と白の鉄塔で親しまれる東京のランドマーク。' },
    { id: 'azabudai', name: '麻布台ヒルズ 森JPタワー', v: 325, place: '東京都', lat: 35.66, lon: 139.74, note: '2023年にあべのハルカスを抜いて日本一高い超高層ビルになりました。' },
    { id: 'harukas', name: 'あべのハルカス', v: 300, place: '大阪府', lat: 34.65, lon: 135.51, note: '西日本一・大阪のシンボルとなる300mの超高層ビル。' },
    { id: 'akashikaikyo', name: '明石海峡大橋（主塔）', v: 298, place: '兵庫県', lat: 34.62, lon: 135.02, note: '淡路島と本州を結ぶ吊り橋。海面上から主塔頂部まで298mあります。' },
    { id: 'yokohama_lm', name: '横浜ランドマークタワー', v: 296, place: '神奈川県', lat: 35.45, lon: 139.63, note: '1993年完成、みなとみらいの象徴となる高さ296mのタワービル。' },
    { id: 'tmgh', name: '東京都庁第一本庁舎', v: 243, place: '東京都', lat: 35.69, lon: 139.69, note: '西新宿に建つツインタワー型の庁舎。無料展望室が人気です。' },
    { id: 'fukuokatower', name: '福岡タワー', v: 234, place: '福岡県', lat: 33.59, lon: 130.35, note: '海浜タワーとして日本一の高さを誇る、ガラス張りの三角柱タワー。' },
    { id: 'ushiku', name: '牛久大仏', v: 120, place: '茨城県', lat: 35.98, lon: 140.22, note: '台座を含め全高120m（像高100m）の巨大なブロンズ製立像。' },
    { id: 'taiyonotou', name: '太陽の塔', v: 70, place: '大阪府', lat: 34.81, lon: 135.53, note: '1970年大阪万博のシンボル。奈良の大仏殿よりひと回り高い70m。' },
    { id: 'todaiji', name: '東大寺大仏殿', v: 49, place: '奈良県', lat: 34.69, lon: 135.84, note: '木造建築として世界最大級のスケール（高さ約49m・幅約57m）。' }
  ]
};
