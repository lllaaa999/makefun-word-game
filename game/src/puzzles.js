// Curated letterpress editions and deterministic endless puzzle generator for OVERPRINT.
import { WORD_LIST } from './dictionary.js';

export const CURATED_EDITIONS = [
  { id: 1, title: 'First Impression', seed: 'STONE', foilLetters: ['C', 'H', 'K'], parPresses: 5 },
  { id: 2, title: 'Brass & Paper', seed: 'CRANE', foilLetters: ['B', 'L', 'P'], parPresses: 5 },
  { id: 3, title: 'Type Foundry', seed: 'PRINT', foilLetters: ['G', 'L', 'S'], parPresses: 5 },
  { id: 4, title: 'Copper Plate', seed: 'SPARK', foilLetters: ['C', 'D', 'L'], parPresses: 5 },
  { id: 5, title: 'Night Edition', seed: 'FLAME', foilLetters: ['C', 'K', 'R'], parPresses: 5 },
  { id: 6, title: 'Gilded Folio', seed: 'PLANT', foilLetters: ['B', 'C', 'R'], parPresses: 5 },
  { id: 7, title: 'Iron Chase', seed: 'BRICK', foilLetters: ['F', 'M', 'S'], parPresses: 5 },
  { id: 8, title: 'Lead Type', seed: 'CHORD', foilLetters: ['B', 'L', 'P'], parPresses: 5 },
  { id: 9, title: 'Press Proof', seed: 'CRAFT', foilLetters: ['B', 'G', 'M'], parPresses: 5 },
  { id: 10, title: 'Gold Leaf', seed: 'STEAM', foilLetters: ['C', 'K', 'R'], parPresses: 5 },
  { id: 11, title: 'Monotype', seed: 'GLOBE', foilLetters: ['C', 'R', 'T'], parPresses: 5 },
  { id: 12, title: 'Colophon', seed: 'CROWN', foilLetters: ['B', 'L', 'S'], parPresses: 5 },
];

const FOIL_POOL = ['B', 'C', 'D', 'F', 'G', 'H', 'K', 'L', 'M', 'P', 'R', 'S', 'T', 'W'];

function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function getEditionByNumber(editionNumber) {
  const num = Number.isInteger(editionNumber) && editionNumber >= 1 ? editionNumber : 1;
  if (num <= CURATED_EDITIONS.length) {
    return CURATED_EDITIONS[num - 1];
  }
  return createEndlessEdition(num);
}

export function createEndlessEdition(editionNumber) {
  const rng = mulberry32(editionNumber * 2654435761);
  // Pick a well-connected starting word with 5 distinct letters for rich branching
  const richSeeds = WORD_LIST.filter((w) => new Set(w).size === 5);
  const seed = richSeeds[Math.floor(rng() * richSeeds.length)] ?? 'STONE';
  const seedSet = new Set(seed);
  const candidates = FOIL_POOL.filter((ch) => !seedSet.has(ch));
  const foilLetters = [];
  while (foilLetters.length < 3 && candidates.length > 0) {
    const idx = Math.floor(rng() * candidates.length);
    foilLetters.push(candidates.splice(idx, 1)[0]);
  }
  foilLetters.sort();
  return {
    id: editionNumber,
    title: `Press Run #${String(editionNumber).padStart(2, '0')}`,
    seed,
    foilLetters,
    parPresses: 5,
  };
}
