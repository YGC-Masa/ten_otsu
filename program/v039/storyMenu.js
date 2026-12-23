/* v039_228 recollection album separate index + seasonal category fix. Member affection / intro stories live elsewhere. */
(function(){
  "use strict";
  const ns = window.TENOTSU_V039 = window.TENOTSU_V039 || {};

  // Preview stays in this tab. Never grant field encounters or write fake clears.
  const key = "tenotsu.replayAll";
  ns.replayAll = false;
  try { ns.replayAll = sessionStorage.getItem(key) === "1"; } catch (_) {}
  function toggleReplay(tab) {
    ns.replayAll = !ns.replayAll;
    try { sessionStorage.setItem(key, ns.replayAll ? "1" : "0"); } catch (_) {}
    ns.renderStoryMenu(tab);
  }

  const seasons = ["winter","winter","spring","spring","spring","summer","summer","summer","autumn","autumn","autumn","winter"];
  const labels = {winter:"冬",spring:"春",summer:"夏",autumn:"秋"};
  const ALBUM_TABS = [
    {id:"all", label:"すべて"},
    ...seasons.map((season,i)=>({id:"month"+(i+1),label:(i+1)+"月・"+labels[season]})),
    {id:"other",label:"その他"}, {id:"expression",label:"表情確認"}
  ];
  const memorialMonths = {christmas:12,year_end:12,new_year:1,valentine:2};

  function esc(value){ return String(value == null ? "" : value).replace(/[&<>"]/g, (ch) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch])); }
  function allStories(){
    const source = Array.isArray(window.TENOTSU_RECOLLECTION_STORY_INDEX) ? window.TENOTSU_RECOLLECTION_STORY_INDEX : (Array.isArray(window.TENOTSU_STORY_INDEX) ? window.TENOTSU_STORY_INDEX : []);
    return source.slice().sort((a,b)=>(a.order||0)-(b.order||0));
  }
  function storyTypeLabel(type){ return ({ normal:"通常", key:"キー", main:"メイン" })[type] || type || "story"; }
  function characterLine(story){ return (story.characterNames || story.characters || []).join(" / ") || "-"; }

  function isAffectionStory(story){
    if (!story) return false;
    const id = String(story.id || "");
    const cat = String(story.category || "");
    const type = String(story.type || "");
    const scenario = String(story.scenario || "");
    return id.includes("affection")
      || scenario.includes("affection")
      || cat === "character_key"
      || cat === "character_main"
      || type === "key"
      || type === "main"
      || !!story.affectionLabel
      || !!story.affectionBlock;
  }

  function isIntroStory(story){
    if (!story) return false;
    const id = String(story.id || "");
    const scenario = String(story.scenario || "");
    const title = String(story.title || story.rawTitle || "");
    const cat = String(story.category || "");
    return id.startsWith("intro_")
      || /(^|\/)intro_[^/]+\.json$/i.test(scenario)
      || cat === "character_intro"
      || cat === "intro"
      || title.includes("自己紹介");
  }

  function isExcludedFromRecollection(story){
    return isAffectionStory(story) || isIntroStory(story);
  }

  function matches(story,tab) {
    if (tab === "all") return true;
    if (isExpressionCheckStory(story)) return tab === "expression";
    const month = memorialMonths[story.memorial] || Number(story.month) ||
      (story.id === "shortmovie_kogane_may_bride_001" ? 5 : 0);
    if (month >= 1 && month <= 12) return tab === "month"+month;
    const raw = story.season || story.albumTab;
    const season = ({春:"spring",夏:"summer",秋:"autumn",冬:"winter",fall:"autumn"})[raw] || raw;
    if (!seasons.includes(season)) return tab === "other";
    return tab === season || (tab.startsWith("month") && seasons[Number(tab.slice(5))-1] === season);
  }

  function isExpressionCheckStory(story){
    if (!story) return false;
    const id = String(story.id || "");
    const cat = String(story.category || "");
    return cat === "test" || /expression_(?:25|legacy)_test/.test(id);
  }

  function tabLabel(tab){
    return (ALBUM_TABS.find((item) => item.id === tab) || ALBUM_TABS.find((item) => item.id === "other")).label;
  }

  ns.hideStoryMenuPanel = function hideStoryMenuPanel(){
    if (typeof ns.hideTownPanel === "function") ns.hideTownPanel();
  };

  ns.getStoriesForTab = function getStoriesForTab(tab){
    const activeTab = ALBUM_TABS.some((item) => item.id === tab) ? tab : "all";
    return allStories().filter((s) => {
      if (!ns.replayAll && s.requiresClearForAlbum && !ns.recordingAlbumActive && !ns.isStoryCleared?.(s.id)) return false;
      if (isExcludedFromRecollection(s)) return false;
      if (!ns.replayAll && !s.requiresClearForAlbum && typeof ns.canShowInRecollection === "function" && !ns.canShowInRecollection(s)) return false;
      return matches(s,activeTab);
    });
  };

  ns.renderStoryMenu = function renderStoryMenu(tab = "all"){
    const activeTab = ALBUM_TABS.some((item) => item.id === tab) ? tab : "all";
    const stories = ns.getStoriesForTab("all");
    const debugNote = ns.replayAll ? "親愛も全解放中（再生しても読了は保存されません）" : window.TENOTSU_DEBUG_ALL_STORIES ? "開発用：未読・未解放も表示中" : "読了済みのみ表示";
    const tabs = ALBUM_TABS.map((item) => `<button type="button" class="tenotsu-story-menu-tab ${item.id===activeTab?"active":""}" data-story-menu-tab="${esc(item.id)}" aria-pressed="${item.id===activeTab}">${esc(item.label)}<span aria-hidden="true">›</span></button>`).join("");
    const people = new Map();
    // Older shorts sometimes supply just a given name.
    const aliases = { "琥珀":"ae", "雪乃":"ag", "夏海":"bc", "ベータ":"beta" };
    const idsByName = new Map(Object.entries(aliases));
    allStories().forEach(story=>story.characterNames?.forEach((name,i)=>{
      if (story.characters?.[i]) idsByName.set(name, story.characters[i]);
    }));
    stories.forEach((story) => {
      const ids = Array.isArray(story.characters) ? story.characters : [];
      const names = Array.isArray(story.characterNames) ? story.characterNames : [];
      const count = Math.max(ids.length, names.length, 1);
      for (let index = 0; index < count; index++) {
        const id = ids[index] || idsByName.get(names[index]);
        const key = id ? `id:${id}` : names[index] ? `name:${names[index]}` : "unlisted";
        if (!people.has(key)) people.set(key, { key, label:names[index] || ids[index] || "人物情報なし", stories:[] });
        const person = people.get(key);
        if (!person.stories.includes(story)) person.stories.push(story);
      }
    });
    const ordered = [...people.values()].sort((a,b)=>a.key.localeCompare(b.key,"en"));
    const selected = people.get(ns.albumCharacter) || ordered[0];
    ns.albumCharacter = selected?.key;
    const characters = ordered.map(person =>
      `<button type="button" class="tenotsu-album-character ${selected === person?"active":""}" data-album-character="${esc(person.key)}" aria-pressed="${selected === person}"><span>${esc(person.label)}</span><small>${person.stories.length}作品 ›</small></button>`
    ).join("");
    const works = selected?.stories.filter(story=>matches(story,activeTab)) || [];
    const renderStoryCard = (story) => {
      const unlocked = ns.replayAll || typeof ns.isStoryUnlocked !== "function" || ns.isStoryUnlocked(story);
      const cleared = typeof ns.isStoryCleared === "function" ? ns.isStoryCleared(story.id) : false;
      const read = typeof ns.isStoryRead === "function" ? ns.isStoryRead(story.id) : false;
      const state = cleared ? "読了" : (read ? "既読" : "未読");
      const disabled = !unlocked || !story.scenario;
      const expressionMeta = activeTab === "expression"
        ? `25表情 / ${characterLine(story)}`
        : `${storyTypeLabel(story.type)} / ${story.category || "-"} / ${characterLine(story)}`;
      return `
        <button type="button" class="tenotsu-story-menu-card ${cleared?"cleared":""} ${disabled?"locked":""}" data-story-id="${esc(story.id)}" ${disabled?"disabled":""}>
          <span class="tenotsu-story-menu-card-head">
            <b>${esc(story.title)}</b>
            <i>${esc(story.version || "")}</i>
          </span>
          <span class="tenotsu-story-menu-card-meta">${esc(expressionMeta)}</span>
          <span class="tenotsu-story-menu-card-summary">${esc(story.summary || "")}</span>
          <span class="tenotsu-story-menu-card-state">${unlocked ? state : "未解放"}</span>
        </button>
      `;
    };
    const body = works.length ? works.map(renderStoryCard).join("")
      : `<div class="tenotsu-story-menu-empty">${esc(tabLabel(activeTab))}に表示できる回想ストーリーはまだありません。</div>`;

    const html = `
      <div class="tenotsu-story-menu-title">回想アルバム</div>
      <div class="tenotsu-story-menu-subtitle">読了済みの通常・季節・イベントストーリーを再生するアルバムです。親愛系はメンバー個別プロフィール、自己紹介は自己紹介メニューから確認します。</div>
      <div class="tenotsu-story-menu-debug">${esc(debugNote)}</div>
      <div class="tenotsu-album-columns" aria-label="登場人物・月と季節・作品">
        <section class="tenotsu-album-column"><h2>登場人物</h2><div class="tenotsu-album-characters tenotsu-album-column-scroll">${characters || '<div class="tenotsu-album-empty">表示できる人物はいません。</div>'}</div></section>
        <section class="tenotsu-album-column"><h2>月・季節</h2><div class="tenotsu-story-menu-tabs tenotsu-album-column-scroll" data-tenotsu-recollection-tabs="true">${tabs}</div></section>
        <section class="tenotsu-album-column"><h2>作品${selected ? ` · ${esc(selected.label)}` : ""}</h2><div class="tenotsu-story-menu-list tenotsu-album-column-scroll" data-tenotsu-recollection-list="true">${body}</div></section>
      </div>
      <div class="tenotsu-story-menu-actions" style="display:flex;gap:8px">
        <button type="button" class="tenotsu-town-back" style="flex:1;white-space:nowrap;min-height:38px;${ns.replayAll ? 'background:#ffe19d;color:#142031;' : ''}" data-replay-all aria-pressed="${ns.replayAll}">全回想 ${ns.replayAll ? 'ON' : 'OFF'}</button>
        <button type="button" class="tenotsu-town-back" style="flex:1" data-story-menu-action="office">事務所に戻る</button>
      </div>
    `;
    ns.showTownPanel(html);
    const panel = ns.layers && ns.layers.town;
    if (!panel) return;
    panel.querySelectorAll("[data-story-menu-tab]").forEach((btn)=>btn.addEventListener("click",()=>{
      const categoryScroll = panel.querySelector(".tenotsu-story-menu-tabs").scrollTop;
      const castScroll = panel.querySelector(".tenotsu-album-characters").scrollTop;
      ns.renderStoryMenu(btn.dataset.storyMenuTab || "other");
      panel.querySelector(".tenotsu-story-menu-tabs").scrollTop = categoryScroll;
      panel.querySelector(".tenotsu-album-characters").scrollTop = castScroll;
      const current = panel.querySelector('[data-story-menu-tab="' + (btn.dataset.storyMenuTab || "other") + '"]');
      if (current) current.focus({ preventScroll:true });
    }));
    panel.querySelectorAll("[data-album-character]").forEach((btn)=>btn.addEventListener("click",()=>{
      const characterScroll = panel.querySelector(".tenotsu-album-characters").scrollTop;
      const categoryScroll = panel.querySelector(".tenotsu-story-menu-tabs").scrollTop;
      ns.albumCharacter = btn.dataset.albumCharacter;
      ns.renderStoryMenu(activeTab);
      const list = panel.querySelector(".tenotsu-album-characters");
      if (list) list.scrollTop = characterScroll;
      panel.querySelector(".tenotsu-story-menu-tabs").scrollTop = categoryScroll;
      const current = [...panel.querySelectorAll("[data-album-character]")].find((node)=>node.dataset.albumCharacter === ns.albumCharacter);
      if (current) current.focus({ preventScroll:true });
    }));
    panel.querySelectorAll("[data-story-id]").forEach((btn)=>btn.addEventListener("click",()=>{
      const story = allStories().find((s)=>s.id === btn.dataset.storyId);
      if (!story || !story.scenario || (!ns.replayAll && typeof ns.isStoryUnlocked === "function" && !ns.isStoryUnlocked(story))) return;
      if (!ns.replayAll && typeof ns.markStoryRead === "function") ns.markStoryRead(story.id);
      if (typeof ns.startStory === "function") ns.startStory(story.scenario, { mode:"storyMenu", storyId:story.id, storyMenuTab:activeTab });
    }));
    panel.querySelector("[data-replay-all]")?.addEventListener("click",()=>toggleReplay(activeTab));
    const back = panel.querySelector('[data-story-menu-action="office"]');
    if (back) back.addEventListener("click",()=>{ ns.hideStoryMenuPanel(); ns.enterOffice({ speaker:"店長", message:"事務所に戻りました。" }); });
  };

  ns.enterStoryMenu = async function enterStoryMenu(options = {}){
    if (!options.noTransition && typeof ns.transitionTo === "function") return ns.transitionTo(()=>ns.enterStoryMenu(Object.assign({}, options, { noTransition:true })));
    ns.setMode("storyMenu");
    ns.ensureLayers();
    if (typeof ns.hideSettingsPanel === "function") ns.hideSettingsPanel();
    if (typeof ns.hideShopPanel === "function") ns.hideShopPanel();
    if (typeof ns.hideMembersPanel === "function") ns.hideMembersPanel();
    if (typeof ns.hideStoreStatusPanel === "function") ns.hideStoreStatusPanel();
    if (typeof ns.hideSalesPanel === "function") ns.hideSalesPanel();
    if (typeof ns.hideTuningPanel === "function") ns.hideTuningPanel();
    if (typeof ns.clearCharacters === "function") ns.clearCharacters();
    if (typeof ns.setBackgroundReady === "function") await ns.setBackgroundReady(ns.paths.officeBg); else ns.setBackground(ns.paths.officeBg);
    ns.renderOfficeMenu();
    ns.renderStoryMenu(options.storyMenuTab || options.tab || "all");
    ns.setText("回想アルバム", "回想アルバムを開きました。");
  };
})();
