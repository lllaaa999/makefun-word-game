// Renders the illustrated 3-step How-to-Play guide, Editions Archive, and End-of-Round Proof Certificate.
import { CURATED_EDITIONS } from './puzzles.js';
import { PRESS_CONFIG, countGildedSlots } from './word-mechanics.js';

function createModalHeader(kickerText, titleText, onClose, extraBadge = null) {
  const top = document.createElement('div');
  top.className = 'modal-top';
  const copy = document.createElement('div');
  copy.className = 'modal-head-copy';
  const kickerRow = document.createElement('div');
  kickerRow.className = 'modal-kicker-row';
  const kicker = document.createElement('span');
  kicker.className = 'modal-kicker';
  kicker.textContent = kickerText;
  kickerRow.appendChild(kicker);
  if (extraBadge) {
    const pill = document.createElement('span');
    pill.className = 'modal-pure-pill';
    pill.textContent = extraBadge;
    kickerRow.appendChild(pill);
  }
  const title = document.createElement('h2');
  title.className = 'modal-title';
  title.textContent = titleText;
  copy.append(kickerRow, title);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'modal-close';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Close dialog');
  closeBtn.addEventListener('click', onClose);

  top.append(copy, closeBtn);
  return top;
}

function makeExampleTiles(letters, tagged = false) {
  const wrap = document.createElement('div');
  wrap.className = tagged ? 'example-word is-tagged' : 'example-word';
  for (const entry of letters) {
    const [ch, cls, subLabel] = entry;
    const cell = document.createElement('div');
    cell.className = 'ex-cell';
    const tile = document.createElement('span');
    tile.className = `ex-tile ${cls}`;
    tile.textContent = ch;
    cell.appendChild(tile);
    if (tagged && subLabel) {
      const sub = document.createElement('span');
      sub.className = `ex-sub ${cls}`;
      sub.textContent = subLabel;
      cell.appendChild(sub);
    }
    wrap.appendChild(cell);
  }
  return wrap;
}

export function renderRulesModal(modalRoot, edition, onClose) {
  modalRoot.replaceChildren();
  const card = document.createElement('div');
  card.className = 'modal-card modal-card-wide';

  card.appendChild(
    createModalHeader(
      'HOW TO PLAY · ORIGINAL LETTERPRESS WORDPLAY',
      'OVERPRINT — Stamp Every Slot to Gold',
      onClose,
    ),
  );

  // 3-panel visual step-by-step walkthrough
  const grid = document.createElement('div');
  grid.className = 'rules-grid';

  const panel1 = document.createElement('div');
  panel1.className = 'rule-box';
  panel1.innerHTML = `
    <span class="rule-num">STEP 01 · OVERPRINT</span>
    <h3>Swap 1–3, Anchor 2+</h3>
    <div class="rule-diagram">
      <div class="diag-row">
        <span class="diag-tile">B</span><span class="diag-tile">R</span><span class="diag-tile is-anchor">O</span><span class="diag-tile is-anchor">K</span><span class="diag-tile is-anchor">E</span>
        <span class="diag-arrow">→</span>
        <span class="diag-tile is-stamp">S</span><span class="diag-tile is-stamp">P</span><span class="diag-tile is-anchor">O</span><span class="diag-tile is-anchor">K</span><span class="diag-tile is-anchor">E</span>
      </div>
    </div>
    <p>Form a new valid 5-letter word by overprinting <strong>1–3 slots</strong> while anchoring <strong>2–4 letters</strong> in place.</p>
  `;

  const panel2 = document.createElement('div');
  panel2.className = 'rule-box';
  panel2.innerHTML = `
    <span class="rule-num">STEP 02 · FRESH INK</span>
    <h3>Never Repeat a Slot</h3>
    <div class="rule-diagram">
      <div class="diag-fresh">
        <span class="diag-plate-tag">SLOT 1 USED:</span>
        <span class="diag-spent">S</span>
        <span class="diag-spent">C</span>
        <span class="diag-blocked">✗ S</span>
      </div>
    </div>
    <p>Every letter printed in a slot etches onto its plate permanently — it can <strong>never be reused</strong> in that same slot.</p>
  `;

  const panel3 = document.createElement('div');
  panel3.className = 'rule-box';
  panel3.innerHTML = `
    <span class="rule-num">STEP 03 · GILD + ★ FOIL</span>
    <h3>Reach 3/3 Gold in 7</h3>
    <div class="rule-diagram">
      <div class="diag-gild">
        <span class="diag-pips"><i></i><b></b><b></b></span>
        <span class="diag-plus">+</span>
        <span class="diag-tile is-foil">H</span>
        <span class="diag-arrow">→</span>
        <span class="diag-gold-pill">★ GOLD</span>
      </div>
    </div>
    <p>Fresh stamps add <strong>+1 Depth</strong> (<strong>+2 &amp; +60 pts</strong> for ★ Foil). Gild all 5 slots to <strong>3/3 ★ GOLD</strong> within 7 presses (Par 5).</p>
  `;

  grid.append(panel1, panel2, panel3);
  card.appendChild(grid);

  const example = document.createElement('div');
  example.className = 'example-strip';
  const exTop = document.createElement('div');
  exTop.className = 'example-top-row';
  const exHead = document.createElement('span');
  exHead.className = 'example-head';
  exHead.textContent = `THE TWIST IN ACTION · EDITION #${String(edition.id).padStart(2, '0')} FOIL LETTERS: ${edition.foilLetters.join(' · ')}`;
  const exScore = document.createElement('span');
  exScore.className = 'example-score-pill';
  exScore.textContent = 'TRIPLE FOIL · +385 PTS';
  exTop.append(exHead, exScore);

  const flow = document.createElement('div');
  flow.className = 'example-flow';
  flow.append(
    makeExampleTiles(
      [
        ['S', '', 'ETCHED'],
        ['T', '', 'ETCHED'],
        ['O', 'anchor', 'KEEP'],
        ['N', '', 'ETCHED'],
        ['E', 'anchor', 'KEEP'],
      ],
      true,
    ),
    (() => {
      const arrow = document.createElement('span');
      arrow.className = 'example-arrow';
      arrow.textContent = '3 STAMPS →';
      return arrow;
    })(),
    makeExampleTiles(
      [
        ['C', 'foil', '+2 FOIL'],
        ['H', 'foil', '+2 FOIL'],
        ['O', 'anchor', 'ANCHOR'],
        ['K', 'foil', '+2 FOIL'],
        ['E', 'anchor', 'ANCHOR'],
      ],
      true,
    ),
  );

  const cap = document.createElement('p');
  cap.className = 'example-caption';
  cap.innerHTML =
    '<strong>O</strong> &amp; <strong>E</strong> stay anchored (slate). <strong>C, H &amp; K</strong> strike as <strong>★ Foil (+2 Depth each!)</strong>, jumping Slots 1, 2 &amp; 4 straight to 2/3 while locking out S, T &amp; N forever. Consecutive multi-stamp presses build a <strong>Press Chain (+25–100 pts)</strong>!';

  example.append(exTop, flow, cap);
  card.appendChild(example);

  const controls = document.createElement('div');
  controls.className = 'controls-banner';
  controls.innerHTML =
    '<span><strong>Keyboard:</strong> <code>A–Z</code> Type · <code>←/→</code> Slot · <code>Tab</code> Load Word · <code>Ctrl+Z</code> Undo · <code>Enter</code> Stamp · <code>?</code> Rules</span><span><strong>Mouse:</strong> Click any slot tile, Foil die, or keycap</span>';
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

export function renderSummaryModal(modalRoot, state, progress, handlers) {
  modalRoot.replaceChildren();
  const card = document.createElement('div');
  card.className = 'modal-card modal-card-wide';
  const won = state.status === 'won';
  const edNum = String(state.edition.id).padStart(2, '0');

  card.appendChild(
    createModalHeader(
      `EDITION #${edNum} · ${state.edition.title.toUpperCase()}`,
      won ? `${state.rankTitle} — All 5 Slots Gilded!` : `${state.rankTitle} — Round Complete`,
      handlers.onClose,
      state.isPureProof ? '★ PURE PROOF' : null,
    ),
  );

  const hero = document.createElement('div');
  hero.className = won ? 'summary-hero' : 'summary-hero is-loss';
  const heroCopy = document.createElement('div');
  heroCopy.className = 'summary-hero-copy';
  heroCopy.innerHTML = won
    ? `<strong>Flawless Presswork!</strong> Transformed <strong>${state.edition.seed}</strong> → <strong>${state.currentWord}</strong> in <strong>${state.pressesUsed}/${PRESS_CONFIG.maxPresses}</strong> presses (Par ${state.edition.parPresses}) · <strong>${state.hintsUsed}</strong> hints · <strong>${state.undosUsed}</strong> undos · <strong>+${state.efficiencyBonus}</strong> efficiency.`
    : `You gilded <strong>${countGildedSlots(state.slotDepths)} of 5</strong> slots across <strong>${state.pressesUsed}</strong> presses from <strong>${state.edition.seed}</strong> to <strong>${state.currentWord}</strong>. Try chaining 2–3 fresh stamps with ★ Foil Letters!`;
  const seal = document.createElement('div');
  seal.className = 'grade-seal';
  seal.textContent = state.grade ?? 'A';
  hero.append(heroCopy, seal);
  card.appendChild(hero);

  const stats = document.createElement('div');
  stats.className = 'summary-stats';
  const items = [
    ['PRESSES (PAR ' + state.edition.parPresses + ')', `${state.pressesUsed} / ${PRESS_CONFIG.maxPresses}`],
    ['SLOTS GILDED', `${countGildedSlots(state.slotDepths)} / 5 ★`],
    ['BEST CHAIN', state.bestChain >= 2 ? `×${state.bestChain}` : '×1'],
    ['FINAL SCORE', state.score.toLocaleString('en-US')],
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
    const right = document.createElement('div');
    right.className = 'summary-step-right';
    if (step.pressIndex === 0) {
      const seedTag = document.createElement('span');
      seedTag.className = 'proof-tier';
      seedTag.textContent = 'SEED PLATE';
      right.appendChild(seedTag);
    } else {
      const tier = document.createElement('span');
      tier.className = 'proof-tier';
      tier.textContent = step.chainAfter >= 2 ? `${step.tier.label} · ×${step.chainAfter}` : step.tier.label;
      const pts = document.createElement('span');
      pts.className = 'proof-pts';
      pts.textContent = `+${step.points}`;
      right.append(tier, pts);
    }
    row.append(num, tiles, right);
    chainWrap.appendChild(row);
  }

  const rightCol = document.createElement('div');
  rightCol.className = 'summary-right-col';

  const shareCol = document.createElement('div');
  shareCol.className = 'share-card';
  const shareHead = document.createElement('div');
  shareHead.className = 'share-card-head';
  const pureSuffix = state.isPureProof ? ' · PURE' : '';
  shareHead.textContent = `OVERPRINT #${edNum} · ${state.rankTitle ?? 'PROOF'} (${state.pressesUsed}/${PRESS_CONFIG.maxPresses}${pureSuffix})`;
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
  const streakNum = progress.streak > 0 ? progress.streak : 1;
  shareFoot.textContent = `Slots: ${countGildedSlots(state.slotDepths)}/5 ★ · Streak: ${streakNum} · Score: ${state.score.toLocaleString('en-US')}`;
  shareCol.appendChild(shareFoot);

  const ledgerCard = document.createElement('div');
  ledgerCard.className = 'ledger-card';
  const ledgerRows = [
    ['Press Base', state.ledger.basePress],
    ['Foil & Chain', state.ledger.foilAndChain],
    ['Slot Gilding', state.ledger.gilding],
    ['Crisp / Burnish', state.ledger.burnishAndCrisp],
    ['Efficiency Bonus', state.ledger.efficiency],
  ];
  ledgerCard.innerHTML = ledgerRows
    .map(
      ([label, val]) =>
        `<div class="ledger-row"><span>${label}</span><strong>+${val}</strong></div>`,
    )
    .join('');

  rightCol.append(shareCol, ledgerCard);
  body.append(chainWrap, rightCol);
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

export function renderEditionsModal(modalRoot, currentId, progress, handlers) {
  modalRoot.replaceChildren();
  const card = document.createElement('div');
  card.className = 'modal-card modal-card-wide';
  const clearedCount = CURATED_EDITIONS.filter((ed) => progress.bestScores[ed.id]).length;

  card.appendChild(
    createModalHeader(
      `PRESS ARCHIVE · ${clearedCount} / ${CURATED_EDITIONS.length} GILDED · STREAK ${progress.streak} ★`,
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
    const best = progress.bestScores[ed.id];
    const pure = progress.pureEditions.includes(ed.id);
    btn.innerHTML = `
      <div class="edition-tile-top">
        <span>#${String(ed.id).padStart(2, '0')} · FOIL ${ed.foilLetters.join(' ')}</span>
        <span>${best ? `${pure ? '★ PURE ' : '★ '}${best}` : `PAR ${ed.parPresses}`}</span>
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
