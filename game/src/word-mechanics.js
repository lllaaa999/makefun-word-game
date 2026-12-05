// Core rules engine for OVERPRINT: overprint validation, Fresh Ink constraints,
// Foil Letter depth surges, Press Chain momentum, Burnish scoring, Undo snapshots,
// and round resolution.
import { WORD_LIST, isValidWord } from './dictionary.js';

export const PRESS_CONFIG = {
  wordLength: 5,
  maxPresses: 7,
  minStamps: 1,
  maxStamps: 3,
  targetDepth: 3,
  foilDepthBoost: 2,
  foilBonusPoints: 60,
  doubleFoilBonus: 50,
  gildBonusPoints: 75,
  chainStepBonus: 25,
  maxChainBonus: 100,
  burnishBonusPoints: 20,
  crispWordBonus: 25,
  unusedPressBonus: 120,
};

const MOVE_TIERS = {
  1: { id: 'hairline', label: 'HAIRLINE', basePoints: 30 },
  2: { id: 'double', label: 'DOUBLE-STRIKE', basePoints: 70 },
  3: { id: 'heavy', label: 'HEAVY PRESS', basePoints: 130 },
};

export function createRoundState(edition) {
  const seed = edition.seed.toUpperCase();
  const foilLetters = [...new Set(edition.foilLetters.map((c) => c.toUpperCase()))];
  const foilHits = Object.fromEntries(foilLetters.map((ch) => [ch, 0]));

  return {
    edition: {
      ...edition,
      seed,
      foilLetters,
      parPresses: edition.parPresses ?? 5,
      targetScore: edition.targetScore ?? 1350,
    },
    currentWord: seed,
    slotDepths: [0, 0, 0, 0, 0],
    slotHistory: [...seed].map((ch) => [ch]),
    usedWords: [seed],
    foilHits,
    history: [
      {
        pressIndex: 0,
        word: seed,
        slots: [...seed].map((ch, index) => ({
          index,
          letter: ch,
          kind: 'seed',
          depthAfter: 0,
          willGild: false,
        })),
        tier: { id: 'seed', label: 'SEED PLATE', basePoints: 0 },
        points: 0,
        foilCount: 0,
        chainAfter: 0,
        newlyGilded: [],
      },
    ],
    undoStack: [],
    pressesUsed: 0,
    score: 0,
    chainCount: 0,
    bestChain: 0,
    hintsUsed: 0,
    undosUsed: 0,
    efficiencyBonus: 0,
    ledger: {
      basePress: 0,
      foilAndChain: 0,
      gilding: 0,
      burnishAndCrisp: 0,
      efficiency: 0,
    },
    status: 'playing',
    outcome: null,
    rankTitle: null,
    grade: null,
    isPureProof: false,
  };
}

export function isSlotGilded(depth) {
  return depth >= PRESS_CONFIG.targetDepth;
}

export function countGildedSlots(slotDepths) {
  return slotDepths.reduce((sum, d) => sum + (d >= PRESS_CONFIG.targetDepth ? 1 : 0), 0);
}

export function inspectCandidateWord(state, rawDraft) {
  const draft = rawDraft.map((ch) => (ch ? ch.toUpperCase() : ''));
  const base = state.currentWord;
  const foilSet = new Set(state.edition.foilLetters);
  const slots = [];
  let filled = 0;
  let stamps = 0;
  let anchors = 0;
  const conflicts = [];
  const foilMatches = [];
  const newlyGilded = [];
  let burnishCount = 0;

  for (let i = 0; i < PRESS_CONFIG.wordLength; i += 1) {
    const ch = draft[i] ?? '';
    const baseCh = base[i];
    const depthBefore = state.slotDepths[i];
    if (!ch) {
      slots.push({
        index: i,
        letter: '',
        baseLetter: baseCh,
        kind: 'empty',
        depthBefore,
        depthAfter: depthBefore,
        willGild: false,
        isBurnish: false,
      });
      continue;
    }

    filled += 1;
    if (ch === baseCh) {
      anchors += 1;
      slots.push({
        index: i,
        letter: ch,
        baseLetter: baseCh,
        kind: 'anchor',
        depthBefore,
        depthAfter: depthBefore,
        willGild: false,
        isBurnish: false,
      });
    } else if (state.slotHistory[i].includes(ch)) {
      stamps += 1;
      conflicts.push({ index: i, letter: ch });
      slots.push({
        index: i,
        letter: ch,
        baseLetter: baseCh,
        kind: 'conflict',
        depthBefore,
        depthAfter: depthBefore,
        willGild: false,
        isBurnish: false,
      });
    } else {
      stamps += 1;
      const isFoil = foilSet.has(ch);
      const alreadyGilded = depthBefore >= PRESS_CONFIG.targetDepth;
      const gain = isFoil ? PRESS_CONFIG.foilDepthBoost : 1;
      const depthAfter = Math.min(PRESS_CONFIG.targetDepth, depthBefore + gain);
      const willGild = !alreadyGilded && depthAfter >= PRESS_CONFIG.targetDepth;
      if (isFoil) foilMatches.push({ index: i, letter: ch });
      if (willGild) newlyGilded.push(i);
      if (alreadyGilded) burnishCount += 1;
      const kind = isFoil ? 'foil' : alreadyGilded ? 'burnish' : 'stamp';
      slots.push({
        index: i,
        letter: ch,
        baseLetter: baseCh,
        kind,
        depthBefore,
        depthAfter,
        willGild,
        isBurnish: alreadyGilded,
      });
    }
  }

  const word = draft.join('');
  const tier = MOVE_TIERS[stamps] ?? null;

  if (filled < PRESS_CONFIG.wordLength) {
    const conflictNote =
      conflicts.length > 0
        ? `Fresh Ink block: "${conflicts[0].letter}" already etched in Slot ${conflicts[0].index + 1}`
        : `Type ${PRESS_CONFIG.wordLength - filled} more letter${PRESS_CONFIG.wordLength - filled === 1 ? '' : 's'} — or press Tab to load ${base}`;
    return {
      valid: false,
      reasonCode: conflicts.length > 0 ? 'fresh_ink_conflict' : 'incomplete',
      message: conflictNote,
      badges: [],
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      burnishCount,
      tier,
      breakdown: null,
    };
  }

  if (stamps === 0) {
    return {
      valid: false,
      reasonCode: 'same_word',
      message: `Change 1–3 letters to overprint ${base}`,
      badges: [],
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      burnishCount,
      tier: null,
      breakdown: null,
    };
  }

  if (stamps > PRESS_CONFIG.maxStamps) {
    return {
      valid: false,
      reasonCode: 'too_many_stamps',
      message: `Anchor at least 2 letters from ${base} (currently ${anchors} anchored)`,
      badges: [],
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      burnishCount,
      tier: null,
      breakdown: null,
    };
  }

  if (conflicts.length > 0) {
    const first = conflicts[0];
    return {
      valid: false,
      reasonCode: 'fresh_ink_conflict',
      message: `Fresh Ink rule: "${first.letter}" was already stamped in Slot ${first.index + 1}`,
      badges: [],
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      burnishCount,
      tier,
      breakdown: null,
    };
  }

  if (state.usedWords.includes(word)) {
    return {
      valid: false,
      reasonCode: 'repeated_word',
      message: `"${word}" was already proofed in this round`,
      badges: [],
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      burnishCount,
      tier,
      breakdown: null,
    };
  }

  if (!isValidWord(word)) {
    return {
      valid: false,
      reasonCode: 'not_word',
      message: `"${word}" is not in the Press Lexicon`,
      badges: [],
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      burnishCount,
      tier,
      breakdown: null,
    };
  }

  const extendsChain = stamps >= 2 || foilMatches.length > 0;
  const nextChain = extendsChain ? state.chainCount + 1 : 0;
  const stampPoints = tier.basePoints;
  const foilBonus =
    foilMatches.length * PRESS_CONFIG.foilBonusPoints +
    (foilMatches.length >= 2 ? PRESS_CONFIG.doubleFoilBonus : 0);
  const chainBonus =
    nextChain >= 2
      ? Math.min(PRESS_CONFIG.maxChainBonus, (nextChain - 1) * PRESS_CONFIG.chainStepBonus)
      : 0;
  const gildBonus = newlyGilded.length * PRESS_CONFIG.gildBonusPoints;
  const crispBonus = new Set(word).size === PRESS_CONFIG.wordLength ? PRESS_CONFIG.crispWordBonus : 0;
  const burnishBonus = burnishCount * PRESS_CONFIG.burnishBonusPoints;
  const total = stampPoints + foilBonus + chainBonus + gildBonus + crispBonus + burnishBonus;

  const badges = [{ kind: 'tier', text: `${tier.label} (${stamps})` }];
  if (foilMatches.length >= 2) {
    badges.push({ kind: 'foil', text: `★ ${foilMatches.length}× FOIL +${foilBonus}` });
  } else if (foilMatches.length === 1) {
    badges.push({ kind: 'foil', text: '★ FOIL +2 DEPTH' });
  }
  if (chainBonus > 0) {
    badges.push({ kind: 'chain', text: `CHAIN ×${nextChain} +${chainBonus}` });
  }
  if (newlyGilded.length > 0) {
    badges.push({ kind: 'gild', text: `★ GILDS #${newlyGilded.map((n) => n + 1).join('&')}` });
  }
  if (burnishCount > 0) {
    badges.push({ kind: 'burnish', text: `BURNISH +${burnishBonus}` });
  }
  badges.push({ kind: 'total', text: `+${total} PTS · ENTER ↵` });

  const message = badges.map((b) => b.text).join(' · ');

  return {
    valid: true,
    reasonCode: 'ok',
    message,
    badges,
    word,
    slots,
    stamps,
    anchors,
    conflicts,
    foilMatches,
    newlyGilded,
    burnishCount,
    nextChain,
    tier,
    breakdown: {
      stampPoints,
      foilBonus,
      chainBonus,
      gildBonus,
      crispBonus,
      burnishBonus,
      total,
    },
  };
}

export function findLegalMoves(state) {
  const base = state.currentWord;
  const moves = [];
  for (let w = 0; w < WORD_LIST.length; w += 1) {
    const word = WORD_LIST[w];
    if (word === base || state.usedWords.includes(word)) continue;
    let diff = 0;
    let blocked = false;
    for (let i = 0; i < PRESS_CONFIG.wordLength; i += 1) {
      if (word[i] !== base[i]) {
        diff += 1;
        if (diff > PRESS_CONFIG.maxStamps || state.slotHistory[i].includes(word[i])) {
          blocked = true;
          break;
        }
      }
    }
    if (!blocked && diff >= PRESS_CONFIG.minStamps) {
      moves.push(word);
    }
  }
  return moves;
}

function computeRank(won, pressesUsed, parPresses, hintsUsed, undosUsed) {
  if (!won) {
    return { grade: 'C', rankTitle: 'PARTIAL PROOF', isPureProof: false };
  }
  const isPureProof = pressesUsed <= parPresses && hintsUsed === 0 && undosUsed === 0;
  if (isPureProof) {
    return { grade: 'S+', rankTitle: 'MASTER PROOF', isPureProof: true };
  }
  if (pressesUsed <= parPresses) {
    return { grade: 'S', rankTitle: 'MASTER PROOF', isPureProof: false };
  }
  if (pressesUsed === parPresses + 1) {
    return { grade: 'A', rankTitle: 'GOLD PROOF', isPureProof: false };
  }
  return { grade: 'B', rankTitle: 'CLEAN PROOF', isPureProof: false };
}

function snapshotForUndo(state) {
  return {
    currentWord: state.currentWord,
    slotDepths: [...state.slotDepths],
    slotHistory: state.slotHistory.map((list) => [...list]),
    usedWords: [...state.usedWords],
    foilHits: { ...state.foilHits },
    history: [...state.history],
    pressesUsed: state.pressesUsed,
    score: state.score,
    chainCount: state.chainCount,
    bestChain: state.bestChain,
    ledger: { ...state.ledger },
  };
}

export function undoLastPress(state) {
  if (state.undoStack.length === 0) {
    return { ok: false, state };
  }
  const previous = state.undoStack[state.undoStack.length - 1];
  const nextUndoStack = state.undoStack.slice(0, -1);
  return {
    ok: true,
    state: {
      ...state,
      ...previous,
      undoStack: nextUndoStack,
      undosUsed: state.undosUsed + 1,
      efficiencyBonus: 0,
      status: 'playing',
      outcome: null,
      rankTitle: null,
      grade: null,
      isPureProof: false,
    },
  };
}

export function commitWordPress(state, rawDraft) {
  if (state.status !== 'playing') {
    return { ok: false, state, inspection: inspectCandidateWord(state, rawDraft) };
  }
  const inspection = inspectCandidateWord(state, rawDraft);
  if (!inspection.valid) {
    return { ok: false, state, inspection };
  }

  const nextDepths = inspection.slots.map((s) => s.depthAfter);
  const nextSlotHistory = state.slotHistory.map((list, idx) => {
    const slot = inspection.slots[idx];
    const stamped = slot.kind === 'stamp' || slot.kind === 'foil' || slot.kind === 'burnish';
    return stamped ? [...list, slot.letter] : [...list];
  });
  const nextFoilHits = { ...state.foilHits };
  for (const m of inspection.foilMatches) {
    nextFoilHits[m.letter] = (nextFoilHits[m.letter] ?? 0) + 1;
  }

  const pressesUsed = state.pressesUsed + 1;
  const bd = inspection.breakdown;
  const nextChain = inspection.nextChain;
  const nextLedger = {
    basePress: state.ledger.basePress + bd.stampPoints,
    foilAndChain: state.ledger.foilAndChain + bd.foilBonus + bd.chainBonus,
    gilding: state.ledger.gilding + bd.gildBonus,
    burnishAndCrisp: state.ledger.burnishAndCrisp + bd.burnishBonus + bd.crispBonus,
    efficiency: state.ledger.efficiency,
  };

  const historyEntry = {
    pressIndex: pressesUsed,
    word: inspection.word,
    slots: inspection.slots.map((s) => ({
      index: s.index,
      letter: s.letter,
      kind: s.kind,
      depthAfter: s.depthAfter,
      willGild: s.willGild,
    })),
    tier: inspection.tier,
    points: bd.total,
    foilCount: inspection.foilMatches.length,
    chainAfter: nextChain,
    newlyGilded: [...inspection.newlyGilded],
  };

  const nextState = {
    ...state,
    currentWord: inspection.word,
    slotDepths: nextDepths,
    slotHistory: nextSlotHistory,
    usedWords: [...state.usedWords, inspection.word],
    foilHits: nextFoilHits,
    history: [...state.history, historyEntry],
    undoStack: [...state.undoStack, snapshotForUndo(state)],
    pressesUsed,
    score: state.score + bd.total,
    chainCount: nextChain,
    bestChain: Math.max(state.bestChain, nextChain),
    ledger: nextLedger,
  };

  const allGilded = countGildedSlots(nextDepths) === PRESS_CONFIG.wordLength;
  if (allGilded) {
    const unused = PRESS_CONFIG.maxPresses - pressesUsed;
    const efficiencyBonus = unused * PRESS_CONFIG.unusedPressBonus;
    nextState.efficiencyBonus = efficiencyBonus;
    nextState.ledger = { ...nextLedger, efficiency: efficiencyBonus };
    nextState.score += efficiencyBonus;
    nextState.status = 'won';
    nextState.outcome = 'gilded';
    const rank = computeRank(
      true,
      pressesUsed,
      state.edition.parPresses,
      nextState.hintsUsed,
      nextState.undosUsed,
    );
    nextState.grade = rank.grade;
    nextState.rankTitle = rank.rankTitle;
    nextState.isPureProof = rank.isPureProof;
  } else if (pressesUsed >= PRESS_CONFIG.maxPresses) {
    nextState.status = 'lost';
    nextState.outcome = 'out_of_presses';
    const rank = computeRank(
      false,
      pressesUsed,
      state.edition.parPresses,
      nextState.hintsUsed,
      nextState.undosUsed,
    );
    nextState.grade = rank.grade;
    nextState.rankTitle = rank.rankTitle;
  } else if (findLegalMoves(nextState).length === 0) {
    nextState.status = 'lost';
    nextState.outcome = 'jammed';
    const rank = computeRank(
      false,
      pressesUsed,
      state.edition.parPresses,
      nextState.hintsUsed,
      nextState.undosUsed,
    );
    nextState.grade = rank.grade;
    nextState.rankTitle = 'PRESS JAMMED';
  }

  return { ok: true, state: nextState, inspection, entry: historyEntry };
}

export function buildShareProofCard(state) {
  const ed = String(state.edition.id).padStart(2, '0');
  const gilded = countGildedSlots(state.slotDepths);
  const pureMark = state.isPureProof ? ' · PURE' : '';
  const header = `OVERPRINT #${ed} · ${state.rankTitle ?? 'IN PRESS'} (${state.pressesUsed}/${PRESS_CONFIG.maxPresses}${pureMark})`;
  const rows = state.history.slice(1).map((step) => {
    const glyphs = step.slots
      .map((s) => (s.kind === 'foil' ? '🟨' : s.kind === 'burnish' ? '🟧' : s.kind === 'stamp' ? '🟥' : '⬜'))
      .join('');
    return `${glyphs} ${step.word} +${step.points}`;
  });
  return [header, ...rows, `Slots: ${gilded}/5 ★ · Score: ${state.score.toLocaleString('en-US')}`].join('\n');
}
