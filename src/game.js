import {
  createInitialState,
  startGame as resetGame,
  movePlayer,
  jumpPlayer,
  fastFall,
  togglePause,
  updateGame,
  MAX_LIVES,
  MAGNET_DURATION,
} from './core.js';
import { Renderer } from './renderer.js';
import { AudioEngine } from './audio.js';

const canvas = document.querySelector('#game-canvas');
const scoreElement = document.querySelector('#score');
const mugsElement = document.querySelector('#mugs');
const livesElement = document.querySelector('#lives');
const magnetStatus = document.querySelector('#magnet-status');
const magnetTime = document.querySelector('#magnet-time');
const distanceElement = document.querySelector('#distance');
const highscoreElement = document.querySelector('#highscore');
const finalScoreElement = document.querySelector('#final-score');
const finalMugsElement = document.querySelector('#final-mugs');
const finalDistanceElement = document.querySelector('#final-distance');
const newRecordElement = document.querySelector('#new-record');
const statusLive = document.querySelector('#status-live');
const pauseButton = document.querySelector('#pause-button');
const soundButton = document.querySelector('#sound-button');
const soundIcon = document.querySelector('#sound-icon');
const soundLabel = document.querySelector('#sound-label');
const screens = {
  ready: document.querySelector('#start-screen'),
  paused: document.querySelector('#pause-screen'),
  gameover: document.querySelector('#game-over-screen'),
};

function readStorage(key, fallback) {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

const renderer = new Renderer(canvas);
const audio = new AudioEngine();
let state = createInitialState();
let previousTime = performance.now();
let endHandled = false;
let pointerStart = null;
let highScore = Math.max(0, Number.parseInt(readStorage('wiesn-rush-highscore', '0'), 10) || 0);
let soundEnabled = readStorage('wiesn-rush-sound', 'true') !== 'false';
audio.setEnabled(soundEnabled);

function formatNumber(value) {
  return Math.floor(value).toLocaleString('de-DE');
}

function showScreen(name) {
  for (const [screenName, element] of Object.entries(screens)) {
    element.hidden = screenName !== name;
  }
}

function updateSoundButton() {
  soundIcon.textContent = soundEnabled ? '♪' : '×';
  soundLabel.textContent = soundEnabled ? 'Sound an' : 'Sound aus';
  soundButton.setAttribute('aria-pressed', String(soundEnabled));
  soundButton.setAttribute('aria-label', soundEnabled ? 'Sound ausschalten' : 'Sound einschalten');
}

function updateHud() {
  scoreElement.textContent = formatNumber(state.score);
  mugsElement.textContent = formatNumber(state.mugs);
  const lives = Math.max(0, Math.min(MAX_LIVES, state.lives));
  livesElement.textContent = '♥'.repeat(lives) + '♡'.repeat(MAX_LIVES - lives);
  livesElement.setAttribute('aria-label', `${lives} von ${MAX_LIVES} Leben`);
  const magnetActive = state.magnetRemaining > 0;
  magnetStatus.hidden = !magnetActive;
  if (magnetActive) {
    magnetTime.textContent = `${state.magnetRemaining.toFixed(1).replace('.', ',')} s`;
  }
  distanceElement.textContent = `${formatNumber(state.distance)} m`;
  highscoreElement.textContent = formatNumber(highScore);
  const canPause = state.status === 'running' || state.status === 'paused';
  pauseButton.disabled = !canPause;
  pauseButton.setAttribute('aria-label', state.status === 'paused' ? 'Spiel fortsetzen' : 'Spiel pausieren');
  pauseButton.lastElementChild.textContent = state.status === 'paused' ? 'Weiter' : 'Pause';
}

function handleEvents() {
  const events = state.events.splice(0, state.events.length);
  for (const event of events) {
    if (event.type === 'start') {
      audio.play('start');
      audio.startMusic().catch(() => {});
    } else if (event.type === 'life') {
      audio.play('life');
      statusLive.textContent = `Extraleben! Du hast jetzt ${state.lives} von ${MAX_LIVES} Leben.`;
    } else if (event.type === 'magnet') {
      audio.play('magnet');
      statusLive.textContent = `Magnet aktiviert! ${MAGNET_DURATION} Sekunden Maßkrüge auf allen Spuren sammeln.`;
    } else if (event.type === 'magnetEnd') {
      statusLive.textContent = 'Der Magnet ist abgelaufen.';
    } else if (event.type === 'lifeLost') {
      audio.play('lifeLost');
      statusLive.textContent = `Leben verloren. Du hast noch ${state.lives} von ${MAX_LIVES} Leben.`;
    } else if (['collect', 'jump', 'crash', 'move'].includes(event.type)) {
      audio.play(event.type);
    }
  }
}

function beginRun() {
  state = resetGame(state);
  renderer.reset();
  endHandled = false;
  pointerStart = null;
  previousTime = performance.now();
  showScreen(null);
  newRecordElement.hidden = true;
  statusLive.textContent = 'Das Rennen hat begonnen.';
  updateHud();
  canvas.focus({ preventScroll: true });
}

function pauseRun() {
  if (!togglePause(state)) {
    return;
  }
  if (state.status === 'paused') {
    showScreen('paused');
    audio.stopMusic();
    statusLive.textContent = 'Spiel pausiert.';
  } else {
    showScreen(null);
    audio.startMusic().catch(() => {});
    statusLive.textContent = 'Spiel fortgesetzt.';
    canvas.focus({ preventScroll: true });
  }
  handleEvents();
  updateHud();
}

function endRun() {
  if (endHandled) {
    return;
  }
  endHandled = true;
  audio.stopMusic();
  const isRecord = state.score > highScore;
  if (isRecord) {
    highScore = state.score;
    writeStorage('wiesn-rush-highscore', String(highScore));
  }
  finalScoreElement.textContent = formatNumber(state.score);
  finalMugsElement.textContent = formatNumber(state.mugs);
  finalDistanceElement.textContent = `${formatNumber(state.distance)} m`;
  newRecordElement.hidden = !isRecord;
  showScreen('gameover');
  statusLive.textContent = `Rennen beendet. ${formatNumber(state.score)} Punkte und ${formatNumber(state.mugs)} Maßkrüge.`;
  updateHud();
}

function frame(now) {
  const dt = Math.min((now - previousTime) / 1000, 0.1);
  previousTime = now;
  if (state.status === 'running') {
    updateGame(state, dt);
  }
  handleEvents();
  if (state.status === 'gameover') {
    endRun();
  }
  renderer.render(state, dt);
  updateHud();
  window.requestAnimationFrame(frame);
}

document.querySelector('#start-button').addEventListener('click', beginRun);
document.querySelector('#restart-button').addEventListener('click', beginRun);
document.querySelector('#resume-button').addEventListener('click', pauseRun);
pauseButton.addEventListener('click', pauseRun);
soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  audio.setEnabled(soundEnabled);
  writeStorage('wiesn-rush-sound', String(soundEnabled));
  updateSoundButton();
  if (soundEnabled && state.status === 'running') {
    audio.startMusic().catch(() => {});
    audio.play('move');
  }
});

window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLButtonElement && ['Space', 'Enter'].includes(event.code)) {
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === 'Enter' && ['ready', 'gameover'].includes(state.status)) {
    beginRun();
    return;
  }
  if (event.code === 'Space' && state.status === 'ready') {
    beginRun();
    return;
  }
  if (['Escape', 'KeyP'].includes(event.code)) {
    pauseRun();
    return;
  }
  if (state.status !== 'running') {
    return;
  }
  if (event.repeat && ['ArrowUp', 'KeyW', 'Space'].includes(event.code)) {
    return;
  }
  if (['ArrowLeft', 'KeyA'].includes(event.code)) {
    movePlayer(state, -1);
  } else if (['ArrowRight', 'KeyD'].includes(event.code)) {
    movePlayer(state, 1);
  } else if (['ArrowUp', 'KeyW', 'Space'].includes(event.code)) {
    jumpPlayer(state);
  } else if (['ArrowDown', 'KeyS'].includes(event.code)) {
    fastFall(state);
  } else {
    return;
  }
  handleEvents();
});

canvas.addEventListener('pointerdown', (event) => {
  if (state.status !== 'running') {
    return;
  }
  pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointerup', (event) => {
  if (!pointerStart || pointerStart.id !== event.pointerId || state.status !== 'running') {
    return;
  }
  const deltaX = event.clientX - pointerStart.x;
  const deltaY = event.clientY - pointerStart.y;
  pointerStart = null;
  if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 28) {
    return;
  }
  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    movePlayer(state, Math.sign(deltaX));
  } else if (deltaY < 0) {
    jumpPlayer(state);
  } else {
    fastFall(state);
  }
  handleEvents();
});

canvas.addEventListener('pointercancel', () => {
  pointerStart = null;
});

window.addEventListener('resize', () => renderer.resize());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.status === 'running') {
    pauseRun();
  }
});

updateSoundButton();
updateHud();
window.requestAnimationFrame(frame);
