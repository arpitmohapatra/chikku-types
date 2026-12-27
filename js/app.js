// Screen wiring, persistence, audio, and vehicle animation for Chikku Car Typing.
const STORAGE_KEY = 'chikkuCarTyping.progress';

const state = {
  progress: loadProgress(),
  currentLevelIndex: 0,
  currentDrillIndex: 0,
  engine: null,
  brakeTimeout: null,
};

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* corrupted storage, fall through to defaults */ }
  return { playerName: '', unlockedIndex: 0, bestScores: {}, completedAll: false, muted: false };
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
}

// ---------- Audio (synthesized, no asset files) ----------
let audioCtx = null;
function tone(freq, duration, type = 'sine', gain = 0.05) {
  if (state.progress.muted) return;
  audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.value = gain;
  osc.connect(amp).connect(audioCtx.destination);
  osc.start();
  amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
  osc.stop(audioCtx.currentTime + duration);
}
const sfx = {
  key: () => tone(880, 0.04, 'square', 0.02),
  error: () => tone(140, 0.18, 'sawtooth', 0.06),
  drillDone: () => { tone(523, 0.12); setTimeout(() => tone(659, 0.12), 120); setTimeout(() => tone(784, 0.2), 240); },
  transform: () => [90, 130, 110, 180, 240, 200, 330, 440].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'sawtooth', 0.04), i * 110)),
  fanfare: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.35), i * 150)); },
};

// ---------- Confetti ----------
const confettiCanvas = document.getElementById('confetti-canvas');
const confettiCtx = confettiCanvas.getContext('2d');
const CONFETTI_COLORS = ['#ff7a3d', '#ffd54a', '#34b357', '#4fa8ff', '#ff5c8d'];
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function launchConfetti(count = 100, durationMs = 2000) {
  if (prefersReducedMotion) return; // celebration is decorative, not state-bearing — skip it outright
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
  confettiCanvas.classList.remove('hidden');
  const particles = Array.from({ length: count }, () => ({
    x: Math.random() * confettiCanvas.width,
    y: -20 - Math.random() * confettiCanvas.height * 0.3,
    w: 5 + Math.random() * 5,
    h: 8 + Math.random() * 8,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    vy: 2 + Math.random() * 3,
    vx: -1.5 + Math.random() * 3,
    rotation: Math.random() * 360,
    vr: -8 + Math.random() * 16,
  }));
  const start = performance.now();
  function frame(now) {
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    let anyOnScreen = false;
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vr;
      if (p.y < confettiCanvas.height + 20) anyOnScreen = true;
      confettiCtx.save();
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate((p.rotation * Math.PI) / 180);
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      confettiCtx.restore();
    }
    if (anyOnScreen && now - start < durationMs) {
      requestAnimationFrame(frame);
    } else {
      confettiCanvas.classList.add('hidden');
    }
  }
  requestAnimationFrame(frame);
}

// ---------- Virtual keyboard (lesson intro + live in-game hint) ----------
function buildKeyboard(container) {
  container.innerHTML = '';
  const map = new Map();
  KEYBOARD_ROWS.forEach(row => {
    const rowEl = document.createElement('div');
    rowEl.className = 'keyboard-row';
    row.forEach(label => {
      const keyEl = document.createElement('div');
      keyEl.className = 'vkey' + (label === 'Space' ? ' spacebar' : label === 'Enter' ? ' wide' : '');
      keyEl.textContent = KEY_DISPLAY[label] || label;
      const char = charFromKeyLabel(label);
      if (char !== null) {
        map.set(char, keyEl);
        const finger = FINGER_LABELS[char];
        if (finger) keyEl.className += ` finger-${finger.split(' ')[1]}`;
      }
      rowEl.appendChild(keyEl);
    });
    container.appendChild(rowEl);
  });
  return map;
}

// Lights up the keys and moves the drawn hands (js/hands.js) onto them.
function setActiveKeys(map, handsCtrl, chars, rememberKey) {
  map.forEach(el => el.classList.remove('active'));
  chars.forEach(c => { const el = map.get(c); if (el) el.classList.add('active'); });
  handsCtrl.show(chars);
  if (rememberKey) state[rememberKey] = chars;
}

const gameKeyboardMap = buildKeyboard(document.getElementById('game-keyboard'));
const gameHands = createHands(document.getElementById('game-keyboard'), gameKeyboardMap);
const introKeyboardMap = buildKeyboard(document.getElementById('intro-keyboard'));
const introHands = createHands(document.getElementById('intro-keyboard'), introKeyboardMap);
window.addEventListener('resize', () => {
  gameHands.show(state.gameActiveChars || [], false);
  introHands.show(state.introActiveChars || [], false);
});

// Before a lesson, the hands press each new key in turn so the player can copy the movement.
function stopDemo() {
  clearInterval(state.demoTimer);
}
function startDemo(chars) {
  stopDemo();
  let i = 0;
  const step = () => {
    const char = chars[i % chars.length];
    setActiveKeys(introKeyboardMap, introHands, [char], 'introActiveChars');
    document.getElementById('intro-coach').textContent = coachText(char);
    i += 1;
  };
  step();
  if (chars.length > 1) state.demoTimer = setInterval(step, 1500);
}

// ---------- Screen management ----------
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
  document.getElementById(`screen-${name}`).classList.add('active');
}
function showOverlay(id) { document.getElementById(id).classList.remove('hidden'); }
function hideOverlay(id) { document.getElementById(id).classList.add('hidden'); }

// ---------- Start screen ----------
const nameInput = document.getElementById('player-name');
document.getElementById('start-btn').addEventListener('click', () => {
  const name = nameInput.value.trim();
  state.progress.playerName = name || 'Champion';
  saveProgress();
  enterLevelSelect();
});
document.getElementById('mute-toggle').addEventListener('click', (e) => {
  state.progress.muted = !state.progress.muted;
  e.currentTarget.innerHTML = state.progress.muted ? ICONS.volumeOff : ICONS.volumeOn;
  e.currentTarget.setAttribute('aria-label', state.progress.muted ? 'Unmute sound' : 'Mute sound');
  saveProgress();
});

function enterLevelSelect() {
  document.getElementById('greeting').textContent = `Pilot ${state.progress.playerName}, pick a level:`;
  renderLevelSelect();
  showScreen('levels');
}

// ---------- Robots (js/transformers.js) ----------
// The car turns apart and the robot's pieces fly together. Replacing the markup replays it.
function showMorph(containerId, bot, stage) {
  const car = `<img class="morph-car" src="${svgUrl(vehicleSvg(bot))}" alt="">`;
  document.getElementById(containerId).innerHTML = stage
    ? car + robotSvg(bot, stage)
    : `<img class="morph-arrive" src="${svgUrl(vehicleSvg(bot))}" alt="${BOTS[bot].name}">`;
  if (stage) sfx.transform();
}

function renderHangar() {
  const hangar = document.getElementById('hangar');
  hangar.innerHTML = '';
  BOTS.forEach(({ name }, bot) => {
    const stage = earnedStage(bot, state.progress.unlockedIndex);
    const known = stage !== null;
    const card = document.createElement('button');
    card.className = 'bot-card' + (known ? '' : ' unknown');
    card.disabled = !known;
    const art = stage ? robotSvg(bot, stage) : vehicleSvg(bot);
    card.innerHTML = `<img src="${svgUrl(art)}" alt="">
      <strong>${known ? name : '???'}</strong>
      <span>${known ? FORMS[stage] : 'Pass a review'}</span>`;
    if (known) card.addEventListener('click', () => {
      document.getElementById('hangar-title').textContent = `${name}: ${FORMS[stage]}`;
      showOverlay('overlay-hangar');
      showMorph('hangar-morph', bot, stage);
    });
    hangar.appendChild(card);
  });
}
document.getElementById('hangar-close').addEventListener('click', () => hideOverlay('overlay-hangar'));

function renderLevelSelect() {
  renderHangar();
  const grid = document.getElementById('level-grid');
  grid.innerHTML = '';
  LEVELS.forEach((level, i) => {
    const locked = i > state.progress.unlockedIndex;
    const best = state.progress.bestScores[level.id];
    const card = document.createElement('button');
    const next = i === state.progress.unlockedIndex && !best;
    card.className = 'level-card' + (locked ? ' locked' : '') + (next ? ' next' : '') + (level.isFinal ? ' final' : '');
    card.disabled = locked;
    card.innerHTML = `
      <span class="level-num">${level.isFinal ? ICONS.bot : i + 1}</span>
      <span class="level-title">${level.title}</span>
      <span class="level-keys">${level.keys.map(k => `<kbd>${k}</kbd>`).join(' ')}</span>
      ${best ? `<span class="level-best">Best: ${best.wpm} WPM · ${best.accuracy}%</span>` : ''}
      ${next ? '<span class="level-next">Play next</span>' : ''}
      ${locked ? `<span class="level-lock">${ICONS.lock}</span>` : ''}
    `;
    if (!locked) card.addEventListener('click', () => enterLessonIntro(i));
    grid.appendChild(card);
  });
}

document.getElementById('back-to-levels').addEventListener('click', () => {
  document.removeEventListener('keydown', onKeyDown);
  renderLevelSelect();
  showScreen('levels');
});

// ---------- Lesson intro / tutorial screen ----------
function enterLessonIntro(levelIndex) {
  state.pendingLevelIndex = levelIndex;
  const level = LEVELS[levelIndex];
  const newChars = level.keys.map(charFromKeyLabel).filter(c => c !== null);
  document.getElementById('intro-title').textContent = level.title;
  document.getElementById('intro-message').textContent = newChars.length
    ? "New keys for this lesson — get your fingers ready:"
    : "No new keys this time — let's review everything you've learned so far!";
  document.getElementById('intro-finger-tips').innerHTML = newChars
    .map(c => `<li class="finger-${(FINGER_LABELS[c] || '').split(' ')[1]}"><kbd>${displayChar(c)}</kbd>${FINGER_LABELS[c] || ''}</li>`)
    .join('');
  const reward = rewardFor(levelIndex);
  document.getElementById('intro-reward').textContent =
    `Finish to unlock: ${BOTS[reward.bot].name} ${FORMS[reward.stage]}` + (reward.newBot ? ' + a new robot!' : '');
  showScreen('lesson-intro'); // must run before layout — hands measure key positions via getBoundingClientRect
  document.getElementById('intro-coach').textContent = '';
  if (newChars.length) startDemo(newChars);
  else { stopDemo(); setActiveKeys(introKeyboardMap, introHands, [], 'introActiveChars'); }
}

document.getElementById('intro-start-btn').addEventListener('click', () => {
  stopDemo();
  beginDrills(state.pendingLevelIndex);
});
document.getElementById('intro-back-to-levels').addEventListener('click', () => {
  stopDemo();
  renderLevelSelect();
  showScreen('levels');
});

// ---------- Game screen ----------
const promptEl = document.getElementById('prompt-text');
const vehicleEl = document.getElementById('vehicle');
const roadEl = document.querySelector('.road');
const keyFeedbackEl = document.getElementById('key-feedback');
const statLevel = document.getElementById('stat-level');
const statWpm = document.getElementById('stat-wpm');
const statAccuracy = document.getElementById('stat-accuracy');

const FINISH_MARGIN_PX = 43; // stops the car with its nose on the finish line

// translateX(%) is relative to the vehicle's OWN width, not the road, so it
// under/overshoots the road — compute the real pixel travel distance instead.
function updateVehiclePosition(progress) {
  state.currentProgress = progress;
  const travel = Math.max(0, roadEl.clientWidth - vehicleEl.offsetWidth - FINISH_MARGIN_PX);
  const x = travel * progress;
  vehicleEl.style.setProperty('--car-x', `${x}px`);
}
window.addEventListener('resize', () => updateVehiclePosition(state.currentProgress || 0));

function displayChar(char) {
  if (char === ' ') return '␣';
  if (char === '\n') return '⏎';
  return char;
}

// The coach line under the prompt: which key comes next, and which finger presses it.
function showCoach(nextChar, wrongChar) {
  if (nextChar === undefined) return;
  const wrong = wrongChar ? `Oops, that was ${displayChar(wrongChar)}. ` : '';
  keyFeedbackEl.textContent = wrong + coachText(nextChar);
  keyFeedbackEl.classList.remove('incorrect', 'pop');
  if (!wrongChar) return;
  void keyFeedbackEl.offsetWidth; // restart the pop animation
  keyFeedbackEl.classList.add('incorrect', 'pop');
}

function beginDrills(levelIndex) {
  state.currentLevelIndex = levelIndex;
  state.currentDrillIndex = 0;
  showScreen('game');
  const { bot, stage } = rewardFor(levelIndex);
  document.getElementById('vehicle-car').src = svgUrl(vehicleSvg(bot));
  document.getElementById('vehicle-robot').src = svgUrl(robotSvg(bot, stage));
  loadDrill();
  document.addEventListener('keydown', onKeyDown);
}

function loadDrill() {
  const level = LEVELS[state.currentLevelIndex];
  const text = level.drills[state.currentDrillIndex];
  state.engine = new TypingEngine(text, {
    onProgress: renderProgress,
    onError: renderError,
    onComplete: onDrillComplete,
  });
  statLevel.textContent = `${level.title} — Drill ${state.currentDrillIndex + 1}/${level.drills.length}`;
  statWpm.textContent = '0 WPM';
  statAccuracy.textContent = '100%';
  updateVehiclePosition(0);
  vehicleEl.classList.remove('brake');
  showCoach(text[0]);
  renderPromptChars(text, 0);
  setActiveKeys(gameKeyboardMap, gameHands, text.length ? [text[0]] : [], 'gameActiveChars');
}

function renderPromptChars(text, currentIndex) {
  promptEl.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (let i = 0; i < text.length; i++) {
    const span = document.createElement('span');
    span.textContent = displayChar(text[i]);
    span.className = i < currentIndex ? 'char correct' : i === currentIndex ? 'char current' : 'char pending';
    if (text[i] === ' ') span.classList.add('char-space');
    if (text[i] === '\n') span.classList.add('char-newline');
    frag.appendChild(span);
    if (text[i] === ' ') frag.appendChild(document.createElement('wbr'));
  }
  promptEl.appendChild(frag);
}

function renderProgress(stats) {
  renderPromptChars(state.engine.targetText, stats.index);
  updateVehiclePosition(stats.progress);
  statWpm.textContent = `${stats.wpm} WPM`;
  statAccuracy.textContent = `${stats.accuracy}%`;
  const nextChar = state.engine.targetText[stats.index];
  showCoach(nextChar);
  setActiveKeys(gameKeyboardMap, gameHands, nextChar !== undefined ? [nextChar] : [], 'gameActiveChars');
  sfx.key();
}

function renderError(stats) {
  statAccuracy.textContent = `${stats.accuracy}%`;
  vehicleEl.classList.add('brake');
  const current = promptEl.querySelector('.char.current');
  if (current) {
    current.classList.add('mistyped');
    setTimeout(() => current.classList.remove('mistyped'), 200);
  }
  clearTimeout(state.brakeTimeout);
  state.brakeTimeout = setTimeout(() => vehicleEl.classList.remove('brake'), 250);
  showCoach(state.engine.targetText[state.engine.index], stats.lastChar);
  setActiveKeys(gameKeyboardMap, gameHands, [state.engine.targetText[state.engine.index]], 'gameActiveChars');
  sfx.error();
}

function onKeyDown(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return; // leave browser/OS shortcuts (reload, zoom...) alone
  if (e.key === 'Enter') {
    e.preventDefault();
    state.engine.handleChar('\n');
    return;
  }
  if (e.key === 'Backspace' || e.key === 'Tab' || e.key.startsWith('Arrow')) return;
  if (e.key.length !== 1) return; // ignore Shift/Control/Alt/Meta/CapsLock/etc — e.key already reflects shifted char
  e.preventDefault();
  state.engine.handleChar(e.key);
}

function onDrillComplete(stats) {
  document.removeEventListener('keydown', onKeyDown);
  sfx.drillDone();
  launchConfetti(50, 1200);
  document.getElementById('drill-stats').innerHTML = `
    <p>WPM: <strong>${stats.wpm}</strong></p>
    <p>Accuracy: <strong>${stats.accuracy}%</strong></p>
  `;
  const level = LEVELS[state.currentLevelIndex];
  const isLastDrillInLevel = state.currentDrillIndex === level.drills.length - 1;
  document.getElementById('next-drill-btn').textContent = isLastDrillInLevel ? 'Finish Level' : 'Next Drill';
  showOverlay('overlay-drill-complete');

  if (isLastDrillInLevel) {
    level.lastStats = stats;
  }
}

document.getElementById('next-drill-btn').addEventListener('click', () => {
  hideOverlay('overlay-drill-complete');
  const level = LEVELS[state.currentLevelIndex];
  const isLastDrillInLevel = state.currentDrillIndex === level.drills.length - 1;
  if (!isLastDrillInLevel) {
    state.currentDrillIndex += 1;
    loadDrill();
    document.addEventListener('keydown', onKeyDown);
    return;
  }
  completeLevel();
});

function completeLevel() {
  const level = LEVELS[state.currentLevelIndex];
  const stats = level.lastStats;
  const firstTime = state.currentLevelIndex >= state.progress.unlockedIndex;
  const prevBest = state.progress.bestScores[level.id];
  if (!prevBest || stats.wpm > prevBest.wpm) {
    state.progress.bestScores[level.id] = { wpm: stats.wpm, accuracy: stats.accuracy };
  }
  state.progress.unlockedIndex = Math.max(state.progress.unlockedIndex, state.currentLevelIndex + 1);
  saveProgress();

  if (state.currentLevelIndex === LEVELS.length - 1) {
    triggerFinalCongrats();
    return;
  }

  document.getElementById('level-complete-stats').innerHTML = `
    <p>WPM: <strong>${stats.wpm}</strong></p>
    <p>Accuracy: <strong>${stats.accuracy}%</strong></p>
  `;
  launchConfetti(140, 2200);
  showOverlay('overlay-level-complete');
  const { bot, stage, newBot } = rewardFor(state.currentLevelIndex);
  state.arrivingBot = firstTime ? newBot : null;
  document.getElementById('level-complete-heading').textContent = 'Transform!';
  document.getElementById('morph-caption').textContent = `${BOTS[bot].name} unlocked: ${FORMS[stage]}`;
  document.getElementById('next-level-btn').textContent = state.arrivingBot === null ? 'Next Level' : 'Who is that?';
  showMorph('morph', bot, stage);
}

document.getElementById('next-level-btn').addEventListener('click', (e) => {
  // After a review, the first press introduces the robot that just joined.
  if (e.detail > 1) return; // the second half of a double-click must not skip the new robot
  const bot = state.arrivingBot;
  if (bot !== null && bot !== undefined) {
    state.arrivingBot = null;
    document.getElementById('level-complete-heading').textContent = 'New Robot!';
    document.getElementById('morph-caption').textContent = `${BOTS[bot].name} joins your team!`;
    e.currentTarget.textContent = 'Next Level';
    showMorph('morph', bot, 0);
    sfx.fanfare();
    launchConfetti(180, 2600);
    return;
  }
  hideOverlay('overlay-level-complete');
  const nextIndex = state.currentLevelIndex + 1;
  if (nextIndex < LEVELS.length && nextIndex <= state.progress.unlockedIndex) {
    enterLessonIntro(nextIndex);
  } else {
    renderLevelSelect();
    showScreen('levels');
  }
});
document.getElementById('level-complete-to-levels').addEventListener('click', () => {
  hideOverlay('overlay-level-complete');
  renderLevelSelect();
  showScreen('levels');
});

// ---------- Final transformation + congrats ----------
function triggerFinalCongrats() {
  state.progress.completedAll = true;
  saveProgress();
  vehicleEl.classList.add('transforming');
  sfx.fanfare();
  launchConfetti(220, 3200);
  setTimeout(() => {
    vehicleEl.classList.add('is-robot');
    document.getElementById('congrats-name').textContent = state.progress.playerName;
    document.getElementById('congrats-recap').innerHTML = LEVELS.map(level => `
      <li>
        <strong>${level.title}</strong>
        <span class="recap-text">"${level.drills[level.drills.length - 1]}"</span>
      </li>
    `).join('');
    showOverlay('overlay-congrats');
    const { bot, stage } = rewardFor(LEVELS.length - 1);
    showMorph('congrats-bot', bot, stage);
    launchConfetti(220, 3200);
  }, 900);
}

document.getElementById('congrats-restart-btn').addEventListener('click', () => {
  hideOverlay('overlay-congrats');
  vehicleEl.classList.remove('is-robot', 'transforming');
  renderLevelSelect();
  showScreen('levels');
});

// ---------- Boot ----------
(function init() {
  const muteBtn = document.getElementById('mute-toggle');
  muteBtn.innerHTML = state.progress.muted ? ICONS.volumeOff : ICONS.volumeOn;
  muteBtn.setAttribute('aria-label', state.progress.muted ? 'Unmute sound' : 'Mute sound');
  if (state.progress.playerName) {
    nameInput.value = state.progress.playerName;
  }
  document.getElementById('hero-car').src = svgUrl(vehicleSvg(0));
  showScreen('start');
})();
