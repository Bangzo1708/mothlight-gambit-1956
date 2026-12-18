// render.js — paints the duel into the DOM: card faces, HP bars, the
// telegraphed intent, status chips, banners and floating numbers.
// It reads duel state and never changes the rules.
"use strict";

const $ = (id) => document.getElementById(id);

function suitVars(card) {
  const suit = SUITS[card.suit];
  return "--suit:" + suit.color + ";--deep:" + suit.deep;
}

// The one big number on a card face: damage, block, or heal.
function headlineValue(card) {
  if (card.dmg) return { value: card.hits ? card.dmg + "×" + card.hits : card.dmg, label: "DAMAGE" };
  if (card.block) return { value: card.block, label: "BLOCK" };
  if (card.heal) return { value: card.heal, label: "HEAL" };
  return { value: "✦", label: "TRICK" };
}

function cardElement(card, options) {
  const opts = options || {};
  const suit = SUITS[card.suit];
  const head = headlineValue(card);
  const el = document.createElement("div");
  el.className = "card" + (opts.extraClass ? " " + opts.extraClass : "");
  el.setAttribute("style", suitVars(card));
  el.innerHTML =
    '<div class="cost" title="Wick cost">' + card.cost + "</div>" +
    '<div class="suit-band"><span class="suit-shape">' + suit.shape + "</span>" + suit.name + "</div>" +
    '<div class="card-name">' + card.name + "</div>" +
    '<div class="big-value">' + head.value + "<small>" + head.label + "</small></div>" +
    '<div class="card-text">' + card.text + "</div>" +
    (opts.counterTag ? '<div class="counter-tag">COUNTER +4</div>' : "") +
    (opts.keyHint ? '<div class="key-hint">key ' + opts.keyHint + "</div>" : "");
  return el;
}

function miniCardElement(card) {
  const suit = SUITS[card.suit];
  const head = headlineValue(card);
  const el = document.createElement("div");
  el.className = "mini-card";
  el.setAttribute("style", suitVars(card));
  el.innerHTML =
    '<div class="mini-cost">' + card.cost + "</div>" +
    '<div class="mini-band">' + suit.shape + "</div>" +
    '<div class="mini-name">' + card.name + "</div>" +
    '<div class="mini-value">' + head.value + "</div>";
  return el;
}

function statusChips(person, isQueen) {
  const chips = [];
  if (person.block > 0) chips.push('<span class="chip block">▣ BLOCK ' + person.block + "</span>");
  if (isQueen && person.burn > 0) chips.push('<span class="chip burn">▲ BURN ' + person.burn + "</span>");
  if (isQueen && person.weaken > 0) chips.push('<span class="chip">● WEAKENED −' + person.weaken + "</span>");
  if (isQueen && person.enraged) chips.push('<span class="chip rage">ENRAGED +2</span>');
  if (!isQueen && person.thorns > 0) chips.push('<span class="chip">✚ THORNS ' + person.thorns + "</span>");
  return chips.join("");
}

function intentText(intent) {
  const suit = SUITS[intent.suit];
  const shape = suit.shape;
  if (intent.type === "strike") return shape + " " + intent.label + " — " + intent.amount + " DAMAGE";
  if (intent.type === "charge") return shape + " CHARGING — next turn: PYRE DIVE 15!";
  if (intent.type === "guard") return shape + " " + intent.label + " — gains " + intent.amount + " Block";
  return shape + " " + intent.label + " — heals " + intent.amount;
}

function intentHint(intent) {
  const counter = SUITS[counterSuitFor(intent.suit)];
  return "Play " + counter.shape + " " + counter.name + " to COUNTER (+4). Snare or Block a charge!";
}

// Paint the whole table from duel state. onPlay(index) handles card clicks.
function renderDuel(duel, onPlay) {
  $("round-num").textContent = duel.round;
  $("score-num").textContent = duel.score;

  const q = duel.queen;
  const k = duel.keeper;
  $("queen-hp-fill").style.width = Math.max(0, (q.hp / q.maxHp) * 100) + "%";
  $("queen-hp-text").textContent = Math.max(0, q.hp) + " / " + q.maxHp;
  $("keeper-hp-fill").style.width = Math.max(0, (k.hp / k.maxHp) * 100) + "%";
  $("keeper-hp-text").textContent = Math.max(0, k.hp) + " / " + k.maxHp;
  $("queen-status").innerHTML = statusChips(q, true);
  $("keeper-status").innerHTML = statusChips(k, false);

  const intentBox = $("intent-box");
  if (duel.intent) {
    $("intent-main").textContent = intentText(duel.intent);
    $("intent-main").style.color = SUITS[duel.intent.suit].color;
    $("intent-hint").textContent = intentHint(duel.intent);
    intentBox.classList.toggle("charging", duel.intent.type === "charge" || duel.charged);
  }

  const queenHand = $("queen-hand");
  queenHand.innerHTML = "";
  duel.queenHand.forEach((card) => queenHand.appendChild(miniCardElement(card)));

  $("wicks-pips").innerHTML = [0, 1, 2, 3, 4]
    .slice(0, Math.max(WICKS_PER_TURN, duel.wicks))
    .map((i) => '<span class="wick-pip' + (i < duel.wicks ? "" : " spent") + '">▲</span>')
    .join("");
  $("deck-count").textContent = "deck " + duel.deck.length + " · discard " + duel.discard.length;

  const chain = duel.suitChain;
  $("resonance-text").textContent = chain.count >= 2
    ? SUITS[chain.suit].shape + " " + SUITS[chain.suit].name + " ×" + chain.count +
      " — next " + SUITS[chain.suit].name + " card +" + chain.count * 3 + "!"
    : chain.count === 1
      ? "one more " + SUITS[chain.suit].shape + " " + SUITS[chain.suit].name + " card = +3"
      : "play 2 cards of one suit";

  $("battle-log").innerHTML = duel.log.map((line) => "<div>" + line + "</div>").join("");

  const hand = $("player-hand");
  hand.innerHTML = "";
  duel.hand.forEach((card, index) => {
    const counters = duel.intent && suitCounters(card.suit, duel.intent.suit);
    const el = cardElement(card, {
      keyHint: index + 1,
      counterTag: counters,
      extraClass: (card.cost > duel.wicks ? "unaffordable " : "") + (counters ? "counters" : ""),
    });
    el.style.animationDelay = index * 70 + "ms";
    el.title = card.name + " — " + card.text;
    el.addEventListener("click", () => onPlay(index));
    hand.appendChild(el);
  });
}

function showBanner(text) {
  const banner = $("banner");
  banner.textContent = text;
  banner.classList.remove("pop");
  void banner.offsetWidth; // restart the pop animation
  banner.classList.add("pop");
}

function floatNumber(anchorId, text, good) {
  const anchor = $(anchorId);
  const stage = $("stage");
  const a = anchor.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "float-num" + (good ? " good" : "");
  el.textContent = text;
  el.style.left = a.left - s.left + a.width / 2 - 30 + "px";
  el.style.top = a.top - s.top + 30 + "px";
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function shakePortrait(id) {
  const el = $(id);
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

function scatterFireflies() {
  const box = $("fireflies");
  const rng = makeRng(20261218);
  for (let i = 0; i < 26; i++) {
    const fly = document.createElement("div");
    fly.className = "firefly";
    fly.style.left = rng() * 1240 + 10 + "px";
    fly.style.top = rng() * 660 + 20 + "px";
    fly.style.animationDelay = (rng() * 6) + "s";
    fly.style.animationDuration = 5 + rng() * 6 + "s";
    box.appendChild(fly);
  }
}

function suitLegendHtml() {
  return Object.values(SUITS)
    .map((suit) => '<span class="legend-chip" style="--suit:' + suit.color + '">' +
      suit.shape + " " + suit.name + " beats " + SUITS[suit.beats].shape + "</span>")
    .join("");
}
