// Renders the live letterpress workbench, depth gauges, etched spent-letter plates,
// slot-aware keyboard, Foil Rack, live validation readout, and archival Proof Sheet.
import { PRESS_CONFIG, countGildedSlots, findLegalMoves } from './word-mechanics.js';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const STATE_LABELS = {
  anchor: { text: 'ANCHOR', cls: 'tag-anchor' },
  stamp: { text: 'OVERPRINT', cls: 'tag-stamp' },
  foil: { text: '★ FOIL +2', cls: 'tag-foil' },
  conflict: { text: 'SPENT!', cls: 'tag-conflict' },
  empty: { text: 'OPEN', cls: 'tag-empty' },
};

export function renderHud(state, els) {
  const edNum = String(state.edition.id).padStart(2, '0');
  els.editionBadge.textContent = `EDITION #${edNum} · ${state.edition.title.toUpperCase()}`;
  els.hudPress.textContent = `${state.pressesUsed} / ${PRESS_CONFIG.maxPresses}`;
  const gilded = countGildedSlots(state.slotDepths);
  els.hudGilded.textContent = `${gilded} / ${PRESS_CONFIG.wordLength} ★`;
  els.hudScore.textContent = state.score.toLocaleString('en-US');
  els.liveWordLabel.textContent = state.currentWord;

  const legalCount = state.status === 'playing' ? findLegalMoves(state).length : 0;
  els.legalCountBadge.textContent =
    state.status === 'playing'
      ? `${legalCount} legal overprint${legalCount === 1 ? '' : 's'}`
      : state.rankTitle ?? 'ROUND FINISHED';
}

export function renderFoilRack(state, onPickLetter, container) {
  container.replaceChildren();
  for (const letter of state.edition.foilLetters) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'foil-chip';
    if (state.foilStamped.includes(letter)) btn.classList.add('is-stamped');
    btn.textContent = letter;
    btn.title = `Foil Letter ${letter}: click to stamp into active slot (+2 Depth, +60 pts)`;
    btn.addEventListener('click', () => onPickLetter(letter));
    container.appendChild(btn);
  }
}

export function renderPressBed(state, draft, cursorIndex, inspection, animEffect, onSelectSlot, container) {
  container.replaceChildren();

  for (let i = 0; i < PRESS_CONFIG.wordLength; i += 1) {
    const slotInfo = inspection.slots[i];
    const depth = state.slotDepths[i];
    const gildedNow = depth >= PRESS_CONFIG.targetDepth;
    const col = document.createElement('div');
    col.className = 'slot-col';

    const topMeta = document.createElement('div');
    topMeta.className = 'slot-meta-top';
    const idxSpan = document.createElement('span');
    idxSpan.className = 'slot-index';
    idxSpan.textContent = `SLOT ${i + 1}`;
    const tagInfo = STATE_LABELS[slotInfo.kind] ?? STATE_LABELS.empty;
    const tagSpan = document.createElement('span');
    tagSpan.className = `slot-state-tag ${tagInfo.cls}`;
    tagSpan.textContent = tagInfo.text;
    topMeta.append(idxSpan, tagSpan);

    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `slot-tile kind-${slotInfo.kind}`;
    if (i === cursorIndex && state.status === 'playing') tile.classList.add('is-cursor');
    if (gildedNow) tile.classList.add('is-gilded-plate');
    if (animEffect === 'stamp') tile.classList.add('anim-stamp');
    if (animEffect === 'shake') tile.classList.add('anim-shake');
    tile.setAttribute('aria-label', `Slot ${i + 1}, live letter ${state.currentWord[i]}, depth ${depth} of 3`);
    tile.addEventListener('click', () => onSelectSlot(i));

    if (gildedNow || slotInfo.willGild) {
      const crown = document.createElement('span');
      crown.className = 'slot-gild-crown';
      crown.textContent = '★';
      crown.title = gildedNow ? 'Slot Gilded (3/3)' : 'This move gilds this slot!';
      tile.appendChild(crown);
    }

    const glyph = document.createElement('span');
    if (slotInfo.letter) {
      glyph.textContent = slotInfo.letter;
    } else {
      glyph.className = 'slot-ghost';
      glyph.textContent = state.currentWord[i];
    }
    tile.appendChild(glyph);

    if (slotInfo.letter && slotInfo.letter !== state.currentWord[i]) {
      const sub = document.createElement('span');
      sub.className = 'slot-base-sub';
      sub.textContent = `← ${state.currentWord[i]}`;
      tile.appendChild(sub);
    }

    const meter = document.createElement('div');
    meter.className = 'depth-meter';
    if (gildedNow || slotInfo.willGild) meter.classList.add('is-gilded');
    for (let p = 0; p < PRESS_CONFIG.targetDepth; p += 1) {
      const pip = document.createElement('span');
      pip.className = 'depth-pip';
      if (p < depth) {
        pip.classList.add('filled');
      } else if (p < slotInfo.depthAfter) {
        pip.classList.add(slotInfo.kind === 'foil' ? 'preview-foil' : 'preview');
      }
      meter.appendChild(pip);
    }
    const depthLabel = document.createElement('span');
    depthLabel.className = 'depth-label';
    depthLabel.textContent = gildedNow
      ? 'GOLD'
      : slotInfo.willGild
        ? '→ ★'
        : slotInfo.depthAfter > depth
          ? `→ ${slotInfo.depthAfter}/3`
          : `${depth}/3`;
    meter.appendChild(depthLabel);

    const plate = document.createElement('div');
    plate.className = 'spent-plate';
    const prefix = document.createElement('span');
    prefix.className = 'spent-prefix';
    prefix.textContent = 'USED:';
    plate.appendChild(prefix);
    const historyLetters = state.slotHistory[i];
    for (const ch of historyLetters) {
      const chip = document.createElement('span');
      chip.className = 'spent-chip';
      if (ch === state.currentWord[i]) chip.classList.add('is-current');
      chip.textContent = ch;
      plate.appendChild(chip);
    }

    col.append(topMeta, tile, meter, plate);
    container.appendChild(col);
  }
}

export function renderMoveReadout(inspection, state, readoutEl, stampBtn) {
  readoutEl.classList.remove('is-valid', 'is-error');
  if (state.status !== 'playing') {
    readoutEl.textContent = `${state.rankTitle} · Final Score ${state.score.toLocaleString('en-US')} pts`;
    readoutEl.classList.add('is-valid');
    stampBtn.disabled = true;
    return;
  }

  readoutEl.textContent = inspection.message;
  if (inspection.valid) {
    readoutEl.classList.add('is-valid');
    stampBtn.disabled = false;
  } else {
    if (
      inspection.reasonCode === 'fresh_ink_conflict' ||
      inspection.reasonCode === 'too_many_stamps' ||
      inspection.reasonCode === 'not_word' ||
      inspection.reasonCode === 'repeated_word'
    ) {
      readoutEl.classList.add('is-error');
    }
    stampBtn.disabled = true;
  }
}

export function renderKeyboard(state, cursorIndex, onKeyAction, container, cueEl) {
  const spentInSlot = new Set(state.slotHistory[cursorIndex] ?? []);
  const anchorLetter = state.currentWord[cursorIndex];
  const foilSet = new Set(state.edition.foilLetters);

  cueEl.textContent = `Active Slot #${cursorIndex + 1} (live "${anchorLetter}") · Gold = Foil (+2) · Struck = Spent in Slot #${cursorIndex + 1}`;
  container.replaceChildren();

  for (const row of KEYBOARD_ROWS) {
    const rowEl = document.createElement('div');
    rowEl.className = 'kb-row';
    for (const key of row) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kb-key';
      if (key === 'ENTER') {
        btn.classList.add('kb-wide', 'kb-enter');
        btn.textContent = 'STAMP ↵';
      } else if (key === 'BACK') {
        btn.classList.add('kb-wide');
        btn.textContent = '⌫ DEL';
      } else {
        btn.textContent = key;
        if (key === anchorLetter) {
          btn.classList.add('is-anchor');
          btn.title = `${key}: Anchor letter in Slot #${cursorIndex + 1}`;
        } else if (spentInSlot.has(key)) {
          btn.classList.add('is-spent');
          btn.title = `${key}: Already etched in Slot #${cursorIndex + 1} (Fresh Ink)`;
        } else if (foilSet.has(key)) {
          btn.classList.add('is-foil');
          btn.title = `${key}: Foil Letter (+2 Depth & +60 pts)`;
        }
      }
      btn.addEventListener('click', () => onKeyAction(key));
      rowEl.appendChild(btn);
    }
    container.appendChild(rowEl);
  }
}

export function renderProofSheet(state, container) {
  container.replaceChildren();

  for (const step of state.history) {
    const row = document.createElement('div');
    row.className = step.pressIndex === 0 ? 'proof-row proof-row-seed' : 'proof-row';

    const num = document.createElement('span');
    num.className = 'proof-num';
    num.textContent = step.pressIndex === 0 ? 'S0' : `#${step.pressIndex}`;

    const tiles = document.createElement('div');
    tiles.className = 'proof-tiles';
    for (const slot of step.slots) {
      const mini = document.createElement('span');
      mini.className = `mini-tile kind-${slot.kind}`;
      mini.textContent = slot.letter;
      tiles.appendChild(mini);
    }

    const meta = document.createElement('div');
    meta.className = 'proof-meta';
    const tier = document.createElement('span');
    tier.className = 'proof-tier';
    tier.textContent = step.tier.label;
    meta.appendChild(tier);

    if (step.pressIndex > 0) {
      const pts = document.createElement('span');
      pts.className = 'proof-pts';
      pts.textContent = `+${step.points}`;
      meta.appendChild(pts);
      if (step.newlyGilded.length > 0) {
        const gild = document.createElement('span');
        gild.className = 'proof-gild-badge';
        gild.textContent = `★ GILDED #${step.newlyGilded.map((n) => n + 1).join(',')}`;
        meta.appendChild(gild);
      }
    }

    row.append(num, tiles, meta);
    container.appendChild(row);
  }

  for (let p = state.pressesUsed + 1; p <= PRESS_CONFIG.maxPresses; p += 1) {
    const emptyRow = document.createElement('div');
    emptyRow.className = 'proof-row proof-row-pending';
    const num = document.createElement('span');
    num.className = 'proof-num';
    num.textContent = `#${p}`;
    const label = document.createElement('span');
    label.className = 'proof-tier';
    label.textContent = 'PRESS SLOT READY';
    emptyRow.append(num, label);
    container.appendChild(emptyRow);
  }
}
