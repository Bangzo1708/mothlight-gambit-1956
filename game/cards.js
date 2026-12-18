// cards.js — the four suits and every card in the lantern deck.
// Suits are told apart by shape AND colour, never by text alone:
//   Flame = amber triangle, Moon = violet circle,
//   Wing  = teal diamond,   Thorn = green cross.
// Counter wheel: Flame beats Wing, Wing beats Thorn,
//                Thorn beats Moon, Moon beats Flame.
"use strict";

const SUITS = {
  flame: { name: "FLAME", shape: "▲", color: "#ffb020", deep: "#7a3c00", beats: "wing" },
  moon:  { name: "MOON",  shape: "●", color: "#b78cff", deep: "#3d1e73", beats: "flame" },
  wing:  { name: "WING",  shape: "◆", color: "#2ee6c8", deep: "#04564a", beats: "thorn" },
  thorn: { name: "THORN", shape: "✚", color: "#7ee24a", deep: "#26590f", beats: "moon" },
};

// kind: attack | guard | trick.  dmg/block/heal/draw/burn/weaken/thorns/wick
// are read by duel.js; text is what the player sees on the card face.
const CARD_LIBRARY = [
  { id: "ember-jab",    suit: "flame", name: "Ember Jab",    cost: 1, kind: "attack", dmg: 6,
    text: "Deal 6 damage." },
  { id: "lantern-flare", suit: "flame", name: "Lantern Flare", cost: 2, kind: "attack", dmg: 9, burn: 3,
    text: "Deal 9 damage. Apply 3 Burn." },
  { id: "kindling",     suit: "flame", name: "Kindling",     cost: 0, kind: "trick", wick: 1, draw: 1,
    text: "Gain 1 Wick. Draw 1 card." },
  { id: "moonveil",     suit: "moon",  name: "Moonveil",     cost: 1, kind: "guard", block: 9,
    text: "Gain 9 Block." },
  { id: "crescent-mend", suit: "moon", name: "Crescent Mend", cost: 2, kind: "trick", heal: 8,
    text: "Heal 8 HP." },
  { id: "eclipse",      suit: "moon",  name: "Eclipse",      cost: 2, kind: "attack", dmg: 7, weaken: 5,
    text: "Deal 7 damage. Her next hit −5." },
  { id: "mothdart",     suit: "wing",  name: "Mothdart",     cost: 1, kind: "attack", dmg: 5, draw: 1,
    text: "Deal 5 damage. Draw 1 card." },
  { id: "gale-fan",     suit: "wing",  name: "Gale Fan",     cost: 1, kind: "attack", dmg: 4, block: 5,
    text: "Deal 4 damage. Gain 5 Block." },
  { id: "swarm-waltz",  suit: "wing",  name: "Swarm Waltz",  cost: 2, kind: "attack", dmg: 3, hits: 3,
    text: "Hit 3 times for 3 damage." },
  { id: "bramble-guard", suit: "thorn", name: "Bramble Guard", cost: 1, kind: "guard", block: 6, thorns: 4,
    text: "Gain 6 Block and 4 Thorns." },
  { id: "thorn-lash",   suit: "thorn", name: "Thorn Lash",   cost: 2, kind: "attack", dmg: 9, block: 4,
    text: "Deal 9 damage. Gain 4 Block." },
  { id: "root-snare",   suit: "thorn", name: "Root Snare",   cost: 1, kind: "trick", weaken: 7, block: 3,
    text: "Her next hit −7. Gain 3 Block." },
];

// The keeper's starting deck: 18 cards, two copies of the staples.
const STARTING_DECK = [
  "ember-jab", "ember-jab", "lantern-flare", "kindling",
  "moonveil", "moonveil", "crescent-mend", "eclipse",
  "mothdart", "mothdart", "gale-fan", "swarm-waltz",
  "bramble-guard", "bramble-guard", "thorn-lash", "root-snare",
  "ember-jab", "moonveil",
];

function cardById(id) {
  return CARD_LIBRARY.find((card) => card.id === id);
}

// Does suit `a` counter suit `b` on the wheel?
function suitCounters(a, b) {
  return SUITS[a] && SUITS[a].beats === b;
}

// Which suit counters `suit`? (Shown in the intent hint.)
function counterSuitFor(suit) {
  return Object.keys(SUITS).find((key) => SUITS[key].beats === suit);
}
