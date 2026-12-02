// WordForge UI layer: renders the game state into the DOM and wires up
// mouse + keyboard input. All rules live in game.js.

function el(id) { return document.getElementById(id); }

function showScreen(name) {
  ["howto", "play", "end"].forEach(function (s) {
    el("screen-" + s).classList.toggle("hidden", s !== name);
  });
}

function renderAll() {
  showScreen(game.phase === "play" ? "play" : (game.phase === "howto" ? "howto" : "end"));
  renderHud();
  renderRack();
  renderSlot();
  renderForged();
}

function renderHud() {
  el("hud-round").textContent = (game.round + 1) + " / " + ROUND_TARGETS.length;
  el("hud-time").textContent = Math.max(0, game.timeLeft);
  el("timer-bar").style.width = (100 * Math.max(0, game.timeLeft) / ROUND_SECONDS) + "%";
  el("hud-score").textContent = game.score;
  el("hud-target").textContent = ROUND_TARGETS[game.round];
  var pct = Math.min(100, 100 * game.roundScore / ROUND_TARGETS[game.round]);
  el("target-bar").style.width = pct + "%";
}

function renderRack() {
  var rack = el("rack");
  rack.innerHTML = "";
  game.rack.forEach(function (tile, i) {
    var b = document.createElement("button");
    b.className = "tile" + (tile.gold ? " gold" : "") +
      (game.current.indexOf(i) !== -1 ? " used" : "");
    b.innerHTML = tile.letter + "<sub>" + LETTER_VALUES[tile.letter] + "</sub>";
    b.setAttribute("aria-label", "Letter " + tile.letter +
      (tile.gold ? ", golden, worth triple" : ""));
    b.addEventListener("click", function () { pickTile(i); });
    rack.appendChild(b);
  });
}

function renderSlot() {
  var slot = el("forge-slot");
  var scored = scoreCurrent();
  if (game.current.length === 0) {
    slot.innerHTML = '<span class="slot-placeholder">Click tiles or type to build a word&hellip;</span>';
    el("slot-score").textContent = "";
    return;
  }
  slot.innerHTML = "";
  game.current.forEach(function (idx) {
    var tile = game.rack[idx];
    var s = document.createElement("span");
    s.className = "slot-letter" + (tile.gold ? " gold" : "");
    s.textContent = tile.letter;
    slot.appendChild(s);
  });
  el("slot-score").textContent = scored.word.length >= MIN_WORD
    ? "= " + scored.total + " pts" + (scored.bonus > 1 ? " (x" + scored.bonus + ")" : "")
    : "";
}

function renderForged() {
  var list = el("forged-list");
  if (game.forged.length === 0) {
    list.innerHTML = '<span class="forged-empty">Nothing forged yet — the anvil is hot!</span>';
    return;
  }
  list.innerHTML = "";
  game.forged.slice().reverse().forEach(function (f) {
    var chip = document.createElement("span");
    chip.className = "word-chip" +
      (game.bestWord && f.word === game.bestWord.word && f.points === game.bestWord.points ? " best" : "");
    chip.innerHTML = f.word + " <b>" + f.points + "</b>";
    list.appendChild(chip);
  });
}

function setFeedback(text, kind) {
  var fb = el("feedback");
  fb.textContent = text;
  fb.className = "feedback " + (kind || "info");
}

function renderRoundEnd(passed) {
  showScreen("end");
  el("end-title").textContent = "Round " + (game.round + 1) + " complete!";
  el("end-subtitle").textContent = "Target beaten — the forge burns hotter. Round " +
    (game.round + 2) + " target: " + ROUND_TARGETS[game.round + 1] + " points.";
  fillEndStats();
  el("btn-again").textContent = "Start round " + (game.round + 2);
}

function renderGameEnd(passed) {
  showScreen("end");
  var won = passed && game.round === ROUND_TARGETS.length - 1;
  el("end-title").textContent = won ? "Master smith!" : "The forge cools…";
  el("end-subtitle").textContent = won
    ? "You beat every target. The anvil salutes you."
    : "Round " + (game.round + 1) + " target missed (" + game.roundScore +
      " / " + ROUND_TARGETS[game.round] + "). Stoke the fire and try again!";
  fillEndStats();
  el("btn-again").textContent = "Forge again";
}

function fillEndStats() {
  el("end-score").textContent = game.score;
  el("end-best").textContent = game.bestWord
    ? game.bestWord.word + " (" + game.bestWord.points + ")" : "—";
  el("end-count").textContent = game.forged.length;
  var rounds = el("end-rounds");
  rounds.innerHTML = "";
  game.roundResults.forEach(function (r) {
    var chip = document.createElement("span");
    chip.className = "round-chip " + (r.passed ? "pass" : "fail");
    chip.textContent = "R" + r.round + ": " + r.score + "/" + r.target;
    rounds.appendChild(chip);
  });
  var words = el("end-words");
  words.innerHTML = "";
  game.forged.forEach(function (f) {
    var chip = document.createElement("span");
    chip.className = "word-chip";
    chip.innerHTML = f.word + " <b>" + f.points + "</b>";
    words.appendChild(chip);
  });
}

function onKeyDown(e) {
  if (game.phase !== "play") return;
  if (e.key === "Enter") { submitWord(); }
  else if (e.key === "Backspace") { backspace(); e.preventDefault(); }
  else if (e.key === "Escape") { clearPicks(); }
  else if (e.key === " ") { shuffleRack(); e.preventDefault(); }
  else if (/^[a-zA-Z]$/.test(e.key)) { pickLetter(e.key.toUpperCase()); }
}

document.addEventListener("DOMContentLoaded", function () {
  el("btn-start").addEventListener("click", startGame);
  el("btn-forge").addEventListener("click", submitWord);
  el("btn-clear").addEventListener("click", clearPicks);
  el("btn-shuffle").addEventListener("click", shuffleRack);
  el("btn-again").addEventListener("click", function () {
    if (game.phase === "roundEnd") nextRound(); else startGame();
  });
  document.addEventListener("keydown", onKeyDown);
  showScreen("howto");
});
