/* Monthly content endpoints are intentionally unconfigured. */
(function(){
  "use strict";
  window.TENOTSU_CALENDAR_CONFIG = {
    version: 1,
    // Month/day as MMDD numbers. Memorial dates are inside each follow period.
    memorials: [
      {id:"christmas", name:"クリスマス", start:1201, end:1225, days:[1224,1225]},
      {id:"year_end", name:"大晦日", start:1226, end:1231, days:[1231]},
      {id:"new_year", name:"お正月", start:101, end:105, days:[101,102,103]},
      {id:"valentine", name:"バレンタイン", start:201, end:214, days:[214]},
      {id:"white_day", name:"ホワイトデー", start:301, end:314, days:[314]}
    ],
    birthdays: [
      {id:"aa", name:"星野 緋奈", date:722},
      {id:"ab", name:"速水川 藍", date:214},
      {id:"ac", name:"草壁 翠", date:401},
      {id:"ad", name:"小麦沢 こがね", date:909},
      {id:"ae", name:"春日原 琥珀", date:820},
      {id:"af", name:"大道寺 真花", date:101},
      {id:"ag", name:"氷神 雪乃", date:1221},
      {id:"ah", name:"双沢 美空", date:609},
      {id:"ai", name:"双沢 夜空", date:609},
      {id:"aj", name:"芝桜 桃", date:303},
      {id:"ak", name:"紫藤 彩愛", date:1122},
      {id:"al", name:"餅月 里美", date:505},
      {id:"am", name:"草壁 萌", date:1010},
      {id:"an", name:"チャコ", date:707},
      {id:"ba", name:"天神 小春", date:410},
      {id:"bb", name:"霧島 真冬", date:115},
      {id:"bc", name:"日向 夏海", date:810},
      {id:"ca", name:"九十九 陽里", date:707},
      {id:"cb", name:"百瀬 ひかる", date:1101},
      {id:"cc", name:"九十九 玄一郎", date:1203},
      {id:"f03", name:"瑠璃", date:828},
      {id:"f04", name:"大河", date:518},
      {id:"f08", name:"サラ", date:904},
      {id:"f09", name:"李花", date:1024},
      {id:"f11", name:"ウズメ", date:1103},
      {id:"f12", name:"智恵", date:829},
      {id:"f13", name:"紬", date:828},
      {id:"f14", name:"ライブラ", date:917},
      {id:"f16", name:"ケイ", date:917},
      {id:"f17", name:"透野 澄", date:830},
      {id:"f19", name:"灯野 詩織", date:1224},
      {id:"f20", name:"珊瑚", date:705},
      {id:"f21", name:"スワ", date:909},
      {id:"f22", name:"ヒカリ", date:904},
      {id:"f23", name:"ルミ", date:907},
      {id:"f24", name:"ティ", date:1101},
      {id:"f27", name:"結衣", date:914},
      {id:"f28", name:"ヨル", date:914},
      {id:"f29", name:"メグル", date:424},
      {id:"f30", name:"メグミ", date:922},
      {id:"f31", name:"ラン", date:615},
    ],
    months: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [
      String(i + 1).padStart(2, "0"),
      { contentBaseUrl: "", officeBackground: "", officeOutfits: {},
        timePeriods: Object.fromEntries(["morning", "day", "night"].map(period => [period, { officeBackground: "", officeOutfits: {} }])) }
    ]))
  };
})();
