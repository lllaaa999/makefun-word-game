// 2-ply lookahead strategic hint engine and round solvability analyzer for OVERPRINT.
// Evaluates candidate overprints by useful depth gain, Foil synergy, gilding tempo,
// and follow-up mobility so hints never steer the player into a Fresh Ink dead end.
import {
  PRESS_CONFIG,
  commitWordPress,
  countGildedSlots,
  findLegalMoves,
  inspectCandidateWord,
} from './word-mechanics.js';

function scoreImmediateCandidate(state, word) {
  const inspection = inspectCandidateWord(state, [...word]);
  let usefulDepthGain = 0;
  for (const slot of inspection.slots) {
    if (slot.kind === 'stamp' || slot.kind === 'foil') {
      usefulDepthGain += slot.depthAfter - slot.depthBefore;
    }
  }
  const wastedStamps = inspection.burnishCount;
  const quickScore =
    usefulDepthGain * 165 +
    inspection.newlyGilded.length * 100 +
    inspection.foilMatches.length * 65 -
    wastedStamps * 40 +
    (inspection.breakdown?.total ?? 0);

  return { word, inspection, usefulDepthGain, quickScore };
}

function describeTactic(candidate, followUpCount) {
  const { inspection } = candidate;
  const parts = [];
  if (inspection.foilMatches.length >= 2) {
    const letters = inspection.foilMatches.map((m) => m.letter).join('+');
    const mult = inspection.foilMatches.length >= 3 ? 'Triple' : 'Double';
    parts.push(`${mult} Foil ${letters}`);
  } else if (inspection.foilMatches.length === 1) {
    parts.push(`Foil ${inspection.foilMatches[0].letter} (+2 depth)`);
  }
  if (inspection.newlyGilded.length > 0) {
    const nums = inspection.newlyGilded.map((n) => `#${n + 1}`).join(' & ');
    parts.push(`gilds Slot${inspection.newlyGilded.length > 1 ? 's' : ''} ${nums}`);
  } else if (candidate.usefulDepthGain > 0) {
    parts.push(`+${candidate.usefulDepthGain} depth across ${inspection.stamps} slot${inspection.stamps > 1 ? 's' : ''}`);
  }
  if (followUpCount > 0) {
    parts.push(`${followUpCount} next moves open`);
  }
  return parts.join(' · ');
}

export function findStrategicHints(state, limit = 3) {
  const legal = findLegalMoves(state);
  if (legal.length === 0) return [];

  const shortlist = legal
    .map((word) => scoreImmediateCandidate(state, word))
    .sort((a, b) => b.quickScore - a.quickScore || a.word.localeCompare(b.word))
    .slice(0, 28);

  const evaluated = shortlist.map((cand) => {
    const res = commitWordPress(state, [...cand.word]);
    if (!res.ok) {
      return { ...cand, lookaheadScore: -1e9, followUpCount: 0, reason: '' };
    }
    const nextState = res.state;
    if (nextState.status === 'won') {
      return {
        ...cand,
        lookaheadScore: 100000 + nextState.score,
        followUpCount: 0,
        reason: `Completes all 5 gilded slots for ${nextState.score.toLocaleString('en-US')} pts!`,
      };
    }

    const followUps = findLegalMoves(nextState);
    if (followUps.length === 0) {
      return {
        ...cand,
        lookaheadScore: -50000,
        followUpCount: 0,
        reason: 'Leads to a press jam',
      };
    }

    let bestFollowGain = 0;
    let canWinNext = false;
    const sample = followUps.slice(0, 45);
    for (let i = 0; i < sample.length; i += 1) {
      const f = scoreImmediateCandidate(nextState, sample[i]);
      const nextDepths = f.inspection.slots.map((s) => s.depthAfter);
      if (countGildedSlots(nextDepths) === PRESS_CONFIG.wordLength) {
        canWinNext = true;
      }
      if (f.usefulDepthGain > bestFollowGain) {
        bestFollowGain = f.usefulDepthGain;
      }
    }

    const mobilityBonus = Math.min(followUps.length, 60) * 3;
    const lookaheadScore =
      cand.quickScore +
      bestFollowGain * 95 +
      (canWinNext ? 600 : 0) +
      mobilityBonus;

    return {
      ...cand,
      lookaheadScore,
      followUpCount: followUps.length,
      reason: describeTactic(cand, followUps.length),
    };
  });

  evaluated.sort((a, b) => b.lookaheadScore - a.lookaheadScore || a.word.localeCompare(b.word));
  return evaluated.slice(0, limit);
}

export function solveEditionBeam(initialState, maxSteps = PRESS_CONFIG.maxPresses, beamWidth = 24) {
  let frontier = [initialState];
  for (let step = 0; step < maxSteps; step += 1) {
    const nextStates = [];
    for (const st of frontier) {
      const legal = findLegalMoves(st);
      const ranked = legal
        .map((w) => scoreImmediateCandidate(st, w))
        .sort((a, b) => b.quickScore - a.quickScore || a.word.localeCompare(b.word))
        .slice(0, 10);

      for (const cand of ranked) {
        const res = commitWordPress(st, [...cand.word]);
        if (!res.ok) continue;
        if (res.state.status === 'won') {
          return {
            solvable: true,
            presses: res.state.pressesUsed,
            score: res.state.score,
            words: res.state.history.slice(1).map((h) => h.word),
            state: res.state,
          };
        }
        if (res.state.status === 'playing') {
          const depthSum = res.state.slotDepths.reduce((a, b) => a + b, 0);
          const gilded = countGildedSlots(res.state.slotDepths);
          nextStates.push({
            state: res.state,
            priority: depthSum * 240 + gilded * 180 + res.state.score,
          });
        }
      }
    }
    if (nextStates.length === 0) break;
    nextStates.sort((a, b) => b.priority - a.priority);
    const seen = new Set();
    frontier = [];
    for (const item of nextStates) {
      const key = `${item.state.currentWord}|${item.state.slotDepths.join('')}`;
      if (seen.has(key)) continue;
      seen.add(key);
      frontier.push(item.state);
      if (frontier.length >= beamWidth) break;
    }
  }
  return { solvable: false, presses: maxSteps, score: 0, words: [], state: null };
}
