// duel.js — the rules of the duel: turns, Wicks, Block, Burn, Thorns,
// the counter wheel, same-suit Resonance, and the Moth Queen's telegraphed
// intent. Rendering lives in render.js; this file only moves numbers.
"use strict";

// Small seeded RNG so a duel (and the showcase table) is reproducible.
function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const KEEPER_MAX_HP = 32;
const QUEEN_MAX_HP = 38;
const HAND_SIZE = 5;
const WICKS_PER_TURN = 3;

function newDuel(seed) {
  const rng = makeRng(seed || (Date.now() % 100000));
  const deck = STARTING_DECK.map(cardById);
  shuffle(deck, rng);
  const duel = {
    rng,
    round: 1,
    score: 0,
    keeper: { hp: KEEPER_MAX_HP, maxHp: KEEPER_MAX_HP, block: 0, thorns: 0 },
    queen: { hp: QUEEN_MAX_HP, maxHp: QUEEN_MAX_HP, block: 0, burn: 0, weaken: 0, enraged: false },
    wicks: WICKS_PER_TURN,
    deck,
    hand: [],
    discard: [],
    queenHand: [],
    intent: null,
    charged: false,
    suitChain: { suit: null, count: 0 },
    log: [],
    over: null, // "win" | "lose"
    lastPlayed: null,
  };
  drawCards(duel, HAND_SIZE);
  rollQueenHand(duel);
  chooseIntent(duel);
  logLine(duel, "The Queen circles your lantern. Read her intent, then counter it.");
  return duel;
}

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function logLine(duel, text) {
  duel.log.push(text);
  if (duel.log.length > 4) duel.log.shift();
}

function drawCards(duel, count) {
  for (let i = 0; i < count; i++) {
    if (duel.deck.length === 0) {
      duel.deck = shuffle(duel.discard.splice(0), duel.rng);
      if (duel.deck.length === 0) return;
    }
    duel.hand.push(duel.deck.pop());
  }
}

// The Queen's visible hand: the cards she might play next, face up so the
// player can plan. Her intent is drawn from this hand.
function rollQueenHand(duel) {
  const pool = ["ember-jab", "moonveil", "mothdart", "bramble-guard", "eclipse", "thorn-lash", "gale-fan", "swarm-waltz"];
  duel.queenHand = [];
  for (let i = 0; i < 4; i++) {
    duel.queenHand.push(cardById(pool[Math.floor(duel.rng() * pool.length)]));
  }
}

// Her intent is always telegraphed one turn ahead: what she will do, with
// which suit, and how hard. Charging makes the next strike huge — snare it.
function chooseIntent(duel) {
  const q = duel.queen;
  const rage = q.enraged ? 2 : 0;
  if (duel.charged) {
    duel.intent = { type: "strike", suit: "flame", amount: 15 + rage, label: "PYRE DIVE" };
    return;
  }
  const roll = duel.rng();
  const suitKeys = Object.keys(SUITS);
  const suit = suitKeys[Math.floor(duel.rng() * suitKeys.length)];
  if (q.hp < q.maxHp * 0.45 && roll < 0.22) {
    duel.intent = { type: "mend", suit: "moon", amount: 6, label: "DRINK THE DARK" };
  } else if (roll < 0.42) {
    duel.intent = { type: "charge", suit: "wing", amount: 0, label: "CHARGING PYRE DIVE" };
  } else if (roll < 0.62) {
    duel.intent = { type: "guard", suit, amount: 8, label: "SILK VEIL" };
  } else {
    duel.intent = { type: "strike", suit, amount: 7 + Math.floor(duel.round / 3) + rage, label: "WING SLASH" };
  }
}

// Play hand[index]. Returns an event describing what happened, for render.
function playCard(duel, index) {
  if (duel.over) return null;
  const card = duel.hand[index];
  if (!card || card.cost > duel.wicks) return null;
  duel.hand.splice(index, 1);
  duel.discard.push(card);
  duel.wicks -= card.cost;
  duel.lastPlayed = card;

  // Resonance: chaining one suit makes each next card of it stronger.
  if (duel.suitChain.suit === card.suit) duel.suitChain.count += 1;
  else duel.suitChain = { suit: card.suit, count: 1 };
  const resonance = duel.suitChain.count >= 2 ? (duel.suitChain.count - 1) * 3 : 0;

  // Counter: a suit that beats her intent suit hits / guards harder.
  const countered = duel.intent && suitCounters(card.suit, duel.intent.suit);
  const bonus = resonance + (countered ? 4 : 0);

  const event = { card, countered, resonance, damage: 0, blocked: 0 };
  const q = duel.queen;
  const k = duel.keeper;

  if (card.dmg) {
    const hits = card.hits || 1;
    for (let h = 0; h < hits; h++) {
      let amount = card.dmg + (h === 0 ? bonus : 0);
      const absorbed = Math.min(q.block, amount);
      q.block -= absorbed;
      amount -= absorbed;
      q.hp -= amount;
      event.damage += amount;
      event.blocked += absorbed;
    }
  }
  if (card.block) k.block += card.block + (card.kind === "guard" ? bonus : 0);
  if (card.heal) k.hp = Math.min(k.maxHp, k.hp + card.heal + resonance);
  if (card.burn) q.burn += card.burn;
  if (card.weaken) q.weaken += card.weaken;
  if (card.thorns) k.thorns += card.thorns;
  if (card.wick) duel.wicks += card.wick;
  if (card.draw) drawCards(duel, card.draw);

  duel.score += event.damage * 10 + (countered ? 50 : 0) + resonance * 15;
  const notes = [];
  if (countered) notes.push("COUNTER +4!");
  if (resonance) notes.push("RESONANCE +" + resonance + "!");
  logLine(duel, card.name + (event.damage ? " hits for " + event.damage + "." : " played.") +
    (notes.length ? " " + notes.join(" ") : ""));

  if (!q.enraged && q.hp > 0 && q.hp <= q.maxHp / 2) {
    q.enraged = true;
    logLine(duel, "The Queen ENRAGES — her strikes hit +2 harder!");
  }
  if (q.hp <= 0) finishDuel(duel, "win");
  return event;
}

// End the keeper's turn: Burn ticks, then the Queen acts on her intent.
function endTurn(duel) {
  if (duel.over) return null;
  const q = duel.queen;
  const k = duel.keeper;
  const event = { queenDamage: 0, thornDamage: 0, burned: 0, intent: duel.intent };

  if (q.burn > 0) {
    event.burned = q.burn;
    q.hp -= q.burn;
    q.burn = Math.max(0, q.burn - 1);
    duel.score += event.burned * 10;
    logLine(duel, "Burn sears the Queen for " + event.burned + ".");
    if (q.hp <= 0) { finishDuel(duel, "win"); return event; }
  }

  const intent = duel.intent;
  if (intent.type === "strike") {
    let amount = Math.max(0, intent.amount - q.weaken);
    const absorbed = Math.min(k.block, amount);
    k.block -= absorbed;
    amount -= absorbed;
    k.hp -= amount;
    event.queenDamage = amount;
    duel.charged = false;
    logLine(duel, "Her " + intent.label + " lands for " + amount +
      (absorbed ? " (" + absorbed + " blocked)" : "") + ".");
    if (k.thorns > 0 && amount > 0) {
      event.thornDamage = k.thorns;
      q.hp -= k.thorns;
      logLine(duel, "Brambles rake her back for " + k.thorns + ".");
    }
  } else if (intent.type === "charge") {
    duel.charged = true;
    logLine(duel, "She climbs into the dark, wings gathering fire…");
  } else if (intent.type === "guard") {
    q.block += intent.amount;
    logLine(duel, "Silk veil: she gains " + intent.amount + " Block.");
  } else if (intent.type === "mend") {
    q.hp = Math.min(q.maxHp, q.hp + intent.amount);
    logLine(duel, "She drinks the dark and heals " + intent.amount + ".");
  }
  q.weaken = 0;
  k.thorns = 0;

  if (q.hp <= 0) { finishDuel(duel, "win"); return event; }
  if (k.hp <= 0) { finishDuel(duel, "lose"); return event; }

  duel.round += 1;
  duel.wicks = WICKS_PER_TURN;
  duel.suitChain = { suit: null, count: 0 };
  k.block = 0;
  drawCards(duel, Math.max(0, HAND_SIZE - duel.hand.length));
  rollQueenHand(duel);
  chooseIntent(duel);
  return event;
}

function finishDuel(duel, result) {
  duel.over = result;
  if (result === "win") duel.score += 500 + duel.keeper.hp * 20;
  logLine(duel, result === "win"
    ? "The Moth Queen folds her wings. The lantern burns on."
    : "Your lantern gutters out in the dark.");
}
