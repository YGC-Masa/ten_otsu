import { ATLAS_COLS, ATLAS_ROWS, CHARACTERS, type CharacterSpec } from './characters';
import {
  evaluateRank,
  formatSeconds,
  type GameMode,
  type RoundResult,
} from './types';

export interface UICallbacks {
  onSelectSingleOpponent: (characterId: string) => void;
  onStartFive: () => void;
  onStartGauntlet3: () => void;
  onSelectCustomOpponent: (characterId: string) => void;
  onAbort: () => void;
  onRetry: () => void;
  onChangeSingleOpponent: () => void;
  onReturnTitle: () => void;
}

export type RosterPurpose = 'single' | 'custom';

const KANJI_ROUNDS = ['第一番', '第二番', '第三番', '第四番', '第五番'];

export class GameUI {
  private atlasImg: HTMLImageElement;
  private titleScreen: HTMLElement;
  private titleBestRecord: HTMLElement;
  private titleBestValue: HTMLElement;
  private matchHud: HTMLElement;
  private hudModeLabel: HTMLElement;
  private hudOpponentLabel: HTMLElement;
  private hudRoundPips: HTMLElement;
  private resultScreen: HTMLElement;
  private resultStampBadge: HTMLElement;
  private resultHeading: HTMLElement;
  private resultNewBest: HTMLElement;
  private resultMetricLabel: HTMLElement;
  private resultTimeValue: HTMLElement;
  private resultRankValue: HTMLElement;
  private resultSummaryLeft: HTMLElement;
  private resultBestRight: HTMLElement;
  private fiveRoundList: HTMLElement;
  private resultComment: HTMLElement;
  private resultActions: HTMLElement;
  private btnChangeOpponent: HTMLElement;
  private howtoModal: HTMLElement;
  private rosterModal: HTMLElement;
  private rosterTitle: HTMLElement;
  private rosterSub: HTMLElement;
  private rosterGrid: HTMLElement;
  private btnRosterClose: HTMLElement;
  private randomCard: HTMLButtonElement | null = null;

  private rosterPurpose: RosterPurpose = 'custom';
  private callbacks: UICallbacks;

  constructor(atlasImg: HTMLImageElement, callbacks: UICallbacks) {
    this.atlasImg = atlasImg;
    this.callbacks = callbacks;

    this.titleScreen = this.req('title-screen');
    this.titleBestRecord = this.req('title-best-record');
    this.titleBestValue = this.req('title-best-value');
    this.matchHud = this.req('match-hud');
    this.hudModeLabel = this.req('hud-mode-label');
    this.hudOpponentLabel = this.req('hud-opponent-label');
    this.hudRoundPips = this.req('hud-round-pips');
    this.resultScreen = this.req('result-screen');
    this.resultStampBadge = this.req('result-stamp-badge');
    this.resultHeading = this.req('result-heading');
    this.resultNewBest = this.req('result-new-best');
    this.resultMetricLabel = this.req('result-metric-label');
    this.resultTimeValue = this.req('result-time-value');
    this.resultRankValue = this.req('result-rank-value');
    this.resultSummaryLeft = this.req('result-summary-left');
    this.resultBestRight = this.req('result-best-right');
    this.fiveRoundList = this.req('five-round-list');
    this.resultComment = this.req('result-comment');
    this.resultActions = this.req('result-actions');
    this.btnChangeOpponent = this.req('btn-change-opponent');
    this.howtoModal = this.req('howto-modal');
    this.rosterModal = this.req('roster-modal');
    this.rosterTitle = this.req('roster-title');
    this.rosterSub = this.req('roster-sub');
    this.rosterGrid = this.req('roster-grid');
    this.btnRosterClose = this.req('btn-roster-close');

    this.bindButtons();
    this.buildRosterGrid();
  }

  private req(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing UI element #${id}`);
    return el;
  }

  private bindActionEl(el: HTMLElement, handler: () => void, allowScrollDrag = false): void {
    let handledPointer = false;
    let hadPointerDown = false;
    let downX = 0;
    let downY = 0;

    if (allowScrollDrag) {
      el.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.stopPropagation();
        hadPointerDown = true;
        downX = e.clientX;
        downY = e.clientY;
      });
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const dist = hadPointerDown ? Math.hypot(e.clientX - downX, e.clientY - downY) : 0;
        hadPointerDown = false;
        if (dist > 14) return;
        if (el instanceof HTMLButtonElement) {
          el.blur();
        }
        handler();
      });
      return;
    }

    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      handledPointer = true;
      handler();
      window.setTimeout(() => {
        handledPointer = false;
      }, 250);
    });

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (handledPointer) {
        handledPointer = false;
        return;
      }
      handler();
    });
  }

  private bindButtons(): void {
    this.bindActionEl(this.req('btn-single'), () => this.openRoster('single'));
    this.bindActionEl(this.req('btn-five'), () => this.callbacks.onStartFive());
    this.bindActionEl(this.req('btn-gauntlet3'), () => this.callbacks.onStartGauntlet3());
    this.bindActionEl(this.req('btn-roster'), () => this.openRoster('custom'));
    this.bindActionEl(this.btnRosterClose, () => this.closeRoster());
    this.bindActionEl(this.req('btn-howto'), () => this.openHowTo());
    this.bindActionEl(this.req('btn-howto-close'), () => this.closeHowTo());
    this.bindActionEl(this.req('btn-abort'), () => this.callbacks.onAbort());
    this.bindActionEl(this.req('btn-retry'), () => this.callbacks.onRetry());
    this.bindActionEl(this.btnChangeOpponent, () => this.callbacks.onChangeSingleOpponent());
    this.bindActionEl(this.req('btn-to-title'), () => this.callbacks.onReturnTitle());

    this.howtoModal.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === this.howtoModal) {
        this.closeHowTo();
      }
    });

    this.rosterModal.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === this.rosterModal) {
        this.closeRoster();
      }
    });
  }

  private buildRosterGrid(): void {
    this.rosterGrid.innerHTML = '';

    // Top-left "ランダム" card (shown only in 一発勝負)
    const randomBtn = document.createElement('button');
    randomBtn.type = 'button';
    randomBtn.id = 'roster-card-random';
    randomBtn.className = 'roster-card roster-card-random hidden';
    randomBtn.dataset.characterId = 'random';
    randomBtn.setAttribute('aria-label', 'ランダム（14人から抽選）');

    const randomIcon = document.createElement('div');
    randomIcon.className = 'roster-thumb roster-random-icon';
    randomIcon.setAttribute('aria-hidden', 'true');
    const qMark = document.createElement('span');
    qMark.className = 'roster-random-q';
    qMark.textContent = '？';
    randomIcon.appendChild(qMark);

    const randomName = document.createElement('div');
    randomName.className = 'roster-name';
    randomName.textContent = 'ランダム';

    const randomTag = document.createElement('div');
    randomTag.className = 'roster-tag';
    randomTag.textContent = '14人から抽選';

    randomBtn.append(randomIcon, randomName, randomTag);
    this.bindActionEl(
      randomBtn,
      () => {
        if (!this.isRosterOpen() || this.rosterPurpose !== 'single') return;
        const picked = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
        if (!picked) return;
        this.closeRoster();
        this.callbacks.onSelectSingleOpponent(picked.id);
      },
      true,
    );
    this.randomCard = randomBtn;
    this.rosterGrid.appendChild(randomBtn);

    const hasAtlas =
      this.atlasImg.complete && this.atlasImg.naturalWidth > 0 && this.atlasImg.naturalHeight > 0;
    const cellW = hasAtlas ? this.atlasImg.naturalWidth / ATLAS_COLS : 540;
    const cellH = hasAtlas ? this.atlasImg.naturalHeight / ATLAS_ROWS : 540;

    for (const ch of CHARACTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'roster-card';
      btn.dataset.characterId = ch.id;
      btn.setAttribute('aria-label', `${ch.name}（${ch.styleTag}）`);

      // Slice exact cell from dojo14-atlas.png using Canvas drawImage
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 160;
      thumbCanvas.height = 160;
      thumbCanvas.className = 'roster-thumb';
      const tctx = thumbCanvas.getContext('2d');
      if (tctx && hasAtlas) {
        tctx.imageSmoothingEnabled = true;
        tctx.imageSmoothingQuality = 'high';
        tctx.drawImage(
          this.atlasImg,
          ch.col * cellW,
          ch.row * cellH,
          cellW,
          cellH,
          0,
          0,
          thumbCanvas.width,
          thumbCanvas.height,
        );
      }

      const nameEl = document.createElement('div');
      nameEl.className = 'roster-name';
      nameEl.textContent = ch.name;

      const tagEl = document.createElement('div');
      tagEl.className = 'roster-tag';
      tagEl.textContent = ch.styleTag;

      btn.append(thumbCanvas, nameEl, tagEl);
      this.bindActionEl(
        btn,
        () => {
          if (!this.isRosterOpen()) return;
          const purpose = this.rosterPurpose;
          this.closeRoster();
          if (purpose === 'single') {
            this.callbacks.onSelectSingleOpponent(ch.id);
          } else {
            this.callbacks.onSelectCustomOpponent(ch.id);
          }
        },
        true,
      );

      this.rosterGrid.appendChild(btn);
    }
  }

  public isHowToOpen(): boolean {
    return !this.howtoModal.classList.contains('hidden');
  }

  public openHowTo(): void {
    this.closeRoster();
    this.howtoModal.classList.remove('hidden');
  }

  public closeHowTo(): void {
    this.howtoModal.classList.add('hidden');
  }

  public isRosterOpen(): boolean {
    return !this.rosterModal.classList.contains('hidden');
  }

  public openRoster(purpose: RosterPurpose = 'custom'): void {
    this.rosterPurpose = purpose;
    if (this.randomCard) {
      this.randomCard.classList.toggle('hidden', purpose !== 'single');
    }
    if (purpose === 'single') {
      this.rosterTitle.textContent = '一発勝負　相手を選択';
      this.rosterSub.textContent = 'ランダムまたは十四人から相手を選んでください';
      this.btnRosterClose.textContent = 'タイトルへ戻る';
    } else {
      this.rosterTitle.textContent = '指名稽古';
      this.rosterSub.textContent = '十四人の道場生から対戦相手を選んでください';
      this.btnRosterClose.textContent = '戻る';
    }
    this.closeHowTo();
    this.rosterGrid.scrollTop = 0;
    this.rosterModal.classList.remove('hidden');
  }

  public closeRoster(): void {
    this.rosterModal.classList.add('hidden');
  }

  public showTitle(bestTimeMs: number | null): void {
    this.closeHowTo();
    this.closeRoster();
    this.titleScreen.classList.remove('hidden');
    this.matchHud.classList.add('hidden');
    this.resultScreen.classList.add('hidden');
    this.updateTitleBest(bestTimeMs);
  }

  public updateTitleBest(bestTimeMs: number | null): void {
    if (bestTimeMs !== null && Number.isFinite(bestTimeMs) && bestTimeMs > 0) {
      const rank = evaluateRank(bestTimeMs);
      this.titleBestValue.textContent = `${formatSeconds(bestTimeMs)}（${rank}）`;
      this.titleBestRecord.classList.remove('hidden');
    } else {
      this.titleBestRecord.classList.add('hidden');
    }
  }

  public showMatchHud(
    mode: GameMode,
    roundIndex: number,
    totalRounds: number,
    opponent: CharacterSpec,
    results: RoundResult[],
  ): void {
    this.closeHowTo();
    this.closeRoster();
    this.titleScreen.classList.add('hidden');
    this.resultScreen.classList.add('hidden');
    this.matchHud.classList.remove('hidden');

    this.hudOpponentLabel.textContent = `相手：${opponent.name}（${opponent.styleTag}）`;

    if (mode === 'single') {
      this.hudModeLabel.textContent = '一発勝負';
      this.hudRoundPips.classList.add('hidden');
    } else if (mode === 'custom') {
      this.hudModeLabel.textContent = '指名稽古';
      this.hudRoundPips.classList.add('hidden');
    } else if (mode === 'gauntlet3') {
      this.hudModeLabel.textContent = `ランダム3人抜き　${roundIndex + 1}人目 / 3人`;
      this.renderRoundPips(totalRounds, roundIndex, results);
    } else {
      const label = KANJI_ROUNDS[roundIndex] ?? `第${roundIndex + 1}番`;
      this.hudModeLabel.textContent = `五番稽古　${label} / 五番`;
      this.renderRoundPips(totalRounds, roundIndex, results);
    }
  }

  private renderRoundPips(totalRounds: number, roundIndex: number, results: RoundResult[]): void {
    this.hudRoundPips.classList.remove('hidden');
    this.hudRoundPips.innerHTML = '';

    for (let i = 0; i < totalRounds; i++) {
      const pip = document.createElement('span');
      pip.className = 'round-pip';
      const r = results[i];
      if (r) {
        pip.classList.add(r.won ? 'win' : 'loss');
        pip.textContent = r.won ? '勝' : '負';
      } else if (i === roundIndex) {
        pip.classList.add('current');
        pip.textContent = String(i + 1);
      } else {
        pip.textContent = String(i + 1);
      }
      this.hudRoundPips.appendChild(pip);
    }
  }

  public showResult(
    mode: GameMode,
    lastOpponent: CharacterSpec,
    results: RoundResult[],
    bestTimeMs: number | null,
    achievedNewBest: boolean,
  ): void {
    this.closeHowTo();
    this.closeRoster();
    this.titleScreen.classList.add('hidden');
    this.matchHud.classList.add('hidden');
    this.resultScreen.classList.remove('hidden');

    if (achievedNewBest) {
      this.resultNewBest.classList.remove('hidden');
    } else {
      this.resultNewBest.classList.add('hidden');
    }

    this.resultBestRight.textContent =
      bestTimeMs !== null ? `自己最速：${formatSeconds(bestTimeMs)}` : '自己最速：未記録';

    const showChangeOpponent = mode === 'single';
    this.btnChangeOpponent.classList.toggle('hidden', !showChangeOpponent);
    this.resultActions.classList.toggle('three-actions', showChangeOpponent);

    if (mode === 'single' || mode === 'custom') {
      this.fiveRoundList.classList.add('hidden');
      const r = results[0];
      const won = r?.won ?? false;

      this.resultStampBadge.textContent = won ? '勝' : r?.outcome === 'early' ? '早' : '負';
      this.resultStampBadge.classList.toggle('loss', !won);

      const oppPrefix = `対 ${lastOpponent.name}・`;
      if (won) {
        this.resultHeading.textContent = `${oppPrefix}見切り成功`;
      } else if (r?.outcome === 'early') {
        this.resultHeading.textContent = `${oppPrefix}お手付き`;
      } else if (r?.outcome === 'timeout') {
        this.resultHeading.textContent = `${oppPrefix}時間切れ`;
      } else {
        this.resultHeading.textContent = `${oppPrefix}見切り遅れ`;
      }

      this.resultMetricLabel.textContent = '反応タイム';
      if (r && r.reactionMs !== null) {
        this.resultTimeValue.textContent = formatSeconds(r.reactionMs);
        this.resultRankValue.textContent = r.rank ?? evaluateRank(r.reactionMs);
      } else {
        this.resultTimeValue.textContent = r?.outcome === 'early' ? 'お手付き' : '時間切れ';
        this.resultRankValue.textContent = '修行あるのみ';
      }

      this.resultSummaryLeft.textContent = `相手：${lastOpponent.name}（0.300秒以内）`;
      this.resultComment.textContent = this.pickSingleComment(lastOpponent, r);
    } else if (mode === 'gauntlet3') {
      const wins = results.filter((r) => r.won).length;
      const cleared = wins >= 3;

      this.resultStampBadge.textContent = cleared ? '制' : '敗';
      this.resultStampBadge.classList.toggle('loss', !cleared);
      this.resultHeading.textContent = cleared
        ? 'ランダム3人抜き達成！'
        : `${wins}人抜き・敗退`;

      const validTimes = results
        .map((r) => r.reactionMs)
        .filter((v): v is number => v !== null && Number.isFinite(v));
      const fastestMs = validTimes.length > 0 ? Math.min(...validTimes) : null;

      this.resultMetricLabel.textContent = '最速タイム';
      if (fastestMs !== null) {
        this.resultTimeValue.textContent = formatSeconds(fastestMs);
        this.resultRankValue.textContent = evaluateRank(fastestMs);
      } else {
        this.resultTimeValue.textContent = '記録なし';
        this.resultRankValue.textContent = '修行あるのみ';
      }

      this.resultSummaryLeft.textContent = `撃破数：${wins} / 3人（3連勝で制覇）`;
      this.renderRoundBreakdown(results, true);
      this.resultComment.textContent = cleared
        ? '「三人の間合いをすべて見切りましたね！見事な三連勝です」'
        : `${lastOpponent.name}「惜しい！${lastOpponent.styleTag}の間合い、もう一度挑んでみてね」`;
    } else {
      // Five-round practice summary
      const wins = results.filter((r) => r.won).length;
      const losses = results.length - wins;
      const overallWin = wins >= 3;

      this.resultStampBadge.textContent = overallWin ? '勝' : '負';
      this.resultStampBadge.classList.toggle('loss', !overallWin);
      this.resultHeading.textContent = overallWin
        ? `${wins}勝${losses}敗・勝ち越し！`
        : `${wins}勝${losses}敗・負け越し`;

      const validTimes = results
        .map((r) => r.reactionMs)
        .filter((v): v is number => v !== null && Number.isFinite(v));
      const fastestMs = validTimes.length > 0 ? Math.min(...validTimes) : null;

      this.resultMetricLabel.textContent = '五番最速タイム';
      if (fastestMs !== null) {
        this.resultTimeValue.textContent = formatSeconds(fastestMs);
        this.resultRankValue.textContent = evaluateRank(fastestMs);
      } else {
        this.resultTimeValue.textContent = '記録なし';
        this.resultRankValue.textContent = '修行あるのみ';
      }

      this.resultSummaryLeft.textContent = `勝数：${wins}勝 / 5番（3勝で勝ち越し）`;
      this.renderRoundBreakdown(results, false);
      this.resultComment.textContent = this.pickFiveComment(wins, fastestMs);
    }
  }

  private renderRoundBreakdown(results: RoundResult[], showOpponentName: boolean): void {
    this.fiveRoundList.classList.remove('hidden');
    this.fiveRoundList.innerHTML = '';
    results.forEach((r, idx) => {
      const row = document.createElement('div');
      row.className = 'five-round-row';

      const idxSpan = document.createElement('span');
      idxSpan.className = 'r-idx';
      idxSpan.textContent = showOpponentName
        ? `${idx + 1}人目 ${r.opponentName}`
        : KANJI_ROUNDS[idx] ?? `第${idx + 1}番`;

      const timeSpan = document.createElement('span');
      timeSpan.className = 'r-time';
      if (r.reactionMs !== null) {
        timeSpan.textContent = `${formatSeconds(r.reactionMs)}（${r.rank ?? evaluateRank(r.reactionMs)}）`;
      } else if (r.outcome === 'early') {
        timeSpan.textContent = 'お手付き';
      } else {
        timeSpan.textContent = '時間切れ';
      }

      const markSpan = document.createElement('span');
      markSpan.className = `r-mark ${r.won ? 'win' : 'loss'}`;
      markSpan.textContent = r.won ? '勝ち' : '負け';

      row.append(idxSpan, timeSpan, markSpan);
      this.fiveRoundList.appendChild(row);
    });
  }

  private pickSingleComment(opponent: CharacterSpec, r: RoundResult | undefined): string {
    const name = opponent.name;
    if (!r) return `${name}${opponent.quote}`;
    if (r.outcome === 'early') {
      return `${name}「フェイントに誘われましたね。本命の踏み込み頂点の赤い『！』だけを見てください」`;
    }
    if (r.outcome === 'timeout') {
      return `${name}「合図を見逃してしまいましたね。呼吸を整えてもう一度いきましょう」`;
    }
    if (r.reactionMs !== null) {
      if (r.reactionMs <= 150) {
        return `${name}「……お見事！まさに神速の一太刀でした」`;
      }
      if (r.reactionMs <= 200) {
        return `${name}「素晴らしい見切りです。迷いのない太刀筋でしたよ」`;
      }
      if (r.reactionMs <= 250) {
        return `${name}「鋭い反応ですね。この調子でさらに研ぎ澄ませましょう」`;
      }
      if (r.reactionMs <= 300) {
        return `${name}「見事な一本です。落ち着いて合図を捉えられましたね」`;
      }
      return `${name}「合図は見えていましたよ。あと一歩、反応を研ぎ澄ませましょう」`;
    }
    return `${name}${opponent.quote}`;
  }

  private pickFiveComment(wins: number, fastestMs: number | null): string {
    if (wins === 5) {
      return fastestMs !== null && fastestMs <= 180
        ? '美空「五戦全勝……圧巻です。朝の道場に清々しい太刀筋が響きました」'
        : '美空「五戦全勝、お見事です！最後まで集中が途切れませんでしたね」';
    }
    if (wins >= 3) {
      return '美空「勝ち越しおめでとうございます。落ち着いた見切りでしたよ」';
    }
    if (wins >= 1) {
      return '美空「惜しい一番もありましたね。焦らず、合図をよく見ていきましょう」';
    }
    return '美空「今日は少し力が入っていたようです。深呼吸して、また挑んでくださいね」';
  }
}
