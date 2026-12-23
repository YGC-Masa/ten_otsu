/* v039_110 members: profile area + independent affection story slot area */
(function(){
  "use strict";
  const ns = window.TENOTSU_V039;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  }

  function getGrowthInfo(member) {
    if (!window.TenotsuGrowth || !member) return null;
    const state = typeof window.TenotsuGrowth.getCharacterState === "function" ? window.TenotsuGrowth.getCharacterState(member.id) : null;
    const progress = typeof window.TenotsuGrowth.getLevelProgress === "function" ? window.TenotsuGrowth.getLevelProgress(member.id) : null;
    const stats = typeof window.TenotsuGrowth.getComputedStats === "function" ? window.TenotsuGrowth.getComputedStats(member.id) : null;
    const defs = typeof window.TenotsuGrowth.getStatDefs === "function" ? window.TenotsuGrowth.getStatDefs() : {};
    return { state, progress, stats, defs };
  }

  function renderStatsMini(member) {
    const info = getGrowthInfo(member);
    if (!info || !info.stats) return `<div class="tenotsu-member-stat-mini muted">Lv/ステータス準備中</div>`;
    const keys = ["proposal", "speed", "stamina", "care", "honesty", "luck"];
    const statItems = keys.map((key) => {
      const label = info.defs && info.defs[key] ? info.defs[key].label : key;
      return `<span><i>${esc(label)}</i><b>${esc(info.stats[key])}</b></span>`;
    }).join("");
    const level = info.state && info.state.level ? info.state.level : 1;
    const exp = info.progress && Number.isFinite(info.progress.required) ? `${info.progress.exp}/${info.progress.required}` : "MAX";
    return `
      <div class="tenotsu-member-stat-mini">
        <div class="tenotsu-member-level">Lv.${esc(level)} <small>EXP ${esc(exp)}</small></div>
        <div class="tenotsu-member-stat-grid">${statItems}</div>
      </div>
    `;
  }

  function renderEquipmentMini(member) {
    const info = getGrowthInfo(member);
    const item = info && info.state && info.state.equipment ? info.state.equipment.personal : null;
    const label = item && item.name ? item.name : "なし";
    return `
      <div class="tenotsu-member-equipment-mini" aria-label="持ち物">
        <span>持ち物</span>
        <b>${esc(label)}</b>
        <small>将来、接客道具や差し入れを持たせる枠です</small>
      </div>
    `;
  }

  function renderMemberDetail(detail, member) {
    if (!detail || !member) return;
    detail.innerHTML = `
      <div class="tenotsu-member-detail-head tenotsu-member-detail-head-v110">
        <img src="${esc(ns.paths.charBase + member.image)}" alt="${esc(member.name)}" class="tenotsu-member-detail-img">
        <div class="tenotsu-member-detail-info-stack">
          <div class="tenotsu-member-identity-box" aria-label="メンバー基本情報">
            <div class="tenotsu-member-detail-name">${esc(member.name)}</div>
            <div class="tenotsu-member-detail-role">${esc(member.role)}</div>
            <div class="tenotsu-member-detail-specialty">得意：${esc(member.specialty)}</div>
          </div>
          <div class="tenotsu-member-detail-comment" aria-label="メンバーコメント">
            <span class="tenotsu-member-comment-label">ひとこと</span>
            <span class="tenotsu-member-comment-text">${esc(member.comment)}</span>
            ${member.introScenario ? `<button type="button" class="tenotsu-member-intro-button" data-member-intro="${esc(member.introScenario)}">自己紹介</button>` : ""}
          </div>
        </div>
      </div>
      ${renderStatsMini(member)}
      ${renderEquipmentMini(member)}
      <div class="tenotsu-member-detail-note">項目の「親愛ストーリー」から、メイン/キーストーリーを解放・再生します。</div>
    `;
    const introBtn = detail.querySelector("[data-member-intro]");
    if (introBtn) {
      introBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const scenario = introBtn.getAttribute("data-member-intro");
        if (scenario && typeof ns.startStory === "function") {
          ns.startStory(scenario, { mode: "members", memberId: member.id });
        }
      });
    }
  }

  function renderMemberStoryArea(storyArea, member, rerenderAll) {
    if (!storyArea) return;
    if (!member) {
      storyArea.innerHTML = `<div class="tenotsu-member-story-empty">メンバーを選択すると、ここに親愛ストーリー枠が表示されます。</div>`;
      return;
    }
    storyArea.innerHTML = typeof ns.renderMemberStorySlots === "function"
      ? ns.renderMemberStorySlots(member)
      : `<div class="tenotsu-member-story-empty">親愛ストーリー機能を読み込めませんでした。</div>`;
    if (typeof ns.bindMemberStorySlots === "function") {
      ns.bindMemberStorySlots(storyArea, member, () => {
        if (typeof rerenderAll === "function") rerenderAll(member);
        else renderMemberStoryArea(storyArea, member, rerenderAll);
      });
    }
  }

  // Guest profiles are separate from the store roster used for sales and growth.
  let lastStoreId;
  let lastGuestId = "alpha";
  const canReplay = id => ns.replayAll || ns.isStoryCleared?.(id) === true;
  function alphaGroup() {
    const profile = document.createElement("section");
    profile.innerHTML = `
      <h3>アルファ</h3>
      <p>日和坂データセンター ／ ナンバーズ</p>
      <p>ナンバーズの姉妹のひとり。買い物帰りに卵を割って困っていたところを、店長に助けられる。</p>`;
    const episodes = document.createElement("section");
    const play = document.createElement("button");
    play.type = "button";
    play.textContent = "第1話　割れた卵と、はじめまして";
    play.onclick = () => {
      if (ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_eggs_001.json", {mode:"members", memberId:"alpha", storyId:"alpha_eggs_001"});
    };
    episodes.append(play);
    const second = document.createElement("button");
    second.type = "button";
    const firstCleared = canReplay("alpha_eggs_001");
    second.disabled = !firstCleared;
    second.textContent = firstCleared ? "第2話　約束の目玉焼き" : "第2話　約束の目玉焼き（第1話読了後に解放）";
    second.onclick = () => {
      if (!canReplay("alpha_eggs_001") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_cooking_002.json", {mode:"members", memberId:"alpha", storyId:"alpha_cooking_002"});
    };
    episodes.append(second);
    const third = document.createElement("button");
    third.type = "button";
    const secondCleared = canReplay("alpha_cooking_002");
    third.disabled = !secondCleared;
    third.textContent = secondCleared ? "第3話　おいしいの秘密" : "第3話　おいしいの秘密（第2話読了後に解放）";
    third.onclick = () => {
      if (!canReplay("alpha_cooking_002") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_tamagoyaki_003.json", {mode:"members", memberId:"alpha", storyId:"alpha_tamagoyaki_003"});
    };
    episodes.append(third);
    const fourth = document.createElement("button");
    fourth.type = "button";
    const thirdCleared = canReplay("alpha_tamagoyaki_003");
    fourth.disabled = !thirdCleared;
    fourth.textContent = thirdCleared ? "第4話　次に会う理由" : "第4話　次に会う理由（第3話読了後に解放）";
    fourth.onclick = () => {
      if (!canReplay("alpha_tamagoyaki_003") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_next_004.json", {mode:"members", memberId:"alpha", storyId:"alpha_next_004"});
    };
    episodes.append(fourth);
    const fifth = document.createElement("button");
    fifth.type = "button";
    const fourthCleared = canReplay("alpha_next_004");
    fifth.disabled = !fourthCleared;
    fifth.textContent = fourthCleared ? "第5話　海まで寄り道" : "第5話　海まで寄り道（第4話読了後に解放）";
    fifth.onclick = () => {
      if (!canReplay("alpha_next_004") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_seaside_005.json", {mode:"members", memberId:"alpha", storyId:"alpha_seaside_005"});
    };
    episodes.append(fifth);
    const sixth = document.createElement("button");
    sixth.type = "button";
    const fifthCleared = canReplay("alpha_seaside_005");
    sixth.disabled = !fifthCleared;
    sixth.textContent = fifthCleared ? "第6話　妹と待ち合わせ" : "第6話　妹と待ち合わせ（第5話読了後に解放）";
    sixth.onclick = () => {
      if (!canReplay("alpha_seaside_005") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_sisters_006.json", {mode:"members", memberId:"alpha", storyId:"alpha_sisters_006"});
    };
    episodes.append(sixth);
    const seventh = document.createElement("button");
    seventh.type = "button";
    const sixthCleared = canReplay("alpha_sisters_006");
    seventh.disabled = !sixthCleared;
    seventh.textContent = sixthCleared ? "第7話　雨の日の真ん中" : "第7話　雨の日の真ん中（第6話読了後に解放）";
    seventh.onclick = () => {
      if (!canReplay("alpha_sisters_006") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_rain_007.json", {mode:"members", memberId:"alpha", storyId:"alpha_rain_007"});
    };
    episodes.append(seventh);
    const eighth = document.createElement("button");
    eighth.type = "button";
    const seventhCleared = canReplay("alpha_rain_007");
    eighth.disabled = !seventhCleared;
    eighth.textContent = seventhCleared ? "第8話　思い出せないこと" : "第8話　思い出せないこと（第7話読了後に解放）";
    eighth.onclick = () => {
      if (!canReplay("alpha_rain_007") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_memory_008.json", {mode:"members", memberId:"alpha", storyId:"alpha_memory_008"});
    };
    episodes.append(eighth);
    const ninth = document.createElement("button");
    ninth.type = "button";
    const eighthCleared = canReplay("alpha_memory_008");
    ninth.disabled = !eighthCleared;
    ninth.textContent = eighthCleared ? "第9話　知りたいのに" : "第9話　知りたいのに（第8話読了後に解放）";
    ninth.onclick = () => {
      if (!canReplay("alpha_memory_008") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_questions_009.json", {mode:"members", memberId:"alpha", storyId:"alpha_questions_009"});
    };
    episodes.append(ninth);
    const tenth = document.createElement("button");
    tenth.type = "button";
    const ninthCleared = canReplay("alpha_questions_009");
    tenth.disabled = !ninthCleared;
    tenth.textContent = ninthCleared ? "第10話　海の見える階段" : "第10話　海の見える階段（第9話読了後に解放）";
    tenth.onclick = () => {
      if (!canReplay("alpha_questions_009") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_seaglass_010.json", {mode:"members", memberId:"alpha", storyId:"alpha_seaglass_010"});
    };
    episodes.append(tenth);
    const eleventh = document.createElement("button");
    eleventh.type = "button";
    const tenthCleared = canReplay("alpha_seaglass_010");
    eleventh.disabled = !tenthCleared;
    eleventh.textContent = tenthCleared ? "第11話　守りたかった人" : "第11話　守りたかった人（第10話読了後に解放）";
    eleventh.onclick = () => {
      if (!canReplay("alpha_seaglass_010") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_crossing_011.json", {mode:"members", memberId:"alpha", storyId:"alpha_crossing_011"});
    };
    episodes.append(eleventh);
    const twelfth = document.createElement("button");
    twelfth.type = "button";
    const eleventhCleared = canReplay("alpha_crossing_011");
    twelfth.disabled = !eleventhCleared;
    twelfth.textContent = eleventhCleared ? "第12話　帰る場所" : "第12話　帰る場所（第11話読了後に解放）";
    twelfth.onclick = () => {
      if (!canReplay("alpha_crossing_011") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_shrine_012.json", {mode:"members", memberId:"alpha", storyId:"alpha_shrine_012"});
    };
    episodes.append(twelfth);
    const thirteenth = document.createElement("button");
    thirteenth.type = "button";
    const twelfthCleared = canReplay("alpha_shrine_012");
    thirteenth.disabled = !twelfthCleared;
    thirteenth.textContent = twelfthCleared ? "第13話　霧の向こう" : "第13話　霧の向こう（第12話読了後に解放）";
    thirteenth.onclick = () => {
      if (!canReplay("alpha_shrine_012") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_decision_013.json", {mode:"members", memberId:"alpha", storyId:"alpha_decision_013"});
    };
    episodes.append(thirteenth);
    const fourteenth = document.createElement("button");
    fourteenth.type = "button";
    const thirteenthCleared = canReplay("alpha_decision_013");
    fourteenth.disabled = !thirteenthCleared;
    fourteenth.textContent = thirteenthCleared ? "第14話　霧の向こうの約束" : "第14話　霧の向こうの約束（第13話読了後に解放）";
    fourteenth.onclick = () => {
      if (!canReplay("alpha_decision_013") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_fog_014.json", {mode:"members", memberId:"alpha", storyId:"alpha_fog_014"});
    };
    episodes.append(fourteenth);
    const fifteenth = document.createElement("button");
    fifteenth.type = "button";
    const fourteenthCleared = canReplay("alpha_fog_014");
    fifteenth.disabled = !fourteenthCleared;
    fifteenth.textContent = fourteenthCleared ? "第15話　もう一度、あなたに" : "第15話　もう一度、あなたに（第14話読了後に解放）";
    fifteenth.onclick = () => {
      if (!canReplay("alpha_fog_014") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_reunion_015.json", {mode:"members", memberId:"alpha", storyId:"alpha_reunion_015"});
    };
    episodes.append(fifteenth);
    const sixteenth = document.createElement("button");
    sixteenth.type = "button";
    const fifteenthCleared = canReplay("alpha_reunion_015");
    sixteenth.disabled = !fifteenthCleared;
    sixteenth.textContent = fifteenthCleared ? "第16話　幸せな朝" : "第16話　幸せな朝（第15話読了後に解放）";
    sixteenth.onclick = () => {
      if (!canReplay("alpha_reunion_015") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_morning_016.json", {mode:"members", memberId:"alpha", storyId:"alpha_morning_016"});
    };
    episodes.append(sixteenth);
    const seventeenth = document.createElement("button");
    seventeenth.type = "button";
    const sixteenthCleared = canReplay("alpha_morning_016");
    seventeenth.disabled = !sixteenthCleared;
    seventeenth.textContent = sixteenthCleared ? "第17話 IF　霧が降りる前に" : "第17話 IF　霧が降りる前に（第16話読了後に解放）";
    seventeenth.onclick = () => {
      if (!canReplay("alpha_morning_016") || ns.story?.active) return;
      ns.startStory("scenario/v039/events/shortmovie/alpha_if_017.json", {mode:"members", memberId:"alpha", storyId:"alpha_if_017"});
    };
    episodes.append(seventeenth);




    return {id:"alpha", label:"アルファ", items:[
      {id:"profile", label:"プロフィール", node:profile, onSelect() {
        lastGuestId = ns.state.lastSelectedMemberId = "alpha";
        ns.setText("アルファ", "日和坂データセンター ／ ナンバーズ");
      }},
      {id:"stories", label:"親愛ストーリー", node:episodes, onSelect() {
        lastGuestId = ns.state.lastSelectedMemberId = "alpha";
        ns.setText("アルファ", "日和坂データセンター ／ ナンバーズ");
      }}
    ]};
  }

  function betaEncounterLink(container, series) {
    const story = ns.getStoryById(series.encounterId);
    const visit = document.createElement("button");
    visit.type = "button";
    visit.className = "menu-selected";
    visit.style.width = "100%";
    visit.textContent = "第1話へ｜日和坂ブックカフェ通りに移動";
    visit.onclick = async () => {
      if (visit.disabled || ns.story?.active) return;
      visit.disabled = true;
      try {
        await ns.enterTown({noTransition:true});
        await ns.moveTownPlace(story.placeId);
      } finally {
        visit.disabled = false;
      }
    };
    const note = document.createElement("p");
    note.textContent = "移動先で「またね、を二回」を最後まで読むと第2話が開きます。読了記録はブラウザごとに保存されます。";
    container.append(visit, note);
  }

  function betaChapters(series) {
    const list = document.createElement("section");
    const firstCleared = ns.isStoryCleared(series.encounterId);
    if (!firstCleared && !ns.replayAll) {
      betaEncounterLink(list, series);
    } else if (!series.continuations.length) {
      list.textContent = "第1話 読了 ／ 第2話は準備中です。";
    }
    series.continuations.forEach((chapter, i) => {
      const ready = () => ns.isStoryCleared(series.encounterId) &&
        series.continuations.slice(0, i).every(previous => ns.isStoryCleared(previous.id));
      const unlocked = () => ns.replayAll || ready() && (!chapter.requiredAffection || ns.getAffectionLevel("beta") >= chapter.requiredAffection);
      const button = document.createElement("button");
      button.type = "button";
      button.disabled = !unlocked();
      const status = button.disabled ? (ready() ? "親愛" + chapter.requiredAffection + "で解放" : firstCleared ? "前話の読了後に解放" : "第1話から順に解放") : ns.isStoryCleared(chapter.id) ? "読了" : "未読";
      const label = chapter.ifEpisode ? `IF 第${chapter.ifEpisode}話` : `第${i + 2}話`;
      button.textContent = `${label}　${chapter.title}（${status}）`;
      button.onclick = () => {
        if (!unlocked() || ns.story?.active) return;
        ns.startStory(chapter.scenario, { mode:"members", memberId:"beta", storyId:chapter.id });
      };
      list.append(button);
    });
    return list;
  }

  function betaGroup() {
    const profile = document.createElement("section");
    profile.innerHTML = `
      <h3>ベータ</h3>
      <p>日和坂データセンター ／ ナンバーズ</p>
      <p>システム担当。カフェでアイスチャイティーを飲んでいたとき、隣の席の店長と出会う。</p>
      <img style="display:block;width:100%;height:auto;border-radius:6px" src="images/assets/cg/shortmovie/beta_matane_001/cg01.webp" alt="カフェでくつろぐベータ">`;
    const episodes = document.createElement("section");
    const series = window.TENOTSU_BETA_SERIES;
    const story = window.TENOTSU_STORY_INDEX.find(s => s.id === series.encounterId);
    if (story && canReplay(story.id)) {
      const replay = document.createElement("button");
      replay.type = "button";
      replay.textContent = story.title;
      replay.onclick = () => ns.startStory(story.scenario, {mode:"members", memberId:"beta", storyId:story.id});
      episodes.append(replay);
    } else {
      betaEncounterLink(episodes, series);
    }
    const select = () => {
      lastGuestId = ns.state.lastSelectedMemberId = "beta";
      ns.setText("ベータ", "ナンバーズ ／ システム担当");
    };
    return {id:"beta", label:"ベータ", items:[
      {id:"profile", label:"プロフィール", node:profile, onSelect:select},
      {id:"events", label:"第1話（外回り）", node:episodes, onSelect:select},
      {id:"stories", label:"親愛ストーリー", node:betaChapters(series), onSelect:select}
    ]};
  }

  ns.renderMembersPanel = function renderMembersPanel(options = {}) {
    const members = ns.memberProfiles || [];
    const cards = members.map((m, index) => `
      <button type="button" class="tenotsu-member-card" data-member-index="${index}">
        <span class="tenotsu-member-color" style="background:${esc(m.color)}"></span>
        <span class="tenotsu-member-name">${esc(m.name)}</span>
        <span class="tenotsu-member-role">${esc(m.role)}</span>
      </button>
    `).join("");

    const html = `
      <div class="tenotsu-members-title">メンバー</div>
      <div class="tenotsu-members-body tenotsu-members-body-v110">
        <div class="tenotsu-members-list">${cards}</div>
        <div class="tenotsu-member-detail" data-member-detail>
          <div class="tenotsu-member-detail-empty">メンバーを選択してください。</div>
        </div>
        <div class="tenotsu-member-story-side" data-member-story-area>
          <div class="tenotsu-member-story-empty">メンバーを選択すると、ここに親愛ストーリー枠が表示されます。</div>
        </div>
      </div>
      <button type="button" class="tenotsu-members-back" data-members-action="back-office">事務所に戻る</button>
    `;

    ns.showMembersPanel(html);

    const panel = ns.layers.members;
    const detail = panel.querySelector("[data-member-detail]");
    const storyArea = panel.querySelector("[data-member-story-area]");

    panel.querySelectorAll("[data-member-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = members[Number(btn.dataset.memberIndex)];
        if (!m) return;
        ns.state.lastSelectedMemberId = m.id;
        panel.querySelectorAll(".tenotsu-member-card").forEach((card) => card.classList.remove("selected"));
        btn.classList.add("selected");
        const rerenderAll = (nextMember) => {
          renderMemberDetail(detail, nextMember);
          renderMemberStoryArea(storyArea, nextMember, rerenderAll);
        };
        rerenderAll(m);
        ns.setText(m.name, m.comment);
      });
    });

    const back = panel.querySelector('[data-members-action="back-office"]');
    if (back) {
      back.addEventListener("click", () => {
        ns.hideMembersPanel();
        ns.enterOffice({ noTransition: true, speaker: "店長", message: "事務所に戻りました。" });
      });
    }

    if (ns.mountMenuColumns) {
      const footer = document.createElement("div"); footer.className = "tenotsu-menu-footer";
      footer.append(panel.querySelector('[data-members-action="back-office"]'));
      const groups = members.map((member, index) => {
        const selectMember = () => {
          lastStoreId = member.id;
          ns.state.lastSelectedMemberId = member.id;
          const rerender = next => { renderMemberDetail(detail, next); renderMemberStoryArea(storyArea, next, rerender); };
          rerender(member); ns.setText(member.name, member.comment);
        };
        return {id:member.id, label:member.name, items:[
          {id:"profile", label:"プロフィール", node:detail, onSelect:selectMember},
          {id:"stories", label:"親愛ストーリー", node:storyArea, onSelect:selectMember}
        ]};
      });
      const selected = options.selectedMemberId || ns.state.lastSelectedMemberId;
      const guests = [alphaGroup(), betaGroup()];
      // Add the tests to their owners, including guests without a profile yet.
      for (const test of ns.memberExpressionTests()) {
        const id = test.characters?.[0];
        if (!id) continue;
        let group = groups.find(g=>g.id===id) || guests.find(g=>g.id===id);
        if (!group) {
          group = {id, label:test.characterNames?.[0] || id, items:[]};
          guests.push(group);
        }
        let item = group.items.find(i=>i.id==="expressions");
        if (!item) {
          item = {id:"expressions", label:"表情テスト", node:document.createElement("div"), onSelect(){
            ns.state.lastSelectedMemberId = id;
            if (guests.includes(group)) lastGuestId = id;
            else lastStoreId = id;
            ns.setText(group.label, "表情テストを選んで再生できます。");
          }};
          group.items.push(item);
        }
        const play = document.createElement("button");
        play.type = "button";
        play.dataset.expressionTest = test.id;
        play.textContent = test.title;
        play.onclick = () => ns.startStory(test.scenario, {mode:"members", memberId:id, storyId:test.id, expressionPreview:true});
        item.node.append(play);
      }
      const isGuest = id => guests.some(group => group.id === id);
      const other = isGuest(selected);
      ns.mountMenuColumns(panel, {
        key:"members", title:"メンバー", headings:["人物", "項目", "詳細・作品"],
        initialGroup:selected, groups:[...groups, ...guests], footer
      });
      const caption = document.createElement("select");
      caption.className = "member-category";
      caption.setAttribute("aria-label", "メンバーの分類");
      caption.add(new Option("ひだまりストア", "store"));
      caption.add(new Option("その他", "others"));
      caption.value = other ? "others" : "store";
      // Keep the native picker mounted: refocusing a replacement can reopen it on touch devices.
      const buttons = Array.from(panel.querySelectorAll("[data-menu-group]"));
      function filterMembers(showGuests) {
        buttons.forEach(button => {
          button.hidden = isGuest(button.dataset.menuGroup) !== showGuests;
        });
      }
      filterMembers(other);
      caption.onchange = () => {
        const showGuests = caption.value === "others";
        filterMembers(showGuests);
        const id = showGuests ? lastGuestId : lastStoreId || members[0]?.id;
        const target = buttons.find(button => !button.hidden && button.dataset.menuGroup === id)
          || buttons.find(button => !button.hidden);
        target?.click();
        target?.scrollIntoView({block:"nearest"});
      };
      panel.querySelector(".tenotsu-menu-column h2").replaceWith(caption);
      panel.querySelector('[data-menu-group][aria-current="true"]')?.scrollIntoView({block:"nearest"});
      return;
    }

    const selectedId = options.selectedMemberId || ns.state.lastSelectedMemberId || null;
    if (selectedId) {
      const selectedIndex = members.findIndex((m) => m && m.id === selectedId);
      const selectedBtn = selectedIndex >= 0 ? panel.querySelector(`[data-member-index="${selectedIndex}"]`) : null;
      if (selectedBtn) {
        selectedBtn.click();
      }
    }


  };

  ns.enterMembers = async function enterMembers(options = {}) {
    if (!options.noTransition && typeof ns.transitionTo === "function") {
      return ns.transitionTo(() => ns.enterMembers({ noTransition: true }));
    }
    ns.setMode("members");
    ns.ensureLayers();
    if (typeof ns.setBackgroundReady === "function") {
      await ns.setBackgroundReady(ns.paths.officeBg);
    } else {
      ns.setBackground(ns.paths.officeBg);
    }
    if (typeof ns.hideSettingsPanel === "function") ns.hideSettingsPanel();
    if (typeof ns.hideShopPanel === "function") ns.hideShopPanel();
    if (typeof ns.hideTownPanel === "function") ns.hideTownPanel();
    if (typeof ns.hideStoryMenuPanel === "function") ns.hideStoryMenuPanel();
    if (typeof ns.hideStoreStatusPanel === "function") ns.hideStoreStatusPanel();
    if (typeof ns.hideSalesPanel === "function") ns.hideSalesPanel();
    ns.renderOfficeMenu();
    ns.renderMembersPanel({ selectedMemberId: options.selectedMemberId || ns.state.lastSelectedMemberId || null });
    if (options.selectedMemberId || ns.state.lastSelectedMemberId) {
      ns.setText("店長", "メンバー確認に戻りました。");
    } else {
      ns.setText("店長", "メンバーを確認します。個別プロフィール右側の専用枠から親愛ストーリーを確認できます。");
    }
  };
})();
