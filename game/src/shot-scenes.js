// Deterministic screenshot scenes (?shot=play|rules|end&edition=N) built strictly
// by replaying real validated word presses through the core OVERPRINT rules engine.
import { getEditionByNumber } from './puzzles.js';
import { commitWordPress, createRoundState, findBestHintMoves } from './word-mechanics.js';

const CURATED_SHOWCASE_MOVES = {
  1: ['CHOKE', 'CLOCK', 'BRICK', 'BEACH', 'LATCH'],
};

function advanceRealRound(edition, stepsToPlay) {
  let state = createRoundState(edition);
  const scripted = CURATED_SHOWCASE_MOVES[edition.id] ?? [];

  for (let step = 0; step < stepsToPlay && state.status === 'playing'; step += 1) {
    const scriptedWord = scripted[step];
    let candidate = scriptedWord;
    if (!candidate) {
      const best = findBestHintMoves(state, 1);
      if (best.length === 0) break;
      candidate = best[0].word;
    }
    const res = commitWordPress(state, [...candidate]);
    if (!res.ok) {
      const fallback = findBestHintMoves(state, 1);
      if (fallback.length === 0) break;
      const retry = commitWordPress(state, [...fallback[0].word]);
      if (!retry.ok) break;
      state = retry.state;
    } else {
      state = res.state;
    }
  }

  return state;
}

export function stageShotScene(shotName, editionNumber = 1) {
  const edition = getEditionByNumber(editionNumber);

  if (shotName === 'rules') {
    const state = advanceRealRound(edition, 1);
    return {
      state,
      draft: ['', '', '', '', ''],
      cursorIndex: 0,
      modal: 'rules',
    };
  }

  if (shotName === 'end') {
    const state = advanceRealRound(edition, 7);
    return {
      state,
      draft: [...state.currentWord],
      cursorIndex: 0,
      modal: 'summary',
    };
  }

  // 'play': mid-round after 3 real presses, with a thrilling valid 4th word drafted live on the press bed
  const state = advanceRealRound(edition, 3);
  const scriptedNext = CURATED_SHOWCASE_MOVES[edition.id]?.[3];
  let draftWord = scriptedNext;
  if (!draftWord || !commitWordPress(state, [...draftWord]).ok) {
    draftWord = findBestHintMoves(state, 1)[0]?.word ?? state.currentWord;
  }
  return {
    state,
    draft: [...draftWord],
    cursorIndex: 2,
    modal: null,
  };
}
