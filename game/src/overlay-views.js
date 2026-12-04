// Renders the How-to-Play Rules guide, Editions picker, and End-of-Round Proof Certificate modal.
import { CURATED_EDITIONS } from './puzzles.js';
import { PRESS_CONFIG, countGildedSlots } from './word-mechanics.js';

function createModalHeader(kickerText, titleText, onClose) {
  const top = document.createElement('div');
  top.className = 'modal-top';
  const copy = document.createElement('div');
  const kicker = document.createElement('span');
  kicker.className = 'modal-kicker';
  kicker.textContent = kickerText;
  const title = document.createElement('h2');
  title.className = 'modal-title';
  title.textContent = titleText;
  copy.append(kicker, title);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'modal-close';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Close dialog');
  closeBtn.addEventListener('click', onClose);

  top.append(copy, closeBtn);
  return top;
}

function makeExampleTiles(letters) {
  const wrap = document.createElement('div');
  wrap.className = 'example-word';
  for (const [ch, cls] of letters) {
    const tile = document.createElement('span');
    tile.className = `ex-tile ${cls}`;
    tile.textContent = ch;
    wrap.appendChild(tile);
  }
  return wrap;
}

export function renderRulesModal(modalRoot, edition, onClose) {
  modalRoot.replaceChildren();
  const card = document.createElement('div');
  card.className = 'modal-card';

  card.appendChild(
    createModalHeader(
      'HOW TO PLAY · ORIGINAL LETTERPRESS WORDPLAY',
      'OVERPRINT — Press Every Slot to Gold',
      onClose,
    ),
  );

  const grid = document.createElement('div');
  grid.className = 'rules-grid';
  const rules = [
    [
      'RULE 01 · OVERPRINT',
      'Stamp 1–3 New Letters',
      'Transform the live 5-letter word into a new valid English word by replacing 1, 2, or 3 letters while keeping at least 2 anchor letters in place.',
    ],
    [
      'RULE 02 · FRESH INK',
      'No Repeat Per Slot',
      'Every letter printed in a slot is permanently etched onto that slot plate. You can never print that same letter in that slot again this round.',
    ],
    [
      'RULE 03 · GILDING',
      'Reach 3/3 Gold + Foil',
      'Each fresh stamp adds +1 Depth (+2 Depth & +60 pts for ★ Foil Letters). Gild all 5 slots to 3/3 ★ GOLD within 7 presses to win a Master Proof!',
    ],
  ];

  for (const [num, heading, body] of rules) {
    const box = document.createElement('div');
    box.className = 'rule-box';
    const n = document.createElement('span');
    n.className = 'rule-num';
    n.textContent = num;
    const h = document.createElement('h3');
    h.textContent = heading;
    const p = document.createElement('p');
    p.textContent = body;
    box.append(n, h, p);
    grid.appendChild(box);
  }
  card.appendChild(grid);

  const example = document.createElement('div');
  example.className = 'example-strip';
  const exHead = document.createElement('span');
  exHead.className = 'example-head';
  exHead.textContent = `THE TWIST IN ACTION · EDITION #${String(edition.id).padStart(2, '0')} FOIL LETTERS: ${edition.foilLetters.join(' · ')}`;

  const flow = document.createElement('div');
  flow.className = 'example-flow';
  flow.append(
    makeExampleTiles([
      ['S', ''],
      ['T', ''],
      ['O', 'anchor'],
      ['N', ''],
      ['E', 'anchor'],
    ]),
    (() => {
      const arrow = document.createElement('span');
      arrow.className = 'example-arrow';
      arrow.textContent = '3 STAMPS →';
      return arrow;
    })(),
    makeExampleTiles([
      ['C', 'foil'],
      ['H', 'foil'],
      ['O', 'anchor'],
      ['R', 'stamp'],
      ['E', 'anchor'],
    ]),
  );

  const cap = document.createElement('p');
  cap.className = 'example-caption';
  cap.innerHTML =
    '<strong>O</strong> and <strong>E</strong> stay anchored (slate). <strong>C</strong> &amp; <strong>H</strong> strike as <strong>★ Foil (+2 Depth each!)</strong> while <strong>R</strong> stamps fresh Vermilion ink (+1 Depth). Slots 1, 2 &amp; 4 lock out S, T, N forever.';

  example.append(exHead, flow, cap);
  card.appendChild(example);

  const controls = document.createElement('div');
  controls.className = 'controls-banner';
  controls.innerHTML =
    '<span><strong>Keyboard:</strong> Type <code>A–Z</code> · <code>←/→</code> Pick Slot · <code>Tab</code> Load Live Word · <code>Backspace</code> Undo · <code>Enter</code> Stamp · <code>?</code> Rules</span><span><strong>Mouse:</strong> Click any slot tile, Foil medallion, or keycap</span>';
  card.appendChild(controls);

  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'btn-primary';
  playBtn.textContent = 'Start Pressing →';
  playBtn.addEventListener('click', onClose);
  actions.appendChild(playBtn);
  card.appendChild(actions);

  modalRoot.appendChild(card);
  modalRoot.hidden = false;
}

export function renderSummaryModal(modalRoot, state, handlers) {
  modalRoot.replaceChildren();
  const card = document.createElement('div');
  card.className = 'modal-card';
  const won = state.status === 'won';
  const edNum = String(state.edition.id).padStart(2, '0');

  card.appendChild(
    createModalHeader(
      `EDITION #${edNum} · ${state.edition.title.toUpperCase()}`,
      won ? `${state.rankTitle} — All 5 Slots Gilded!` : `${state.rankTitle} — Round Complete`,
      handlers.onClose,
    ),
  );

  const hero = document.createElement('div');
  hero.className = won ? 'summary-hero' : 'summary-hero is-loss';
  const heroCopy = document.createElement('div');
  heroCopy.innerHTML = won
    ? `<strong>Flawless Presswork!</strong> You transformed <strong>${state.edition.seed}</strong> into <strong>${state.currentWord}</strong> in <strong>${state.pressesUsed} of ${PRESS_CONFIG.maxPresses}</strong> presses, gilding all 5 letterpress slots with <strong>+${state.efficiencyBonus}</strong> unused-press efficiency bonus.`
    : `You gilded <strong>${countGildedSlots(state.slotDepths)} of 5</strong> slots across <strong>${state.pressesUsed}</strong> presses from <strong>${state.edition.seed}</strong> to <strong>${state.currentWord}</strong>. Try a bolder 3-stamp Heavy Press with Foil Letters!`;
  const seal = document.createElement('div');
  seal.className = 'grade-seal';
  seal.textContent = state.grade ?? 'A';
  hero.append(heroCopy, seal);
  card.appendChild(hero);

  const stats = document.createElement('div');
  stats.className = 'summary-stats';
  const items = [
    ['PRESSES', `${state.pressesUsed} / ${PRESS_CONFIG.maxPresses}`],
    ['GILDED', `${countGildedSlots(state.slotDepths)} / 5 ★`],
    ['EFFICIENCY', `+${state.efficiencyBonus}`],
    ['TOTAL SCORE', state.score.toLocaleString('en-US')],
  ];
  for (const [label, val] of items) {
    const box = document.createElement('div');
    box.className = 'stat-card';
    box.innerHTML = `<div class="stat-card-label">${label}</div><div class="stat-card-val">${val}</div>`;
    stats.appendChild(box);
  }
  card.appendChild(stats);

  const body = document.createElement('div');
  body.className = 'summary-body';

  const chainWrap = document.createElement('div');
  chainWrap.className = 'summary-chain';
  for (const step of state.history) {
    const row = document.createElement('div');
    row.className = step.pressIndex === 0 ? 'proof-row proof-row-seed' : 'proof-row';
    const num = document.createElement('span');
    num.className = 'proof-num';
    num.textContent = step.pressIndex === 0 ? 'S0' : `#${step.pressIndex}`;
    const tiles = document.createElement('div');
    tiles.className = 'proof-tiles';
    for (const s of step.slots) {
      const m = document.createElement('span');
      m.className = `mini-tile kind-${s.kind}`;
      m.textContent = s.letter;
      tiles.appendChild(m);
    }
    const pts = document.createElement('span');
    pts.className = 'proof-pts';
    pts.textContent = step.pressIndex === 0 ? 'SEED' : `+${step.points}`;
    row.append(num, tiles, pts);
    chainWrap.appendChild(row);
  }

  const shareCol = document.createElement('div');
  shareCol.className = 'share-card';
  const shareHead = document.createElement('div');
  shareHead.className = 'share-card-head';
  shareHead.textContent = `OVERPRINT #${edNum} · ${state.rankTitle ?? 'PROOF'} (${state.pressesUsed}/${PRESS_CONFIG.maxPresses})`;
  shareCol.appendChild(shareHead);

  for (const step of state.history.slice(1)) {
    const line = document.createElement('div');
    line.className = 'share-card-row';
    const pips = document.createElement('span');
    pips.className = 'share-pips';
    for (const s of step.slots) {
      const sq = document.createElement('span');
      sq.className = `share-sq kind-${s.kind}`;
      pips.appendChild(sq);
    }
    const wordText = document.createElement('span');
    wordText.textContent = `${step.word} +${step.points}`;
    line.append(pips, wordText);
    shareCol.appendChild(line);
  }

  const shareFoot = document.createElement('div');
  shareFoot.className = 'share-card-foot';
  shareFoot.textContent = `Slots: ${countGildedSlots(state.slotDepths)}/5 ★ · Score: ${state.score.toLocaleString('en-US')}`;
  shareCol.appendChild(shareFoot);

  body.append(chainWrap, shareCol);
  card.appendChild(body);

  const actions = document.createElement('div');
  actions.className = 'modal-actions';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn-secondary';
  copyBtn.textContent = 'Copy Proof Card';
  copyBtn.addEventListener('click', handlers.onCopyShare);

  const replayBtn = document.createElement('button');
  replayBtn.type = 'button';
  replayBtn.className = 'btn-secondary';
  replayBtn.textContent = 'Replay Edition';
  replayBtn.addEventListener('click', handlers.onReplay);

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'btn-primary';
  nextBtn.textContent = `Next Edition (#${String(state.edition.id + 1).padStart(2, '0')}) →`;
  nextBtn.addEventListener('click', handlers.onNextEdition);

  actions.append(copyBtn, replayBtn, nextBtn);
  card.appendChild(actions);

  modalRoot.appendChild(card);
  modalRoot.hidden = false;
}

export function renderEditionsModal(modalRoot, currentId, bestScores, handlers) {
  modalRoot.replaceChildren();
  const card = document.createElement('div');
  card.className = 'modal-card';

  card.appendChild(
    createModalHeader(
      'PRESS ARCHIVE · 12 CURATED EDITIONS + ENDLESS',
      'Select a Letterpress Edition',
      handlers.onClose,
    ),
  );

  const grid = document.createElement('div');
  grid.className = 'editions-grid';
  for (const ed of CURATED_EDITIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'edition-tile';
    if (ed.id === currentId) btn.classList.add('is-active');
    const best = bestScores[ed.id];
    btn.innerHTML = `
      <div class="edition-tile-top">
        <span>#${String(ed.id).padStart(2, '0')} · FOIL ${ed.foilLetters.join(' ')}</span>
        <span>${best ? `★ ${best}` : 'OPEN'}</span>
      </div>
      <div class="edition-tile-seed">${ed.seed}</div>
      <div class="edition-tile-name">${ed.title}</div>
    `;
    btn.addEventListener('click', () => handlers.onSelectEdition(ed.id));
    grid.appendChild(btn);
  }
  card.appendChild(grid);

  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  const endlessBtn = document.createElement('button');
  endlessBtn.type = 'button';
  endlessBtn.className = 'btn-primary';
  endlessBtn.textContent = 'Generate Endless Edition →';
  endlessBtn.addEventListener('click', handlers.onEndless);
  actions.appendChild(endlessBtn);
  card.appendChild(actions);

  modalRoot.appendChild(card);
  modalRoot.hidden = false;
}
