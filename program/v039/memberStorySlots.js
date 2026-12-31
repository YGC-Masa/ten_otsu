/* v039_162 member profile story slots: affection Lv label + title split */
(function(){
  "use strict";
  const ns = window.TENOTSU_V039 = window.TENOTSU_V039 || {};

  function esc(value){ return String(value == null ? "" : value).replace(/[&<>\"]/g, (ch) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch])); }
  function allStories(){ return Array.isArray(window.TENOTSU_STORY_INDEX) ? window.TENOTSU_STORY_INDEX : []; }
  function storyById(id){ return allStories().find((s) => s && s.id === id) || null; }
  function cfgFor(characterId){ return window.TENOTSU_KEY_STORY_CONFIG && window.TENOTSU_KEY_STORY_CONFIG[characterId] ? window.TENOTSU_KEY_STORY_CONFIG[characterId] : { slotStories:{} }; }
  function plan(){ return window.TENOTSU_AFFECTION_STORY_PLAN || null; }
  function maxBlock(){ const p = plan(); return p && p.maxAffectionLevel && p.blockSize ? Math.ceil(p.maxAffectionLevel / p.blockSize) : 10; }
  function clampBlock(value){ const n = Math.floor(Number(value) || 1); return Math.max(1, Math.min(maxBlock(), n)); }
  function currentAffectionBlock(characterId){
    const affection = typeof ns.getAffectionLevel === "function" ? ns.getAffectionLevel(characterId) : 1;
    const p = plan();
    return p && p.getBlockForLevel ? p.getBlockForLevel(affection) : Math.ceil(affection / 10);
  }
  const scrollPositions = new Map();

  ns.findMemberStoryForSlot = function findMemberStoryForSlot(characterId, slot){
    const cfg = cfgFor(characterId);
    const mapped = cfg.slotStories && cfg.slotStories[slot.slotId] ? storyById(cfg.slotStories[slot.slotId]) : null;
    if (mapped) return mapped;
    return allStories().find((story) => story && story.character === characterId && story.affectionBlock === Math.ceil(slot.unlockLevel / 10) && story.affectionSlot === (slot.kind === "main" ? "main" : `key${((slot.keyIndex - 1) % 3) + 1}`)) || null;
  };

  ns.getMemberStorySlots = function getMemberStorySlots(characterId, block){
    const p = plan();
    const affection = typeof ns.getAffectionLevel === "function" ? ns.getAffectionLevel(characterId) : 1;
    const targetBlock = clampBlock(block || currentAffectionBlock(characterId));
    const slots = p && p.makeSlotsForBlock ? p.makeSlotsForBlock(targetBlock) : [];
    return slots.map((slot) => {
      const story = ns.findMemberStoryForSlot(characterId, slot);
      const unlockLevel = story?.memberUnlockLevel ?? story?.unlockLevel ?? slot.unlockLevel;
      const unlocked = ns.replayAll || affection >= unlockLevel && (!story || typeof ns.isStoryUnlocked !== "function" || ns.isStoryUnlocked(story));
      const cleared = story && typeof ns.isStoryCleared === "function" ? ns.isStoryCleared(story.id) : false;
      return Object.assign({}, slot, { story, unlockLevel, unlocked, cleared, affectionLevel: affection, block: targetBlock });
    });
  };

  ns.renderMemberStorySlots = function renderMemberStorySlots(member){
    if (!member || !member.id) return "";
    const affection = typeof ns.getAffectionLevel === "function" ? ns.getAffectionLevel(member.id) : 1;
    const slots = Array.from({length:maxBlock()}, (_, i) => ns.getMemberStorySlots(member.id, i + 1))
      .flat().filter(slot => slot.story?.scenario)
      .sort((a,b) => a.unlockLevel - b.unlockLevel);
    const cards = slots.map((slot) => {
      const story = slot.story;
      const disabled = !slot.unlocked;
      const state = disabled ? (affection < slot.unlockLevel ? "親愛不足" : "条件未達") : slot.cleared ? "読了" : "再生可";
      const lvLabel = story && story.affectionLabel ? story.affectionLabel : `親愛Lv.${slot.unlockLevel}`;
      const titleLabel = story ? (story.rawTitle || story.title || "シナリオ未登録") : "シナリオ未登録";
      return `
        <button type="button" class="tenotsu-member-story-slot ${slot.kind} ${slot.cleared ? "cleared" : ""} ${disabled ? "locked" : ""}" data-member-story-id="${story ? esc(story.id) : ""}" ${disabled ? "disabled" : ""}>
          <span class="slot-label">${esc(lvLabel)}</span>
          <b>${esc(titleLabel)}</b>
          <small>${esc(state)}</small>
        </button>
      `;
    }).join("");

    return `
      <div class="tenotsu-member-story-box" data-member-story-box="${esc(member.id)}">
        <div class="tenotsu-member-story-head">
          <div>
            <span class="tenotsu-member-story-label">親愛ストーリー</span>
            <b>親愛Lv.${esc(affection)}</b>
            <small>全${slots.length}話</small>
          </div>
          <div class="tenotsu-member-story-debug">
            <div role="group" aria-label="親愛レベルを増減">
              ${[-10,-1,1,10].map(delta => `<button type="button" data-affection-delta="${delta}">${delta > 0 ? "+" : ""}${delta}</button>`).join("")}
            </div>
            <div role="group" aria-label="親愛レベルを指定">
              ${[1,50,100].map(level => `<button type="button" data-affection-level="${level}" aria-pressed="${affection === level}">${level === 100 ? "MAX" : level}</button>`).join("")}
            </div>
          </div>
        </div>
        <div class="tenotsu-member-story-slot-grid">${cards || '<p>親愛ストーリーは準備中です。</p>'}</div>
      </div>
    `;
  };

  ns.bindMemberStorySlots = function bindMemberStorySlots(detail, member, rerender){
    if (!detail || !member) return;
    const pane = detail.closest(".tenotsu-menu-column-scroll") || detail;
    // The menu resets its detail column after selection. Restore only this member's position.
    const box = detail.querySelector("[data-member-story-box]");
    if (box && !detail.hidden) {
      pane.onscroll = () => {
        if (box.isConnected && detail.offsetHeight) scrollPositions.set(member.id, pane.scrollTop);
      };
      const top = scrollPositions.get(member.id) || 0;
      requestAnimationFrame(() => {
        if (box.isConnected && !detail.hidden) pane.scrollTop = top;
      });
    }
    detail.querySelectorAll("[data-member-story-id]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        const story = storyById(btn.dataset.memberStoryId);
        if (!story || !story.scenario || (!ns.replayAll && typeof ns.isStoryUnlocked === "function" && !ns.isStoryUnlocked(story))) return;
        if (!ns.replayAll && typeof ns.markStoryRead === "function") ns.markStoryRead(story.id);
        if (typeof ns.startStory === "function") ns.startStory(story.scenario, { mode: "members", memberId: member.id, storyId: story.id });
      });
    });
    detail.querySelectorAll("[data-affection-delta], [data-affection-level]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        if (btn.hasAttribute("data-affection-delta")) {
          ns.addAffectionLevel(member.id, Number(btn.dataset.affectionDelta));
        } else {
          ns.setAffectionLevel(member.id, Number(btn.dataset.affectionLevel));
        }
        if (typeof rerender === "function") rerender(member);
      });
    });
  };
})();
