// Core rules engine for OVERPRINT: overprint validation, Fresh Ink constraints,
// Foil Letter depth surges, scoring breakdown, smart hints, and round resolution.
import { WORD_LIST, isValidWord } from './dictionary.js';

export const PRESS_CONFIG = {
  wordLength: 5,
  maxPresses: 7,
  minStamps: 1,
  maxStamps: 3,
  targetDepth: 3,
  foilDepthBoost: 2,
  foilBonusPoints: 60,
  gildBonusPoints: 75,
  crispWordBonus: 25,
  gildedSurgeBonus: 15,
  unusedPressBonus: 120,
};

const MOVE_TIERS = {
  1: { id: 'hairline', label: 'HAIRLINE', basePoints: 30 },
  2: { id: 'double', label: 'DOUBLE-STRIKE', basePoints: 70 },
  3: { id: 'heavy', label: 'HEAVY PRESS', basePoints: 130 },
};

export function createRoundState(edition) {
  const seed = edition.seed.toUpperCase();
  const foilSet = new Set(edition.foilLetters.map((c) => c.toUpperCase()));
  return {
    edition: {
      ...edition,
      seed,
      foilLetters: [...foilSet],
    },
    currentWord: seed,
    slotDepths: [0, 0, 0, 0, 0],
    slotHistory: [...seed].map((ch) => [ch]),
    usedWords: [seed],
    foilStamped: [],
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
        newlyGilded: [],
      },
    ],
    pressesUsed: 0,
    score: 0,
    hintsUsed: 0,
    efficiencyBonus: 0,
    status: 'playing',
    outcome: null,
    rankTitle: null,
    grade: null,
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
  let gildedSurgeCount = 0;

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
      });
    } else {
      stamps += 1;
      const isFoil = foilSet.has(ch);
      const gain = isFoil ? PRESS_CONFIG.foilDepthBoost : 1;
      const depthAfter = Math.min(PRESS_CONFIG.targetDepth, depthBefore + gain);
      const willGild = depthBefore < PRESS_CONFIG.targetDepth && depthAfter >= PRESS_CONFIG.targetDepth;
      if (isFoil) foilMatches.push({ index: i, letter: ch });
      if (willGild) newlyGilded.push(i);
      if (depthBefore >= PRESS_CONFIG.targetDepth) gildedSurgeCount += 1;
      slots.push({
        index: i,
        letter: ch,
        baseLetter: baseCh,
        kind: isFoil ? 'foil' : 'stamp',
        depthBefore,
        depthAfter,
        willGild,
      });
    }
  }

  const word = draft.join('');
  const tier = MOVE_TIERS[stamps] ?? null;

  if (filled < PRESS_CONFIG.wordLength) {
    const conflictNote =
      conflicts.length > 0
        ? `Fresh Ink block: "${conflicts[0].letter}" already printed in Slot ${conflicts[0].index + 1}`
        : `Type ${PRESS_CONFIG.wordLength - filled} more letter${PRESS_CONFIG.wordLength - filled === 1 ? '' : 's'} — or press Tab to load ${base}`;
    return {
      valid: false,
      reasonCode: conflicts.length > 0 ? 'fresh_ink_conflict' : 'incomplete',
      message: conflictNote,
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      tier,
      breakdown: null,
    };
  }

  if (stamps === 0) {
    return {
      valid: false,
      reasonCode: 'same_word',
      message: `Change 1–3 letters to overprint ${base}`,
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      tier: null,
      breakdown: null,
    };
  }

  if (stamps > PRESS_CONFIG.maxStamps) {
    return {
      valid: false,
      reasonCode: 'too_many_stamps',
      message: `Keep at least 2 anchor letters from ${base} (currently ${anchors} anchored)`,
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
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
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      tier,
      breakdown: null,
    };
  }

  if (state.usedWords.includes(word)) {
    return {
      valid: false,
      reasonCode: 'repeated_word',
      message: `"${word}" was already proofed in this round`,
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      tier,
      breakdown: null,
    };
  }

  if (!isValidWord(word)) {
    return {
      valid: false,
      reasonCode: 'not_word',
      message: `"${word}" is not in the Press Lexicon`,
      word,
      slots,
      stamps,
      anchors,
      conflicts,
      foilMatches,
      newlyGilded,
      tier,
      breakdown: null,
    };
  }

  const stampPoints = tier.basePoints;
  const foilBonus = foilMatches.length * PRESS_CONFIG.foilBonusPoints;
  const gildBonus = newlyGilded.length * PRESS_CONFIG.gildBonusPoints;
  const crispBonus = new Set(word).size === PRESS_CONFIG.wordLength ? PRESS_CONFIG.crispWordBonus : 0;
  const gildedSurge = gildedSurgeCount * PRESS_CONFIG.gildedSurgeBonus;
  const total = stampPoints + foilBonus + gildBonus + crispBonus + gildedSurge;

  const parts = [`${tier.label} · ${stamps} STAMP${stamps === 1 ? '' : 'S'}`];
  if (foilMatches.length > 0) parts.push(`+${foilMatches.length} FOIL (+2 DEPTH)`);
  if (newlyGilded.length > 0) parts.push(`GILDS SLOT ${newlyGilded.map((n) => n + 1).join('&')}`);
  parts.push(`+${total} PTS`);

  return {
    valid: true,
    reasonCode: 'ok',
    message: `${parts.join(' · ')} — PRESS ENTER`,
    word,
    slots,
    stamps,
    anchors,
    conflicts,
    foilMatches,
    newlyGilded,
    tier,
    breakdown: {
      stampPoints,
      foilBonus,
      gildBonus,
      crispBonus,
      gildedSurge,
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

export function findBestHintMoves(state, limit = 3) {
  const legal = findLegalMoves(state);
  const scored = legal.map((word) => {
    const inspection = inspectCandidateWord(state, [...word]);
    let usefulDepthGain = 0;
    for (const slot of inspection.slots) {
      if (slot.kind === 'stamp' || slot.kind === 'foil') {
        usefulDepthGain += slot.depthAfter - slot.depthBefore;
      }
    }
    const heuristic =
      usefulDepthGain * 140 +
      inspection.newlyGilded.length * 90 +
      inspection.foilMatches.length * 55 +
      (inspection.breakdown?.total ?? 0);
    return { word, inspection, usefulDepthGain, heuristic };
  });
  scored.sort((a, b) => b.heuristic - a.heuristic || a.word.localeCompare(b.word));
  return scored.slice(0, limit);
}

function computeRank(won, pressesUsed, score, hintsUsed) {
  if (!won) {
    return { grade: 'C', rankTitle: 'PARTIAL PROOF' };
  }
  if (pressesUsed <= 5 && hintsUsed === 0 && score >= 1000) {
    return { grade: 'S+', rankTitle: 'MASTER PROOF' };
  }
  if (pressesUsed <= 5) {
    return { grade: 'S', rankTitle: 'MASTER PROOF' };
  }
  if (pressesUsed === 6) {
    return { grade: 'A', rankTitle: 'GOLD PROOF' };
  }
  return { grade: 'B', rankTitle: 'CLEAN PROOF' };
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
    return slot.kind === 'stamp' || slot.kind === 'foil' ? [...list, slot.letter] : [...list];
  });
  const nextFoilStamped = [...state.foilStamped];
  for (const m of inspection.foilMatches) {
    if (!nextFoilStamped.includes(m.letter)) nextFoilStamped.push(m.letter);
  }

  const pressesUsed = state.pressesUsed + 1;
  const movePoints = inspection.breakdown.total;
  let score = state.score + movePoints;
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
    points: movePoints,
    foilCount: inspection.foilMatches.length,
    newlyGilded: [...inspection.newlyGilded],
  };

  const nextState = {
    ...state,
    currentWord: inspection.word,
    slotDepths: nextDepths,
    slotHistory: nextSlotHistory,
    usedWords: [...state.usedWords, inspection.word],
    foilStamped: nextFoilStamped,
    history: [...state.history, historyEntry],
    pressesUsed,
    score,
  };

  const allGilded = countGildedSlots(nextDepths) === PRESS_CONFIG.wordLength;
  if (allGilded) {
    const unused = PRESS_CONFIG.maxPresses - pressesUsed;
    const efficiencyBonus = unused * PRESS_CONFIG.unusedPressBonus;
    nextState.efficiencyBonus = efficiencyBonus;
    nextState.score += efficiencyBonus;
    nextState.status = 'won';
    nextState.outcome = 'gilded';
    const rank = computeRank(true, pressesUsed, nextState.score, nextState.hintsUsed);
    nextState.grade = rank.grade;
    nextState.rankTitle = rank.rankTitle;
  } else if (pressesUsed >= PRESS_CONFIG.maxPresses) {
    nextState.status = 'lost';
    nextState.outcome = 'out_of_presses';
    const rank = computeRank(false, pressesUsed, nextState.score, nextState.hintsUsed);
    nextState.grade = rank.grade;
    nextState.rankTitle = rank.rankTitle;
  } else if (findLegalMoves(nextState).length === 0) {
    nextState.status = 'lost';
    nextState.outcome = 'jammed';
    const rank = computeRank(false, pressesUsed, nextState.score, nextState.hintsUsed);
    nextState.grade = rank.grade;
    nextState.rankTitle = 'PRESS JAMMED';
  }

  return { ok: true, state: nextState, inspection, entry: historyEntry };
}

export function buildShareProofCard(state) {
  const ed = String(state.edition.id).padStart(2, '0');
  const gilded = countGildedSlots(state.slotDepths);
  const header = `OVERPRINT #${ed} · ${state.rankTitle ?? 'IN PRESS'} (${state.pressesUsed}/${PRESS_CONFIG.maxPresses})`;
  const rows = state.history.slice(1).map((step) => {
    const glyphs = step.slots
      .map((s) => (s.kind === 'foil' ? '🟨' : s.kind === 'stamp' ? '🟥' : '⬜'))
      .join('');
    return `${glyphs} ${step.word} +${step.points}`;
  });
  return [header, ...rows, `Slots: ${gilded}/5 ★ · Score: ${state.score.toLocaleString('en-US')}`].join('\n');
}
