// WordForge core game logic: rack generation, scoring, rounds and the timer.
// The UI layer (ui.js) renders state and forwards input; everything here is
// pure logic plus the game state machine.

var LETTER_VALUES = {
  A:1,B:3,C:3,D:2,E:1,F:4,G:2,H:4,I:1,J:8,K:5,L:1,M:3,
  N:1,O:1,P:3,Q:10,R:1,S:1,T:1,U:1,V:4,W:4,X:8,Y:4,Z:10
};

// Weighted letter bag: vowels and common consonants appear often, rare
// letters rarely — but every rack is guaranteed at least two vowels.
var LETTER_BAG = (
  "AAAAAAAAAEEEEEEEEEEEEIIIIIIIIOOOOOOOUUUU" +
  "NNNNNNRRRRRRTTTTTTLLLLSSSSDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ"
).split("");

var ROUND_TARGETS = [60, 100, 150];
var ROUND_SECONDS = 90;
var RACK_SIZE = 7;
var MIN_WORD = 3;

var game = {
  phase: "howto",        // howto | play | roundEnd | gameEnd
  round: 0,              // 0-based
  score: 0,              // total across rounds
  roundScore: 0,
  timeLeft: ROUND_SECONDS,
  rack: [],              // [{letter, gold}]
  goldIndex: 0,
  current: [],           // indices into rack, in pick order
  forged: [],            // [{word, points}]
  roundResults: [],      // [{round, score, target, passed}]
  bestWord: null,        // {word, points}
  timerId: null
};

function randomLetter() {
  return LETTER_BAG[Math.floor(Math.random() * LETTER_BAG.length)];
}

function isVowel(letter) { return "AEIOU".indexOf(letter) !== -1; }

function makeRack() {
  var rack = [], vowels = 0, i, letter;
  for (i = 0; i < RACK_SIZE; i++) {
    letter = randomLetter();
    if (isVowel(letter)) vowels++;
    rack.push({ letter: letter, gold: false });
  }
  // Guarantee at least two vowels so a word is almost always forgeable.
  for (i = 0; vowels < 2 && i < RACK_SIZE; i++) {
    if (!isVowel(rack[i].letter)) {
      rack[i].letter = "AEIOU"[Math.floor(Math.random() * 5)];
      vowels++;
    }
  }
  return rack;
}

function moveGold() {
  var i;
  for (i = 0; i < game.rack.length; i++) game.rack[i].gold = false;
  game.goldIndex = Math.floor(Math.random() * game.rack.length);
  game.rack[game.goldIndex].gold = true;
}

function lengthBonus(len) {
  if (len >= 7) return 5;
  if (len === 6) return 3;
  if (len === 5) return 2;
  if (len === 4) return 1.5;
  return 1;
}

// Score the word currently picked: sum of letter values (gold counts 3x),
// times the length bonus. Returns {word, base, bonus, total}.
function scoreCurrent() {
  var word = "", base = 0, i, tile;
  for (i = 0; i < game.current.length; i++) {
    tile = game.rack[game.current[i]];
    word += tile.letter;
    base += LETTER_VALUES[tile.letter] * (tile.gold ? 3 : 1);
  }
  var bonus = lengthBonus(word.length);
  return { word: word, base: base, bonus: bonus, total: Math.round(base * bonus) };
}

function startGame() {
  game.score = 0;
  game.forged = [];
  game.roundResults = [];
  game.bestWord = null;
  startRound(0);
}

function startRound(round) {
  game.round = round;
  game.roundScore = 0;
  game.timeLeft = ROUND_SECONDS;
  game.rack = makeRack();
  game.current = [];
  moveGold();
  game.phase = "play";
  stopTimer();
  game.timerId = setInterval(tickTimer, 1000);
  renderAll();
  setFeedback("Round " + (round + 1) + " — target " + ROUND_TARGETS[round] + " points. Forge!", "info");
}

function stopTimer() {
  if (game.timerId) { clearInterval(game.timerId); game.timerId = null; }
}

function tickTimer() {
  if (game.phase !== "play") return;
  game.timeLeft--;
  renderHud();
  if (game.timeLeft <= 0) endRound();
}

function pickTile(index) {
  if (game.phase !== "play") return;
  var at = game.current.indexOf(index);
  if (at !== -1) { game.current.splice(at, 1); }       // click again = unpick
  else if (game.current.length < RACK_SIZE) { game.current.push(index); }
  renderSlot();
  renderRack();
}

function pickLetter(letter) {
  // Keyboard input: pick the first unpicked tile with this letter.
  var i;
  for (i = 0; i < game.rack.length; i++) {
    if (game.rack[i].letter === letter && game.current.indexOf(i) === -1) {
      pickTile(i); return true;
    }
  }
  return false;
}

function backspace() {
  if (game.phase !== "play") return;
  game.current.pop();
  renderSlot(); renderRack();
}

function clearPicks() {
  if (game.phase !== "play") return;
  game.current = [];
  renderSlot(); renderRack();
}

function shuffleRack() {
  if (game.phase !== "play") return;
  var i, j, tmp;
  for (i = game.rack.length - 1; i > 0; i--) {
    j = Math.floor(Math.random() * (i + 1));
    tmp = game.rack[i]; game.rack[i] = game.rack[j]; game.rack[j] = tmp;
  }
  game.current = [];
  renderRack(); renderSlot();
}

function submitWord() {
  if (game.phase !== "play") return;
  var scored = scoreCurrent();
  if (scored.word.length < MIN_WORD) {
    setFeedback("Words need at least " + MIN_WORD + " letters.", "bad"); return;
  }
  if (!isValidWord(scored.word.toLowerCase())) {
    setFeedback('"' + scored.word + '" is not in the dictionary.', "bad"); return;
  }
  game.roundScore += scored.total;
  game.score += scored.total;
  game.forged.push({ word: scored.word, points: scored.total });
  if (!game.bestWord || scored.total > game.bestWord.points) {
    game.bestWord = { word: scored.word, points: scored.total };
  }
  // Replace used tiles with fresh letters, then move the gold.
  var used = game.current.slice(), i;
  for (i = 0; i < used.length; i++) {
    game.rack[used[i]] = { letter: randomLetter(), gold: false };
  }
  game.current = [];
  moveGold();
  setFeedback(scored.word + " forged for " + scored.total + " points!", "good");
  renderAll();
}

function endRound() {
  stopTimer();
  var target = ROUND_TARGETS[game.round];
  var passed = game.roundScore >= target;
  game.roundResults.push({
    round: game.round + 1, score: game.roundScore, target: target, passed: passed
  });
  if (passed && game.round < ROUND_TARGETS.length - 1) {
    game.phase = "roundEnd";
    renderRoundEnd(passed);
  } else {
    game.phase = "gameEnd";
    renderGameEnd(passed);
  }
}

function nextRound() {
  if (game.phase === "roundEnd") startRound(game.round + 1);
}
