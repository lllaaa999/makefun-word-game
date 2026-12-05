// OVERPRINT application entry: wires game state, board rendering, overlays,
// 2-ply tactical hints, undo history, keyboard/mouse controls, Web Audio,
// local persistence, and deterministic screenshot staging.
import {
  PRESS_CONFIG,
  buildShareProofCard,
  commitWordPress,
  createRoundState,
  inspectCandidateWord,
  undoLastPress,
} from './word-mechanics.js';
import { findStrategicHints } from './hint-solver.js';
import { getEditionByNumber } from './puzzles.js';
import {
  renderFoilRack,
  renderHud,
  renderKeyboard,
  renderMoveReadout,
  renderPressBed,
  renderProofSheet,
} from './board-renderer.js';
import { renderEditionsModal, renderRulesModal, renderSummaryModal } from './overlay-views.js';
import { bindKeyboardControls } from './input-controller.js';
import { createSoundSynth } from './sound-synth.js';
import { stageShotScene } from './shot-scenes.js';

const STORAGE_KEY = 'overprint_progress_v2';

function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestScores: {}, pureEditions: [], streak: 0, bestStreak: 0 };
    const parsed = JSON.parse(raw);
    return {
      bestScores: parsed.bestScores ?? {},
      pureEditions: Array.isArray(parsed.pureEditions) ? parsed.pureEditions : [],
      streak: Number(parsed.streak) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
    };
  } catch {
    return { bestScores: {}, pureEditions: [], streak: 0, bestStreak: 0 };
  }
}

function recordRoundOutcome(progress, state) {
  const won = state.status === 'won';
  const nextStreak = won ? progress.streak + 1 : 0;
  const nextBestStreak = Math.max(progress.bestStreak, nextStreak);
  const prevScore = progress.bestScores[state.edition.id] ?? 0;
  const nextBestScores =
    won && state.score > prevScore
      ? { ...progress.bestScores, [state.edition.id]: state.score }
      : progress.bestScores;
  const nextPure =
    state.isPureProof && !progress.pureEditions.includes(state.edition.id)
      ? [...progress.pureEditions, state.edition.id]
      : progress.pureEditions;

  const next = {
    bestScores: nextBestScores,
    pureEditions: nextPure,
    streak: nextStreak,
    bestStreak: nextBestStreak,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return next;
}

function bootstrapOverprint() {
  const els = {
    editionBadge: document.getElementById('edition-badge'),
    hudPress: document.getElementById('hud-press'),
    hudPar: document.getElementById('hud-par'),
    hudGilded: document.getElementById('hud-gilded'),
    hudScore: document.getElementById('hud-score'),
    chainBadge: document.getElementById('chain-badge'),
    liveWordLabel: document.getElementById('live-word-label'),
    legalCountBadge: document.getElementById('legal-count-badge'),
    foilRack: document.getElementById('foil-rack'),
    pressSlots: document.getElementById('press-slots'),
    moveReadout: document.getElementById('move-readout'),
    keyboardCue: document.getElementById('keyboard-slot-cue'),
    pressKeyboard: document.getElementById('press-keyboard'),
    proofList: document.getElementById('proof-list'),
    modalRoot: document.getElementById('modal-root'),
    toastBar: document.getElementById('toast-bar'),
    btnStamp: document.getElementById('btn-stamp'),
    btnKeepBase: document.getElementById('btn-keep-base'),
    btnUndo: document.getElementById('btn-undo'),
    btnClear: document.getElementById('btn-clear'),
    btnHint: document.getElementById('btn-hint'),
    btnRestart: document.getElementById('btn-restart'),
    btnRules: document.getElementById('btn-rules'),
    btnEditions: document.getElementById('btn-editions'),
    btnSound: document.getElementById('btn-sound'),
    btnTheme: document.getElementById('btn-theme'),
  };

  const audio = createSoundSynth();
  const params = new URLSearchParams(window.location.search);
  const shotParam = params.get('shot');
  const requestedEdition = Number(params.get('edition') ?? '1') || 1;

  let progress = loadProgress();
  let state = createRoundState(getEditionByNumber(requestedEdition));
  let draft = ['', '', '', '', ''];
  let cursorIndex = 0;
  let activeModal = null;
  let animEffect = null;
  let toastTimer = null;
  let endlessCounter = 13;
  let hintCycleIndex = 0;
  let hintCacheKey = '';
  let cachedHints = [];

  function showToast(text) {
    els.toastBar.textContent = text;
    els.toastBar.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toastBar.hidden = true;
    }, 3000);
  }

  function closeModal() {
    activeModal = null;
    els.modalRoot.hidden = true;
    els.modalRoot.replaceChildren();
  }

  function openRules() {
    activeModal = 'rules';
    renderRulesModal(els.modalRoot, state.edition, closeModal);
  }

  function openSummary() {
    activeModal = 'summary';
    renderSummaryModal(els.modalRoot, state, progress, {
      onClose: closeModal,
      onReplay: () => startEdition(state.edition.id),
      onNextEdition: () => startEdition(state.edition.id + 1),
      onCopyShare: () => {
        const text = buildShareProofCard(state);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            () => showToast('Proof Card copied to clipboard!'),
            () => showToast('Proof Card ready in summary panel'),
          );
        } else {
          showToast('Proof Card ready in summary panel');
        }
      },
    });
  }

  function openEditions() {
    activeModal = 'editions';
    renderEditionsModal(els.modalRoot, state.edition.id, progress, {
      onClose: closeModal,
      onSelectEdition: (id) => startEdition(id),
      onEndless: () => {
        const id = endlessCounter;
        endlessCounter += 1;
        startEdition(id);
      },
    });
  }

  function renderAll() {
    const inspection = inspectCandidateWord(state, draft);
    renderHud(state, progress, els);
    renderFoilRack(state, draft, cursorIndex, typeLetter, els.foilRack);
    renderPressBed(state, draft, cursorIndex, inspection, animEffect, selectSlot, els.pressSlots);
    renderMoveReadout(inspection, state, els.moveReadout, els.btnStamp, els.btnUndo);
    renderKeyboard(state, cursorIndex, handleKeyButton, els.pressKeyboard, els.keyboardCue);
    renderProofSheet(state, inspection, els.proofList);
    animEffect = null;
  }

  function resetHintCache() {
    hintCycleIndex = 0;
    hintCacheKey = '';
    cachedHints = [];
  }

  function startEdition(editionId) {
    closeModal();
    state = createRoundState(getEditionByNumber(editionId));
    draft = ['', '', '', '', ''];
    cursorIndex = 0;
    resetHintCache();
    renderAll();
  }

  function selectSlot(index) {
    if (state.status !== 'playing') return;
    cursorIndex = Math.max(0, Math.min(PRESS_CONFIG.wordLength - 1, index));
    renderAll();
  }

  function moveCursor(delta) {
    if (state.status !== 'playing') return;
    cursorIndex = (cursorIndex + delta + PRESS_CONFIG.wordLength) % PRESS_CONFIG.wordLength;
    renderAll();
  }

  function typeLetter(letter) {
    if (state.status !== 'playing') return;
    const ch = letter.toUpperCase();
    draft[cursorIndex] = ch;
    const isFoil = state.edition.foilLetters.includes(ch);
    audio.playKeyClack(isFoil);
    if (cursorIndex < PRESS_CONFIG.wordLength - 1) {
      cursorIndex += 1;
    }
    renderAll();
  }

  function backspace() {
    if (state.status !== 'playing') return;
    audio.playBackspace();
    if (draft[cursorIndex]) {
      draft[cursorIndex] = '';
    } else if (cursorIndex > 0) {
      cursorIndex -= 1;
      draft[cursorIndex] = '';
    }
    renderAll();
  }

  function loadLiveWord() {
    if (state.status !== 'playing') return;
    draft = [...state.currentWord];
    cursorIndex = 0;
    audio.playKeyClack(false);
    renderAll();
  }

  function clearDraft() {
    if (state.status !== 'playing') return;
    draft = ['', '', '', '', ''];
    cursorIndex = 0;
    renderAll();
  }

  function undoPress() {
    if (state.status !== 'playing') return;
    const res = undoLastPress(state);
    if (!res.ok) {
      showToast('Nothing to undo on the press bed');
      return;
    }
    state = res.state;
    draft = ['', '', '', '', ''];
    cursorIndex = 0;
    resetHintCache();
    audio.playUndoTick();
    showToast(`Reverted to ${state.currentWord} (Press ${state.pressesUsed}/${PRESS_CONFIG.maxPresses})`);
    renderAll();
  }

  function applyHint() {
    if (state.status !== 'playing') return;
    const key = `${state.edition.id}|${state.pressesUsed}|${state.currentWord}|${state.slotDepths.join('')}`;
    if (hintCacheKey !== key) {
      cachedHints = findStrategicHints(state, 3);
      hintCacheKey = key;
      hintCycleIndex = 0;
      if (cachedHints.length > 0) {
        state = { ...state, hintsUsed: state.hintsUsed + 1 };
      }
    }
    if (cachedHints.length === 0) {
      showToast('No legal overprints remain for this word');
      return;
    }
    const pick = cachedHints[hintCycleIndex % cachedHints.length];
    const optNum = (hintCycleIndex % cachedHints.length) + 1;
    hintCycleIndex += 1;
    draft = [...pick.word];
    cursorIndex = PRESS_CONFIG.wordLength - 1;
    audio.playKeyClack(true);
    showToast(`Hint ${optNum}/${cachedHints.length}: ${pick.word} — ${pick.reason}`);
    renderAll();
  }

  function submitWord() {
    if (state.status !== 'playing') return;
    const result = commitWordPress(state, draft);
    if (!result.ok) {
      animEffect = 'shake';
      audio.playConflictKnock();
      renderAll();
      return;
    }
    state = result.state;
    draft = ['', '', '', '', ''];
    cursorIndex = 0;
    resetHintCache();
    animEffect = 'stamp';
    audio.playPressStamp(
      result.inspection.stamps,
      result.inspection.foilMatches.length,
      result.inspection.newlyGilded.length,
      state.chainCount,
    );
    renderAll();

    if (state.status !== 'playing') {
      progress = recordRoundOutcome(progress, state);
      if (state.status === 'won') {
        audio.playVictoryFanfare();
      }
      window.setTimeout(() => openSummary(), 320);
    }
  }

  function handleKeyButton(key) {
    if (key === 'ENTER') submitWord();
    else if (key === 'BACK') backspace();
    else typeLetter(key);
  }

  els.btnStamp.addEventListener('click', submitWord);
  els.btnKeepBase.addEventListener('click', loadLiveWord);
  els.btnUndo.addEventListener('click', undoPress);
  els.btnClear.addEventListener('click', clearDraft);
  els.btnHint.addEventListener('click', applyHint);
  els.btnRestart.addEventListener('click', () => startEdition(state.edition.id));
  els.btnRules.addEventListener('click', openRules);
  els.btnEditions.addEventListener('click', openEditions);

  els.btnSound.addEventListener('click', () => {
    const next = !audio.isEnabled();
    audio.setEnabled(next);
    els.btnSound.textContent = next ? 'Sound: On' : 'Sound: Off';
    els.btnSound.setAttribute('aria-pressed', String(next));
  });

  els.btnTheme.addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
    els.btnTheme.textContent = isDark ? 'Night' : 'Paper';
  });

  els.modalRoot.addEventListener('click', (event) => {
    if (event.target === els.modalRoot) closeModal();
  });

  bindKeyboardControls({
    isModalOpen: () => activeModal !== null,
    closeModal,
    openRules,
    clearDraft,
    loadLiveWord,
    undoPress,
    moveCursor,
    backspace,
    submitWord,
    typeLetter,
  });

  if (shotParam) {
    const staged = stageShotScene(shotParam, requestedEdition);
    state = staged.state;
    draft = staged.draft;
    cursorIndex = staged.cursorIndex;
    renderAll();
    if (staged.modal === 'rules') openRules();
    else if (staged.modal === 'summary') openSummary();
  } else {
    renderAll();
  }
}

bootstrapOverprint();
