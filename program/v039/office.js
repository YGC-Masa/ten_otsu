/* v039_177 office boot safe */
(function(){
  "use strict";
  const ns = window.TENOTSU_V039;

  ns.renderOfficeCharacters = function renderOfficeCharacters(options = {}) {
    const layers = ns.layers || ns.ensureLayers();
    layers.officeChars.innerHTML = "";

    const count = Math.random() < 0.55 ? 3 : 2;
    const picks = options.preserveSelection && ns.state.officeSelection && ns.state.officeSelection.length
      ? ns.state.officeSelection : ns.shuffle(ns.officeMembers).slice(0, count);
    ns.state.officeSelection = picks;
    ns.state.frontCharacter = picks[0] || null;

    picks.forEach((member, index) => {
      const img = document.createElement("img");
      img.className = "tenotsu-office-stand tenotsu-office-stand-" + index;
      img.alt = member[0];
      img.draggable = false;
      img.src = ns.calendar ? ns.calendar.officeOutfit(member) : ns.paths.charBase + member[1];
      img.onerror = () => {
        img.onerror = null;
        img.src = ns.paths.charBase + "aa_hina/standing/aa_hina_expression_03.webp";
      };
      layers.officeChars.appendChild(img);
    });

    if (picks[0]) ns.setText(picks[0][0], picks[0][2]);
  };

  let cacheReloadPending = false;
  async function clearAndRefresh(button, result) {
    if (cacheReloadPending) return;
    cacheReloadPending = true;
    if (button) button.disabled = true;
    if (result) result.textContent = "キャッシュを削除しています……";
    const lines = await ns.clearCacheAndReload();
    if (result) result.textContent = lines.join(" / ") + " / 再読み込みします";
    ns.setText("設定", "キャッシュクリアを実行しました。再読み込みします。");
    setTimeout(() => {
      const url = new URL(location.href);
      url.searchParams.set("cachebust", Date.now().toString());
      location.replace(url.toString());
    }, 900);
  }

  function bindVersionShortcut(element) {
    let previousTap = null;
    element.title = "ダブルクリック・ダブルタップでキャッシュクリアして再読み込み";
    element.ondblclick = () => {
      if (ns.state.mode === "office") clearAndRefresh();
    };
    element.onclick = event => {
      if (ns.state.mode !== "office" || event.button !== 0) return;
      const now = event.timeStamp;
      if (previousTap !== null && now - previousTap < 400) {
        previousTap = null;
        clearAndRefresh();
      } else {
        previousTap = now;
      }
    };
  }

  const games = [
      ["緋奈のまかないカレー", "hinaCurry", "hina-curry"],
      ["チャコの にゃんにゃん大襲来！", "chakoNyan", "chako-nyan"],
      ["荒野のマナカ", "manakaWest", "manaka-west"],
      ["限定チョコケーキまで、あと60秒！", "satomiCake", "satomi-cake"],
      ["キャプテン雪乃の大航海！", "yukinoVoyage", "yukino-voyage"],
      ["美空のパニックスラッシュ", "misoraPanic", "misora-panic"],
      ["美空の一刀入魂", "misoraItto", "misora-itto"],
      ["夜空のハートを穿つ流星⭐️", "yozora100m", "yozora-100m"],
      ["こがねの『スマホの電波がとどかない！』", "koganeSignal", "kogane-30-100"],
      ["琥珀の屋上パルクール！", "kohakuParkour", "kohaku-parkour"],
      ["翠の『キミに解けるかな？』 DATA RESCUE", "midoriRescue", "midori-rescue"],
      ["萌の森ガール・パンツァー！", "moePanzer", "moe-panzer"],
      ["藍の「本棚整理！」", "aiBookshelf", "ai-bookshelf"],
      ["桃の配信リアクションコーナー！", "momoReaction", "momo-reaction"],
      ["彩愛の薙刀絵巻 〜桜花疾走〜", "ayameNaginata", "ayame-naginata"]
  ];

  function openGameMenu() {
    const menu = document.createElement("dialog");
    menu.setAttribute("aria-label", "ゲーム");
    menu.style.cssText = "width:min(36rem,88vw);max-height:82dvh;overflow:auto;background:#19232e;color:white;border:1px solid #637889;border-radius:12px";
    const header = document.createElement("header");
    header.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:12px";
    const heading = document.createElement("strong");
    heading.textContent = "ゲーム";
    const back = document.createElement("button");
    back.className = "tenotsu-office-menu-button";
    back.textContent = "事務所に戻る";
    back.onclick = () => menu.close();
    header.append(heading, back);
    const list = document.createElement("div");
    list.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:8px";
    for (const [title, action, id] of games) {
      const button = document.createElement("button");
      button.className = "tenotsu-office-menu-button";
      button.dataset.action = action;
      button.textContent = title;
      button.onclick = () => openMinigame(id, title);
      list.append(button);
    }
    menu.append(header, list);
    menu.onclose = () => menu.remove();
    document.body.append(menu);
    menu.showModal();
  }

  function openMinigame(id, title) {
    if (document.querySelector("dialog[data-minigame]")) return;
    const dialog = document.createElement("dialog");
    dialog.id = id;
    dialog.dataset.minigame = id;
    dialog.setAttribute("aria-label", title);
    dialog.style.cssText = "margin:0;padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;background:#281b16;color:#fff;display:flex;flex-direction:column";
    const bar = document.createElement("div");
    bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:env(safe-area-inset-top,0px) max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left));font-size:14px";
    bar.textContent = title;
    const back = document.createElement("button");
    back.type = "button";
    back.textContent = "ゲーム一覧に戻る";
    back.style.cssText = "min-height:44px;background:#ffe5aa;color:#452914;border:none;border-radius:10px;padding:0 15px;font-weight:bold";
    if (id === "kogane-30-100" || id === "midori-rescue") back.style.whiteSpace = "nowrap";
    back.onclick = () => dialog.close();
    bar.append(back);
    const game = document.createElement("iframe");
    game.title = title;
    game.style.cssText = "flex:1;width:100%;min-height:0;border:none";
    game.src = "minigames/" + id + "/index.html";
    let observer;
    if (["yukino-voyage", "misora-panic", "misora-itto", "midori-rescue", "ai-bookshelf"].includes(id)) {
      // Keep the portrait controls within the visible area on short screens.
      const viewport = document.createElement("div");
      viewport.style.cssText = "position:relative;flex:1;min-height:0;overflow:hidden;background:#0b1830";
      game.style.cssText = "position:absolute;left:50%;top:50%;border:none";
      viewport.append(game);
      dialog.append(bar, viewport);
      observer = new ResizeObserver(([entry]) => {
        const {width, height} = entry.contentRect;
        if (!width || !height) return;
        const scale = Math.min(1, width / 390, height / (["midori-rescue", "ai-bookshelf"].includes(id) ? 800 : 700));
        game.style.width = Math.ceil(Math.min(width / scale, 440)) + "px";
        game.style.height = Math.ceil(height / scale) + "px";
        game.style.transform = "translate(-50%, -50%) scale(" + scale + ")";
      });
      observer.observe(viewport);
    } else {
      dialog.append(bar, game);
    }
    dialog.onclose = () => {
      observer?.disconnect();
      dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
  }

  ns.renderOfficeMenu = function renderOfficeMenu() {
    const layers = ns.layers || ns.ensureLayers();
    const items = [
      ["店舗", "storeStatus"],
      ["メンバー", "members"],
      ["店舗営業（バトル）", "sales"],
      ["外回り", "town"],
      ["ゲーム", "games"],
      ["回想アルバム", "storyMenu"],
      ["チューニング", "tuning"],
      ["ショップ", "shop"],
      ["設定", "settings"]
    ];

    layers.menu.innerHTML = "";

    const version = document.createElement("div");
    version.className = "tenotsu-menu-version";
    const versionMain = document.createElement("span");
    versionMain.className = "tenotsu-menu-version-main";
    versionMain.textContent = ns.VERSION || window.TENOTSU_BUILD_VERSION || "v039_177";
    const versionSub = document.createElement("span");
    versionSub.className = "tenotsu-menu-version-sub";
    versionSub.textContent = ns.BUILD_LABEL || window.TENOTSU_BUILD_LABEL || "v039_177";
    version.appendChild(versionMain);
    version.appendChild(versionSub);
    layers.menu.appendChild(version);
    bindVersionShortcut(versionMain);
    bindVersionShortcut(layers.version);
    if (ns.calendar) {
      const clock = document.createElement("div");
      clock.className = "tenotsu-calendar-status";
      clock.innerHTML = ns.calendar.statusHtml();
      layers.menu.appendChild(clock);
      ns.calendar.updateClock();
    }


    const grid = document.createElement("div");
    grid.className = "tenotsu-office-menu-grid";
    layers.menu.appendChild(grid);

    items.forEach(([label, action]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tenotsu-office-menu-button";
      btn.dataset.action = action;
      btn.textContent = label;
      btn.addEventListener("click", action === "games" ? openGameMenu : () => ns.handleOfficeMenu(action));
      grid.appendChild(btn);
    });
  };

  ns.enterOffice = async function enterOffice(options = {}) {
    if (!options.noTransition && typeof ns.transitionTo === "function" && ns.state.mode !== "boot") {
      return ns.transitionTo(() => ns.enterOffice({ ...options, noTransition: true }));
    }
    ns.setMode("office");
    ns.ensureLayers();
    if (typeof ns.setBackgroundReady === "function") {
      await ns.setBackgroundReady(ns.paths.officeBg);
    } else {
      ns.setBackground(ns.paths.officeBg);
    }
    if (typeof ns.hideSettingsPanel === "function") ns.hideSettingsPanel();
    if (typeof ns.hideShopPanel === "function") ns.hideShopPanel();
    if (typeof ns.hideMembersPanel === "function") ns.hideMembersPanel();
    if (typeof ns.hideTownPanel === "function") ns.hideTownPanel();
    if (typeof ns.hideStoryMenuPanel === "function") ns.hideStoryMenuPanel();
    if (typeof ns.hideSalesPanel === "function") ns.hideSalesPanel();
    if (typeof ns.hideStoreStatusPanel === "function") ns.hideStoreStatusPanel();
    if (typeof ns.hideTuningPanel === "function") ns.hideTuningPanel();
    ns.renderOfficeMenu();
    ns.renderOfficeCharacters();
    if (options.message) ns.setText(options.speaker || "店長", options.message);
  };

  ns.clearCacheAndReload = async function clearCacheAndReload() {
    const results = [];
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
        results.push("Service Worker解除: " + regs.length + "件");
      } else {
        results.push("Service Workerなし");
      }
    } catch (err) {
      results.push("Service Worker解除エラー: " + err.message);
    }

    try {
      if (window.caches && caches.keys) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
        results.push("Cache Storage削除: " + keys.length + "件");
      } else {
        results.push("Cache Storageなし");
      }
    } catch (err) {
      results.push("Cache Storage削除エラー: " + err.message);
    }

    try {
      localStorage.setItem("tenotsu-last-cache-clear", String(Date.now()));
      sessionStorage.setItem("tenotsu-cache-cleared-at", String(Date.now()));
    } catch (_) {}

    return results;
  };

  ns.renderSettings = function renderSettings() {
    ns.setMode("settings");
    if (typeof ns.hideMembersPanel === "function") ns.hideMembersPanel();
    if (typeof ns.hideStoreStatusPanel === "function") ns.hideStoreStatusPanel();
    if (typeof ns.hideTuningPanel === "function") ns.hideTuningPanel();
    const autoplayDelayMs = typeof ns.getStoryAutoplayDelayMs === "function" ? ns.getStoryAutoplayDelayMs() : 4000;
    const autoplayDelayOptions = [1000, 1500, 2000, 2400, 3000, 4000, 5000]
      .map((ms) => `<option value="${ms}"${ms === autoplayDelayMs ? " selected" : ""}>${ms === 4000 ? "4秒（標準）" : `${ms / 1000}秒`}</option>`)
      .join("");
    const html = `
      <div class="tenotsu-settings-title">設定</div>
      <div class="tenotsu-settings-body">
        <div>現在のバージョン: <strong>${ns.VERSION || window.TENOTSU_BUILD_VERSION || "v039_177"}</strong></div>
        <div>表示やキャッシュ、営業リソースの調整を行います。</div>
        <label class="tenotsu-settings-field">
          <span>オートプレイ間隔</span>
          <select class="tenotsu-settings-select" data-settings-autoplay-delay aria-label="オートプレイ時の台詞送り間隔">
            ${autoplayDelayOptions}
          </select>
        </label>
        <div class="tenotsu-settings-resource-note">オートプレイで次の台詞へ進むまでの秒数です。変更は自動保存されます。</div>
        <div class="tenotsu-settings-resource-note">ST/BPリセットは検証用です。スタミナとバトルPを最大値に戻します。</div>
        <div class="tenotsu-settings-resource-note">親愛テスト用：初期親愛Lvは100扱いです。必要に応じて全員Lv100化・親愛ストーリー全クリアを実行できます。</div>
      </div>
      <div class="tenotsu-settings-actions">
        <button type="button" class="tenotsu-settings-button" data-settings-action="reset-stamina-bp">ST/BPを最大値へリセット</button>
        <button type="button" class="tenotsu-settings-button" data-settings-action="reset-stamina">スタミナだけリセット</button>
        <button type="button" class="tenotsu-settings-button" data-settings-action="reset-bp">バトルPだけリセット</button>
        <button type="button" class="tenotsu-settings-button" data-settings-action="set-affection-100">親愛Lvを全員100へ</button>
        <button type="button" class="tenotsu-settings-button" data-settings-action="clear-affection-stories">親愛ストーリーを全クリア</button>
        <button type="button" class="tenotsu-settings-button danger" data-settings-action="clear-cache">キャッシュクリアして再読み込み</button>
        <button type="button" class="tenotsu-settings-button" data-settings-action="close-settings">事務所に戻る</button>
      </div>
      <div class="tenotsu-settings-result" data-settings-result></div>
    `;
    ns.showSettingsPanel(html);
    ns.setText("設定", "設定画面を開きました。");

    const panel = ns.layers.settings;
    if (ns.mountMenuColumns) {
      const body = panel.querySelector('.tenotsu-settings-body');
      const notes = body.querySelectorAll('.tenotsu-settings-resource-note');
      function item(id, label, nodes) {
        const node = document.createElement("div");
        nodes.filter(Boolean).forEach(part => node.append(part));
        return {id, label, node};
      }
      const action = id => panel.querySelector(`[data-settings-action="${id}"]`);
      const groups = [
        {id:"playback", label:"再生", items:[item("autoplay", "オートプレイ間隔", [body.querySelector('label'), notes[0]])]},
        {id:"test", label:"検証用", items:[
          item("reset-stamina-bp", "ST/BP回復", [notes[1], action("reset-stamina-bp"), action("reset-stamina"), action("reset-bp")]),
          item("affection", "親愛テスト", [notes[2], action("set-affection-100"), action("clear-affection-stories")])]},
        {id:"maintenance", label:"保守", items:[item("cache", "バージョン・キャッシュ", [body, action("clear-cache")])]}
      ];
      const footer = document.createElement("div"); footer.className = "tenotsu-menu-footer";
      footer.append(action("close-settings"), panel.querySelector('[data-settings-result]'));
      ns.mountMenuColumns(panel, {key:"settings", title:"設定", groups, footer});
    }

    const result = panel.querySelector("[data-settings-result]");
    const autoplayDelaySelect = panel.querySelector("[data-settings-autoplay-delay]");
    const clearButton = panel.querySelector('[data-settings-action="clear-cache"]');
    const resetAllButton = panel.querySelector('[data-settings-action="reset-stamina-bp"]');
    const resetStaminaButton = panel.querySelector('[data-settings-action="reset-stamina"]');
    const resetBpButton = panel.querySelector('[data-settings-action="reset-bp"]');
    const affection100Button = panel.querySelector('[data-settings-action="set-affection-100"]');
    const affectionClearButton = panel.querySelector('[data-settings-action="clear-affection-stories"]');
    const closeButton = panel.querySelector('[data-settings-action="close-settings"]');

    function updateResourceResetResult(message) {
      try { if (window.TenotsuStamina && typeof window.TenotsuStamina.renderHud === "function") window.TenotsuStamina.renderHud(); } catch (_) {}
      try { if (window.TenotsuBattlePoint && typeof window.TenotsuBattlePoint.refreshAll === "function") window.TenotsuBattlePoint.refreshAll(); } catch (_) {}
      if (result) result.textContent = message;
      ns.setText("設定", message);
    }

    if (autoplayDelaySelect) {
      autoplayDelaySelect.addEventListener("change", () => {
        const requestedMs = Number(autoplayDelaySelect.value);
        const savedMs = typeof ns.setStoryAutoplayDelayMs === "function"
          ? ns.setStoryAutoplayDelayMs(requestedMs)
          : requestedMs;
        const seconds = savedMs / 1000;
        updateResourceResetResult(`オートプレイ間隔を${seconds}秒に設定しました。`);
      });
    }

    if (resetAllButton) {
      resetAllButton.addEventListener("click", () => {
        try { if (window.TenotsuStamina && typeof window.TenotsuStamina.recoverAll === "function") window.TenotsuStamina.recoverAll(); } catch (_) {}
        try { if (window.TenotsuBattlePoint && typeof window.TenotsuBattlePoint.recoverAll === "function") window.TenotsuBattlePoint.recoverAll(); } catch (_) {}
        updateResourceResetResult("スタミナとバトルPを最大値へリセットしました。");
      });
    }

    if (resetStaminaButton) {
      resetStaminaButton.addEventListener("click", () => {
        try { if (window.TenotsuStamina && typeof window.TenotsuStamina.recoverAll === "function") window.TenotsuStamina.recoverAll(); } catch (_) {}
        updateResourceResetResult("スタミナを最大値へリセットしました。");
      });
    }

    if (resetBpButton) {
      resetBpButton.addEventListener("click", () => {
        try { if (window.TenotsuBattlePoint && typeof window.TenotsuBattlePoint.recoverAll === "function") window.TenotsuBattlePoint.recoverAll(); } catch (_) {}
        updateResourceResetResult("バトルPを最大値へリセットしました。");
      });
    }

    if (affection100Button) {
      affection100Button.addEventListener("click", () => {
        let count = 0;
        try {
          if (typeof ns.setAllAffectionLevels === "function") count = ns.setAllAffectionLevels(100);
        } catch (_) {}
        updateResourceResetResult(`親愛Lvを全員100へ設定しました。対象: ${count}人`);
      });
    }

    if (affectionClearButton) {
      affectionClearButton.addEventListener("click", () => {
        let count = 0;
        try {
          if (typeof ns.clearAllAffectionStories === "function") count = ns.clearAllAffectionStories();
        } catch (_) {}
        updateResourceResetResult(`親愛ストーリーを全クリア扱いにしました。対象: ${count}本`);
      });
    }

    if (clearButton) {
      clearButton.addEventListener("click", () => clearAndRefresh(clearButton, result));
    }

    if (closeButton) {
      closeButton.addEventListener("click", () => {
        ns.hideSettingsPanel();
        ns.enterOffice({ speaker: "店長", message: "事務所に戻りました。" });
      });
    }
  };

  ns.handleOfficeMenu = function handleOfficeMenu(action) {
    if (ns.transitionState && ns.transitionState.running) return;
    if (action !== "settings" && typeof ns.hideSettingsPanel === "function") ns.hideSettingsPanel();
    if (action !== "members" && typeof ns.hideMembersPanel === "function") ns.hideMembersPanel();
    if (action !== "sales" && typeof ns.hideSalesPanel === "function") ns.hideSalesPanel();
    if (action !== "storeStatus" && typeof ns.hideStoreStatusPanel === "function") ns.hideStoreStatusPanel();
    if (action !== "tuning" && typeof ns.hideTuningPanel === "function") ns.hideTuningPanel();
    if (action !== "storyMenu" && typeof ns.hideStoryMenuPanel === "function") ns.hideStoryMenuPanel();

    switch(action) {
      case "storeStatus":
        if (typeof ns.enterStoreStatus === "function") {
          ns.transitionTo ? ns.transitionTo(() => ns.enterStoreStatus({ noTransition: true })) : ns.enterStoreStatus();
        } else {
          ns.setText("店長", "店舗管理機能を読み込めませんでした。storeStatus.js の読み込みを確認してください。");
        }
        break;
      case "office":
        ns.enterOffice({ speaker: "店長", message: "事務所を確認します。" });
        break;
      case "members":
        if (typeof ns.enterMembers === "function") {
          ns.enterMembers({ noTransition: true });
        } else {
          ns.setText("店長", "メンバー機能を読み込めませんでした。members.js の読み込みを確認してください。");
        }
        break;
      case "sales":
        if (typeof ns.enterSales === "function") {
          ns.enterSales({ noTransition: true });
        } else {
          ns.setText("店長", "店舗営業機能を読み込めませんでした。sales.js の読み込みを確認してください。");
        }
        break;
      case "town":
        if (typeof ns.enterTown === "function") {
          ns.transitionTo ? ns.transitionTo(() => ns.enterTown({ noTransition: true })) : ns.enterTown();
        } else {
          ns.setText("店長", "外回り機能を読み込めませんでした。");
        }
        break;
      case "storyMenu":
        if (typeof ns.enterStoryMenu === "function") {
          ns.transitionTo ? ns.transitionTo(() => ns.enterStoryMenu({ noTransition: true, tab: "recollection" })) : ns.enterStoryMenu({ tab: "recollection" });
        } else {
          ns.setText("店長", "回想機能を読み込めませんでした。storyMenu.js の読み込みを確認してください。");
        }
        break;
      case "tuning":
        if (typeof ns.enterTuning === "function") {
          ns.transitionTo ? ns.transitionTo(() => ns.enterTuning({ noTransition: true })) : ns.enterTuning();
        } else {
          ns.setText("店長", "チューニング機能を読み込めませんでした。tuning.js の読み込みを確認してください。");
        }
        break;
      case "shop":
        if (typeof ns.enterShop === "function") {
          ns.transitionTo ? ns.transitionTo(() => ns.enterShop({ noTransition: true })) : ns.enterShop();
        } else {
          ns.setText("店長", "ショップ機能を読み込めませんでした。shop.js の読み込みを確認してください。");
        }
        break;
      case "settings":
        // settings is a panel overlay, not a scene; no black transition.
        ns.renderSettings();
        break;
      default:
        ns.setText("店長", "未接続のメニューです。");
    }
  };
})();
