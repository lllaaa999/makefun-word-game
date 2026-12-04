// OVERPRINT application entry: wires game state, board rendering, overlays,
// keyboard/mouse controls, audio feedback, local persistence, and shot staging.
import {
  PRESS_CONFIG,
  buildShareProofCard,
  commitWordPress,
  createRoundState,
  findBestHintMoves,
  inspectCandidateWord,
} from './word-mechanics.js';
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

const STORAGE_KEY = 'overprint_progress_v1';

function loadBestScores() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveBestScore(bestScores, editionId, score) {
  const prev = bestScores[editionId] ?? 0;
  if (score <= prev) return bestScores;
  const next = { ...bestScores, [editionId]: score };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore private-mode storage errors
  }
  return next;
}

function bootstrapOverprint() {
  const els = {
    editionBadge: document.getElementById('edition-badge'),
    hudPress: document.getElementById('hud-press'),
    hudGilded: document.getElementById('hud-gilded'),
    hudScore: document.getElementById('hud-score'),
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

  let bestScores = loadBestScores();
  let state = createRoundState(getEditionByNumber(requestedEdition));
  let draft = ['', '', '', '', ''];
  let cursorIndex = 0;
  let activeModal = null;
  let animEffect = null;
  let toastTimer = null;
  let endlessCounter = 13;

  function showToast(text) {
    els.toastBar.textContent = text;
    els.toastBar.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toastBar.hidden = true;
    }, 2400);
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
    renderSummaryModal(els.modalRoot, state, {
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
    renderEditionsModal(els.modalRoot, state.edition.id, bestScores, {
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
    renderHud(state, els);
    renderFoilRack(state, typeLetter, els.foilRack);
    renderPressBed(state, draft, cursorIndex, inspection, animEffect, selectSlot, els.pressSlots);
    renderMoveReadout(inspection, state, els.moveReadout, els.btnStamp);
    renderKeyboard(state, cursorIndex, handleKeyButton, els.pressKeyboard, els.keyboardCue);
    renderProofSheet(state, els.proofList);
    animEffect = null;
  }

  function startEdition(editionId) {
    closeModal();
    state = createRoundState(getEditionByNumber(editionId));
    draft = ['', '', '', '', ''];
    cursorIndex = 0;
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

  function applyHint() {
    if (state.status !== 'playing') return;
    const suggestions = findBestHintMoves(state, 1);
    if (suggestions.length === 0) {
      showToast('No legal overprints remain for this word');
      return;
    }
    const top = suggestions[0];
    state = { ...state, hintsUsed: state.hintsUsed + 1 };
    draft = [...top.word];
    cursorIndex = PRESS_CONFIG.wordLength - 1;
    audio.playKeyClack(true);
    showToast(`Hint loaded: ${top.word} (+${top.inspection.breakdown.total} pts)`);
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
    animEffect = 'stamp';
    audio.playPressStamp(
      result.inspection.stamps,
      result.inspection.foilMatches.length,
      result.inspection.newlyGilded.length,
    );
    renderAll();

    if (state.status !== 'playing') {
      if (state.status === 'won') {
        bestScores = saveBestScore(bestScores, state.edition.id, state.score);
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

  // Bind UI buttons
  els.btnStamp.addEventListener('click', submitWord);
  els.btnKeepBase.addEventListener('click', loadLiveWord);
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
    moveCursor,
    backspace,
    submitWord,
    typeLetter,
  });

  // Deterministic shot mode (?shot=play|rules|end) or live player start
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
