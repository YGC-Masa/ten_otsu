(function () {
  const rows=[['hina_tv_floor_001','緋奈がいる売り場','aa','星野 緋奈'],['hina_resignation_001','緋奈、辞めます！','aa','星野 緋奈'],['hina_autumn_001','ひだまり色の帰り道','aa','星野 緋奈'],['codex_midori_star_bakers_v3','翠「スターベイカーズの小休止」','','草壁 翠'],['codex_ai_winter_illumination_001','藍「冬灯りと芋のお湯割り」','ab','速水川 藍'],['kohaku_spring_001','また、菜の花の咲く頃に','','琥珀'],['kogane_may_bride_001','五月の花嫁は、カメラの外を見てる','','小麦沢 こがね'],['manaka_meat_sauce_001','ふたりで、ミートソース','af','大道寺 真花'],['yukino_rum_honne_001','雪乃と、ラム香る本音','','雪乃'],['misora_winter_nikuman_001','美空と冬の肉まん（仮）','ah','双沢 美空'],['hina_tasting_pasta_001','ふたりぶんの、ひとくち','aa','星野 緋奈'],['yozora_snow_rabbits_001','となりの雪うさぎ','ai','双沢 夜空'],['momo_winter_princess_guard_001','おてんば姫と冬の護衛','aj','芝桜 桃'],['ayame_sukiyaki_itsuka_001','湯気の向こうの、いつか','ak','紫藤 彩愛'],['satomi_winter_betsubara_001','里美と、冬の別腹','al','餅月 里美'],['moe_ice_flower_morning_001','氷の花が咲く朝','am','草壁 萌'],['chaco_winter_miso_ramen_001','チャコと冬の味噌ラーメン','an','チャコール'],['koharu_skate_one_hour_001','小春、１時間で滑れるようになる！','ba','天神 小春'],['mafuyu_hoshinoyu_001','雪の日、星の湯','bb','霧島 真冬'],['natsumi_right_pocket_001','右のポケット','bc','夏海']];
  // Encounter entrances are public meeting points; the story can continue indoors.
  const entrances = {
    hina_tv_floor_001: ["hidamari_store_front"],
    hina_resignation_001: ["hidamari_store_front"],
    hina_autumn_001: ["wakaba_central_park", "autumn"],
    codex_midori_star_bakers_v3: ["landmark_lm_114", "winter"],
    codex_ai_winter_illumination_001: ["landmark_lm_109", "winter"],
    kohaku_spring_001: ["hidamari_shopping_street", "spring"],
    kogane_may_bride_001: ["hiyorizaka_station_front", "spring"],
    manaka_meat_sauce_001: ["landmark_lm_095"],
    yukino_rum_honne_001: ["landmark_lm_055", "winter"],
    misora_winter_nikuman_001: ["landmark_lm_007", "winter"],
    hina_tasting_pasta_001: ["hiyorizaka_station_front"],
    yozora_snow_rabbits_001: ["sugosawa_house", "winter"],
    momo_winter_princess_guard_001: ["landmark_lm_097", "winter"],
    ayame_sukiyaki_itsuka_001: ["hidamari_store_front", "winter"],
    satomi_winter_betsubara_001: ["hidamari_shopping_street", "winter"],
    moe_ice_flower_morning_001: ["landmark_lm_091", "winter"],
    chaco_winter_miso_ramen_001: ["landmark_lm_011", "winter"],
    koharu_skate_one_hour_001: ["landmark_lm_020", "winter"],
    mafuyu_hoshinoyu_001: ["landmark_lm_045", "winter"],
    natsumi_right_pocket_001: ["landmark_lm_054", "winter"]
  };
  const short = rows.map(([id, title, character, name], i) => {
    const [placeId, season] = entrances[id];
    return { id: "shortmovie_" + id, title, type: "normal", category: "event", albumTab: "event",
      character, characters: character ? [character] : [], characterNames: [name], order: 13000 + i,
      scenario: "scenario/v039/events/shortmovie/" + id + ".json", summary: "外回り短編イベント",
      status: "QC中", encounter: { enabled: true }, placeId, season, requiresClearForAlbum: true };
  });
  const levels=[3,5,8,10,13,15,18,20,23,25,28,30,33,35,38,40,43,45,48,50,53,55,58,60,63,65,68,70,73,75,78,80,83,85,88,90,93,95,98,100];
  const files=['003_01','005_02','008_03','010_04','013_05','015_06','018_07','020_08','023_09','025_10','028_11','030_12','033_13','035_14','038_15','040_16','043_17','045_18','048_19','050_20','053_21','055_22','058_23','060_24','063_25','065_26','068_27','070_28','073_29','075_30','078_31','080_32','083_33','085_34','088_35','090_36','093_37','095_38','098_39','100_40'];
  const manaka=files.map((file,i)=>({id:'manaka_if_candidate_'+file,title:'真花IF候補 第'+(i+1)+'話（好感度Lv'+levels[i]+'）',type:'normal',category:'if',character:'af',characters:['af'],characterNames:['大道寺 真花'],order:14000+i,scenario:'scenario/v039/events/manaka_if/manaka_if_candidate_'+file+'.json',summary:i===0?'真花IF本文候補（未承認・待ち合わせCG実装済）':'真花IF本文候補（未承認・CG未制作）',status:'本文候補・未承認',cgStatus:i===0?'実装済':'未制作',encounter:false}));
  manaka.forEach((story, index) => {
    story.affectionBlock = Math.ceil(levels[index] / 10);
    story.affectionSlot = ['key1', 'key2', 'key3', 'main'][index % 4];
    story.unlock = {type: 'affection_level', character: 'af', level: levels[index]};
  });
  window.TENOTSU_STORY_INDEX=(window.TENOTSU_STORY_INDEX||[]).concat(short,manaka);
  window.TENOTSU_RECOLLECTION_STORY_INDEX=(window.TENOTSU_RECOLLECTION_STORY_INDEX||[]).concat(short);
})();
