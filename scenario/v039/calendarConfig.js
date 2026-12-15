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
    ],
    months: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [
      String(i + 1).padStart(2, "0"),
      { contentBaseUrl: "", officeBackground: "", officeOutfits: {},
        timePeriods: Object.fromEntries(["morning", "day", "night"].map(period => [period, { officeBackground: "", officeOutfits: {} }])) }
    ]))
  };
})();
