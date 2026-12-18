// main.js — boot, screens (title / duel / victory / defeat), mouse and
// keyboard input, and the showcase table states used for screenshots:
//   #title  #battle  #win  #lose
"use strict";

let duel = null;
let screen = "title"; // title | duel | win | lose

function startDuel(seed) {
  duel = newDuel(seed);
  screen = "duel";
  $("overlay").classList.remove("show");
  showBanner("ROUND 1 — READ HER INTENT");
  renderDuel(duel, onPlayCard);
  Sound.deal();
}

function onPlayCard(index) {
  if (screen !== "duel" || !duel || duel.over) return;
  ensureAudio();
  const card = duel.hand[index];
  if (!card) return;
  if (card.cost > duel.wicks) {
    showBanner("NOT ENOUGH WICKS ▲");
    return;
  }
  const event = playCard(duel, index);
  if (!event) return;
  Sound.play();
  if (event.countered) { Sound.counter(); showBanner("COUNTER! +4"); }
  else if (event.resonance) showBanner("RESONANCE +" + event.resonance + "!");
  if (event.damage > 0) {
    Sound.hit();
    shakePortrait("queen-portrait");
    floatNumber("queen-portrait", "−" + event.damage, false);
  }
  if (card.heal) { Sound.heal(); floatNumber("keeper-portrait", "+" + card.heal, true); }
  if (card.block) Sound.guard();
  renderDuel(duel, onPlayCard);
  if (duel.over) setTimeout(() => showEndScreen(duel.over), 650);
}

function onEndTurn() {
  if (screen !== "duel" || !duel || duel.over) return;
  ensureAudio();
  const event = endTurn(duel);
  if (!event) return;
  if (event.intent.type === "charge") { Sound.charge(); showBanner("SHE IS CHARGING…"); }
  if (event.queenDamage > 0) {
    Sound.hurt();
    shakePortrait("keeper-portrait");
    floatNumber("keeper-portrait", "−" + event.queenDamage, false);
  }
  if (event.burned > 0) floatNumber("queen-portrait", "▲ −" + event.burned, false);
  if (!duel.over && event.intent.type !== "charge") {
    showBanner("ROUND " + duel.round + " — YOUR MOVE");
  }
  renderDuel(duel, onPlayCard);
  Sound.deal();
  if (duel.over) setTimeout(() => showEndScreen(duel.over), 650);
}

function overlayFanCards() {
  const fan = $("overlay-cards");
  fan.innerHTML = "";
  ["lantern-flare", "moonveil", "swarm-waltz"].forEach((id, i) => {
    const el = cardElement(cardById(id), {});
    el.style.animationDelay = i * 120 + "ms";
    fan.appendChild(el);
  });
}

function showTitle() {
  screen = "title";
  duel = newDuel(7);
  renderDuel(duel, onPlayCard);
  $("overlay-kicker").textContent = "A LANTERN CARD DUEL";
  const title = $("overlay-title");
  title.innerHTML = "MOTHLIGHT<br>GAMBIT";
  title.classList.remove("lost");
  $("overlay-text").innerHTML =
    "The <b>Moth Queen</b> wants your lantern dark. Her next move is always " +
    "<b>telegraphed</b> — counter her suit for <b>+4</b>, chain one suit for " +
    "<b>Resonance</b>, stack <b>Burn</b>, and snare her <b>Pyre Dive</b> before it lands.";
  $("suit-legend").innerHTML = suitLegendHtml();
  $("overlay-button").textContent = "LIGHT THE LANTERN ▸";
  overlayFanCards();
  $("overlay").classList.add("show");
}

function showEndScreen(result) {
  screen = result;
  const title = $("overlay-title");
  if (result === "win") {
    Sound.win();
    $("overlay-kicker").textContent = "VICTORY — THE LANTERN BURNS ON";
    title.innerHTML = "DAWN<br>BREAKS";
    title.classList.remove("lost");
    $("overlay-text").innerHTML =
      "The Moth Queen folds her great wings and bows to the light. " +
      "You finished with <b>" + Math.max(0, duel.keeper.hp) + " HP</b> in <b>" +
      duel.round + " rounds</b> — final score <b>" + duel.score + "</b>.";
    scatterMoths();
  } else {
    Sound.lose();
    $("overlay-kicker").textContent = "DEFEAT — THE QUEEN KEEPS THE DARK";
    title.innerHTML = "THE LIGHT<br>DIES";
    title.classList.add("lost");
    $("overlay-text").innerHTML =
      "Your lantern gutters out beneath her wings after <b>" + duel.round +
      " rounds</b> — score <b>" + duel.score + "</b>. " +
      "Counter her suit, keep Block up, and snare the Pyre Dive.";
  }
  $("suit-legend").innerHTML = suitLegendHtml();
  $("overlay-button").textContent = "PLAY AGAIN ▸";
  overlayFanCards();
  $("overlay").classList.add("show");
}

function scatterMoths() {
  const stage = $("stage");
  const rng = makeRng(99);
  const shapes = ["◆", "▲", "●", "✚"];
  const colors = ["#ffb020", "#2ee6c8", "#b78cff", "#7ee24a"];
  for (let i = 0; i < 34; i++) {
    const moth = document.createElement("div");
    moth.className = "confetti-moth";
    moth.textContent = shapes[i % shapes.length];
    moth.style.color = colors[i % colors.length];
    moth.style.left = rng() * 1220 + 20 + "px";
    moth.style.top = "-30px";
    moth.style.animationDelay = rng() * 0.9 + "s";
    stage.appendChild(moth);
    setTimeout(() => moth.remove(), 3800);
  }
}

// A fixed mid-duel table for the cover screenshot: round 4, she is
// charging a Pyre Dive, Burn is ticking, Resonance is live, and two
// Flame cards in hand glow with COUNTER tags.
function showcaseBattle() {
  duel = newDuel(4242);
  screen = "duel";
  duel.round = 4;
  duel.score = 640;
  duel.queen.hp = 17;
  duel.queen.burn = 3;
  duel.queen.enraged = true;
  duel.keeper.hp = 24;
  duel.keeper.block = 5;
  duel.wicks = 2;
  duel.charged = false;
  duel.intent = { type: "charge", suit: "wing", amount: 0, label: "CHARGING PYRE DIVE" };
  duel.hand = ["lantern-flare", "ember-jab", "moonveil", "mothdart", "bramble-guard"].map(cardById);
  duel.queenHand = ["thorn-lash", "eclipse", "gale-fan", "moonveil"].map(cardById);
  duel.suitChain = { suit: "flame", count: 2 };
  duel.log = [
    "Ember Jab hits for 10. COUNTER +4!",
    "Burn sears the Queen for 3.",
    "The Queen ENRAGES — her strikes hit +2 harder!",
    "She climbs into the dark, wings gathering fire…",
  ];
  $("overlay").classList.remove("show");
  showBanner("COUNTER HER CHARGE!");
  renderDuel(duel, onPlayCard);
}

function showcaseEnd(result) {
  duel = newDuel(4242);
  duel.round = result === "win" ? 7 : 6;
  duel.score = result === "win" ? 1480 : 720;
  duel.queen.hp = result === "win" ? 0 : 14;
  duel.keeper.hp = result === "win" ? 18 : 0;
  duel.hand = ["ember-jab", "moonveil", "mothdart", "gale-fan", "root-snare"].map(cardById);
  renderDuel(duel, onPlayCard);
  showEndScreen(result);
}

function boot() {
  scatterFireflies();
  $("end-turn").addEventListener("click", onEndTurn);
  $("overlay-button").addEventListener("click", () => { ensureAudio(); startDuel(); });
  document.addEventListener("keydown", (event) => {
    if (event.key >= "1" && event.key <= "5") onPlayCard(Number(event.key) - 1);
    else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (screen === "duel") onEndTurn();
      else { ensureAudio(); startDuel(); }
    } else if (event.key === "r" || event.key === "R") {
      ensureAudio();
      startDuel();
    } else if (event.key === "h" || event.key === "H") {
      // Help: back to the title screen, where the suit wheel is spelled
      // out. The duel in progress is abandoned, like pressing R.
      showTitle();
    }
  });

  const hash = window.location.hash.replace("#", "");
  if (hash === "battle") showcaseBattle();
  else if (hash === "win") showcaseEnd("win");
  else if (hash === "lose") showcaseEnd("lose");
  else showTitle();
}

document.addEventListener("DOMContentLoaded", boot);
