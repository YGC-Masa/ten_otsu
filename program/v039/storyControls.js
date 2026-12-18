(function () {
  "use strict";
  const ns = window.TENOTSU_V039;
  const tools = () => ns.storyDebugToolsV039283;
  const hidden = () => document.body.classList.contains("tenotsu-story-ui-hidden");
  let controls, moving = false;
  function busy() {
    return !ns.story.active || ns.story.isLoadingStep || ns.story.isEnding || moving ||
      document.body.classList.contains("tenotsu-story-start-hold-black");
  }

  // Steps may inherit the previous background, event CG and cast.
  function previousFrame(steps, index) {
    const frame = { ...steps[index] };
    const previous = key => {
      for (let i = index; i >= 0; i--) if (key(steps[i])) return steps[i];
    };
    const bg = previous(s => s.bg);
    if (bg && !frame.bg) {
      for (const key of ["bg","bgFit","bgAlign","bgMode","bgPosition"]) {
        if (key in bg && !(key in frame)) frame[key] = bg[key];
      }
    }
    const cg = previous(s => s.showEventCg || s.hideEventCg);
    if (cg?.showEventCg) {
      for (const key of ["showEventCg","eventCg","cg","cgFit","cgAlign"]) if (key in cg) frame[key] = cg[key];
    } else frame.hideEventCg = true;
    const cast = previous(s => s.storySprites || s.clearStorySprites || s.hideStorySprites ||
      ["hide","clear","cg-clear"].includes(s.spriteMode));
    if (cast?.storySprites) frame.storySprites = cast.storySprites;
    else frame.clearStorySprites = true;
    return frame;
  }

  async function move(back) {
    if (busy()) return;
    if (hidden()) { tools().setStoryUiVisible(true); return; }
    tools().stopAutoplay();
    moving = true;
    try {
      if (!back) return await ns.nextStoryStep();
      const story = ns.story;
      if (story.index <= 0) return;
      const index = story.index - 1;
      await ns.applyStoryStep(previousFrame(story.data.steps, index));
      story.index = index;
      ns.updateStoryUi();
      tools().updateOverlay();
    } finally { moving = false; }
  }

  ns.syncStoryControls = function () {
    if (!controls) return;
    controls.querySelector("output").textContent = ns.storyProgressText();
    ns.layers.message.scrollTop = 0;
  };
  ns.syncAutoButton = function (on) {
    if (!controls) return;
    const button = controls.querySelector(".reader-auto");
    button.setAttribute("aria-pressed", String(on));
    button.textContent = on ? "Ⅱ 停止" : "▶ 自動再生";
  };
  ns.installStoryControls = function () {
    const {story, text} = ns.layers;
    const click = story.querySelector("[data-story-action=next]");
    click.onclick = e => move(e.detail !== 0 && e.clientX < innerWidth / 2);
    if (controls) { ns.syncAutoButton(false); return; }
    controls = document.createElement("div");
    controls.className = "reader-controls";
    controls.innerHTML = '<output></output><button class="reader-hide">◉ UI非表示</button><button class="reader-full">⛶ 全画面</button><button class="reader-auto"></button><button class="reader-end">終了</button>';
    text.insertBefore(controls, ns.layers.message);
    const hints = document.createElement("div");
    hints.className = "reader-hints";
    hints.innerHTML = "<span>←画面左タップ</span><span>横画面でお楽しみください</span><span>画面右タップ→</span>";
    text.after(hints);
    controls.querySelector(".reader-hide").onclick = () => {
      if (!busy()) tools().setStoryUiVisible(false);
    };
    controls.querySelector(".reader-auto").onclick = () => {
      if (!busy()) tools().toggleAutoplay();
    };
    controls.querySelector(".reader-end").onclick = () => {
      if (!busy()) ns.beginStoryEnd();
    };
    const full = controls.querySelector(".reader-full");
    const root = document.documentElement;
    full.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    function fullscreenChanged() {
      const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
      full.textContent = on ? "⛶ 解除" : "⛶ 全画面";
      full.setAttribute("aria-pressed", String(on));
    }
    document.addEventListener("fullscreenchange", fullscreenChanged);
    document.addEventListener("webkitfullscreenchange", fullscreenChanged);
    fullscreenChanged();
    full.onclick = async () => {
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement)
          await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      } catch { full.textContent = "全画面不可"; }
    };
    ns.syncAutoButton(false);
    text.addEventListener("click", e => {
      if (ns.story.active && !controls.contains(e.target) && !window.getSelection()?.toString())
        move(e.clientX < innerWidth / 2);
    });
    document.addEventListener("keydown", e => {
      if (!ns.story.active || e.defaultPrevented || e.repeat || e.metaKey || e.altKey || e.ctrlKey ||
          e.target.closest("input,select,textarea,[contenteditable=true]")) return;
      if (e.key === "Enter" && e.target.closest("button")) return;
      if (["Enter","ArrowLeft","ArrowRight"].includes(e.key)) {
        e.preventDefault();
        move(e.key === "ArrowLeft");
      }
    });
  };
})();

// Separate from the background transitions which reset the game fade layer.
(function () {
  const ns = window.TENOTSU_V039;
  let curtain;
  ns.removeReaderFade = () => { curtain?.remove(); curtain = null; };
  ns.holdReaderFade = () => {
    if (curtain) return;
    curtain = document.createElement("div");
    curtain.className = "reader-curtain";
    curtain.style.cssText = "position:fixed;inset:0;background:black;z-index:2147483647";
    document.body.append(curtain);
  };
  ns.readerFade = async function (out) {
    ns.holdReaderFade();
    const el = curtain;
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900;
    const animation = el.animate({opacity: out ? [0,1] : [1,0]}, {duration, easing:"ease-in-out",fill:"forwards"});
    await animation.finished.catch(() => {});
    if (!out && curtain === el) ns.removeReaderFade();
  };
})();
