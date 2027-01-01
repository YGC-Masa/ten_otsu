(() => {
  const index = window.TENOTSU_STORY_INDEX;
  const episodes = [
  {
    "level": 1,
    "id": "hina_hero_001",
    "title": "星の空欄",
    "steps": 25
  },
  {
    "level": 4,
    "id": "hina_hero_004",
    "title": "迷子のリモコン",
    "steps": 25
  },
  {
    "level": 7,
    "id": "hina_hero_007",
    "title": "十五秒の依頼",
    "steps": 25
  },
  {
    "level": 10,
    "id": "hina_hero_010",
    "title": "星ひとつ",
    "steps": 25
  },
  {
    "level": 11,
    "id": "hina_hero_011",
    "title": "二枚の取説",
    "steps": 25
  },
  {
    "level": 14,
    "id": "hina_hero_014",
    "title": "音のない売場",
    "steps": 25
  },
  {
    "level": 17,
    "id": "hina_hero_017",
    "title": "ロケハン日和",
    "steps": 26
  },
  {
    "level": 20,
    "id": "hina_hero_020",
    "title": "風の色",
    "steps": 25
  },
  {
    "level": 21,
    "id": "hina_hero_021",
    "title": "休憩の名人",
    "steps": 25
  },
  {
    "level": 24,
    "id": "hina_hero_024",
    "title": "声の届く距離",
    "steps": 25
  },
  {
    "level": 27,
    "id": "hina_hero_027",
    "title": "折り紙の矢印",
    "steps": 25
  },
  {
    "level": 30,
    "id": "hina_hero_030",
    "title": "回れ、目印",
    "steps": 25
  },
  {
    "level": 31,
    "id": "hina_hero_031",
    "title": "お辞儀の角度",
    "steps": 25
  },
  {
    "level": 34,
    "id": "hina_hero_034",
    "title": "写真の外",
    "steps": 25
  },
  {
    "level": 37,
    "id": "hina_hero_037",
    "title": "担当不在",
    "steps": 25
  },
  {
    "level": 40,
    "id": "hina_hero_040",
    "title": "予備の三枚",
    "steps": 25
  },
  {
    "level": 41,
    "id": "hina_hero_041",
    "title": "一人分の企画書",
    "steps": 25
  },
  {
    "level": 44,
    "id": "hina_hero_044",
    "title": "手だけの出演",
    "steps": 26
  },
  {
    "level": 47,
    "id": "hina_hero_047",
    "title": "欠けた音",
    "steps": 25
  },
  {
    "level": 50,
    "id": "hina_hero_050",
    "title": "追い越す影",
    "steps": 25
  },
  {
    "level": 51,
    "id": "hina_hero_051",
    "title": "袋の切れ目",
    "steps": 25
  },
  {
    "level": 54,
    "id": "hina_hero_054",
    "title": "誰の名前",
    "steps": 25
  },
  {
    "level": 57,
    "id": "hina_hero_057",
    "title": "白紙の裏",
    "steps": 25
  },
  {
    "level": 60,
    "id": "hina_hero_060",
    "title": "緋奈じゃだめか",
    "steps": 25
  },
  {
    "level": 61,
    "id": "hina_hero_061",
    "title": "ぬくもりの返事",
    "steps": 25
  },
  {
    "level": 64,
    "id": "hina_hero_064",
    "title": "お願いしますの練習",
    "steps": 25
  },
  {
    "level": 67,
    "id": "hina_hero_067",
    "title": "待ち合わせは休日に",
    "steps": 25
  },
  {
    "level": 70,
    "id": "hina_hero_070",
    "title": "あと五歩",
    "steps": 25
  },
  {
    "level": 71,
    "id": "hina_hero_071",
    "title": "二人の合図",
    "steps": 25
  },
  {
    "level": 74,
    "id": "hina_hero_074",
    "title": "笑わせない日",
    "steps": 25
  },
  {
    "level": 77,
    "id": "hina_hero_077",
    "title": "店長の魔王",
    "steps": 24
  },
  {
    "level": 80,
    "id": "hina_hero_080",
    "title": "お茶が冷めるまで",
    "steps": 25
  },
  {
    "level": 81,
    "id": "hina_hero_081",
    "title": "足りない一本",
    "steps": 25
  },
  {
    "level": 84,
    "id": "hina_hero_084",
    "title": "編集点",
    "steps": 25
  },
  {
    "level": 87,
    "id": "hina_hero_087",
    "title": "上映前夜",
    "steps": 25
  },
  {
    "level": 90,
    "id": "hina_hero_090",
    "title": "拍手の行方",
    "steps": 25
  },
  {
    "level": 91,
    "id": "hina_hero_091",
    "title": "二人分の帰り道",
    "steps": 26
  },
  {
    "level": 94,
    "id": "hina_hero_094",
    "title": "朝のレシート",
    "steps": 25
  },
  {
    "level": 97,
    "id": "hina_hero_097",
    "title": "あたしの得意技",
    "steps": 26
  },
  {
    "level": 100,
    "id": "hina_hero_100",
    "title": "ふつうの勇者",
    "steps": 26
  }
];
  const stories = episodes.map(({id, title, level}, i) => {
    const main = level % 10 === 0;
    return {
      id, title, rawTitle:title, character:"aa", characters:["aa"], characterNames:["星野 緋奈"],
      type:main ? "main" : "key", category:main ? "character_main_story" : "character_key",
      route:"hina", affectionBlock:Math.ceil(level/10), affectionSlot:["key1","key2","key3","main"][i%4],
      unlockLevel:level, unlock:{type:"affection_level",character:"aa",level},
      scenario:"scenario/v039/events/hina_hero/"+id+".json", status:"初稿", encounter:false
    };
  });
  if (stories.some(s => index.some(x => x.id === s.id || x.scenario === s.scenario ||
    (x.character === "aa" && x.affectionBlock === s.affectionBlock && x.affectionSlot === s.affectionSlot)))) {
    throw new Error("緋奈の親愛ストーリーに重複があります");
  }
  index.push(...stories);
})();
