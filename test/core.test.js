import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  startGame,
  movePlayer,
  jumpPlayer,
  fastFall,
  togglePause,
  updateGame,
  spawnWave,
  MAX_SPEED,
  MAX_LIVES,
  MAGNET_DURATION,
} from '../src/core.js';

function runningState(random = () => 0.5) {
  return startGame(createInitialState(random));
}

function crossingEntity(state, type, lane = state.lane) {
  state.entities = [{ id: 99, type, lane, z: 0.1, previousZ: 0.1, collected: false }];
  state.spawnIn = 100;
}

test('start sets a fresh running state', () => {
  const state = runningState();
  assert.equal(state.status, 'running');
  assert.equal(state.lane, 1);
  assert.equal(state.score, 0);
  assert.equal(state.mugs, 0);
  assert.equal(state.lives, 1);
  assert.equal(state.magnetRemaining, 0);
  assert.equal(state.entities.length, 0);
});

test('lane changes stay within the three lanes', () => {
  const state = runningState();
  assert.equal(movePlayer(state, -1), true);
  assert.equal(state.lane, 0);
  assert.equal(movePlayer(state, -1), false);
  assert.equal(state.lane, 0);
  movePlayer(state, 1);
  movePlayer(state, 1);
  assert.equal(state.lane, 2);
  assert.equal(movePlayer(state, 1), false);
});

test('jump and fast fall control the player height', () => {
  const state = runningState();
  state.spawnIn = 100;
  assert.equal(jumpPlayer(state), true);
  updateGame(state, 0.2);
  assert.ok(state.jumpHeight > 0);
  assert.equal(jumpPlayer(state), false);
  assert.equal(fastFall(state), true);
  assert.ok(state.jumpVelocity <= -14);
  updateGame(state, 1);
  assert.equal(state.jumpHeight, 0);
  assert.equal(state.jumpVelocity, 0);
});

test('pause freezes distance and entities', () => {
  const state = runningState();
  togglePause(state);
  const distance = state.distance;
  updateGame(state, 1);
  assert.equal(state.status, 'paused');
  assert.equal(state.distance, distance);
  togglePause(state);
  updateGame(state, 0.1);
  assert.ok(state.distance > distance);
});

test('collecting a mug increases mugs and score', () => {
  const state = runningState();
  crossingEntity(state, 'mug');
  updateGame(state, 0.02);
  assert.equal(state.mugs, 1);
  assert.equal(state.status, 'running');
  assert.ok(state.score >= 50);
  assert.equal(state.entities.length, 0);
  assert.ok(state.events.some((event) => event.type === 'collect'));
});

test('a grounded player collides with a barrel in the same lane', () => {
  const state = runningState();
  crossingEntity(state, 'barrel');
  updateGame(state, 0.02);
  assert.equal(state.status, 'gameover');
  assert.ok(state.events.some((event) => event.type === 'crash'));
});

test('a high jump clears a barrel', () => {
  const state = runningState();
  state.jumpHeight = 1.4;
  state.jumpVelocity = 0;
  crossingEntity(state, 'barrel');
  updateGame(state, 0.02);
  assert.equal(state.status, 'running');
});

test('a barrel in another lane does not collide', () => {
  const state = runningState();
  crossingEntity(state, 'barrel', state.lane === 0 ? 1 : 0);
  updateGame(state, 0.02);
  assert.equal(state.status, 'running');
});

test('double barrel waves always leave one safe lane', () => {
  const state = runningState(() => 0.1);
  state.distance = 200;
  spawnWave(state);
  const barrels = state.entities.filter((entity) => entity.type === 'barrel');
  const safeLanes = [0, 1, 2].filter((lane) => !barrels.some((entity) => entity.lane === lane));
  assert.equal(barrels.length, 2);
  assert.equal(safeLanes.length, 1);
  assert.ok(state.entities.filter((entity) => entity.type === 'mug').every((entity) => entity.lane === safeLanes[0]));
});

test('speed rises with distance but never exceeds the maximum', () => {
  const state = runningState();
  state.distance = 10000;
  state.spawnIn = 100;
  updateGame(state, 0.1);
  assert.equal(state.speed, MAX_SPEED);
});

test('large frame deltas are split into safe collision steps', () => {
  const state = runningState();
  crossingEntity(state, 'barrel');
  updateGame(state, 0.25);
  assert.equal(state.status, 'gameover');
});

test('special mugs grant lives up to three and then activate the magnet', () => {
  const state = runningState();
  crossingEntity(state, 'specialMug');
  updateGame(state, 0.02);
  assert.equal(state.lives, 2);
  assert.equal(state.mugs, 1);
  assert.ok(state.events.some((event) => event.type === 'life'));
  crossingEntity(state, 'specialMug');
  updateGame(state, 0.02);
  assert.equal(state.lives, MAX_LIVES);
  crossingEntity(state, 'specialMug');
  updateGame(state, 0.02);
  assert.equal(state.lives, MAX_LIVES);
  assert.ok(state.magnetRemaining > MAGNET_DURATION - 0.02);
  assert.ok(state.magnetRemaining <= MAGNET_DURATION);
  assert.equal(state.mugs, 3);
  assert.ok(state.events.some((event) => event.type === 'magnet'));
});

test('the magnet collects mugs on every lane at the player height', () => {
  const state = runningState();
  state.magnetRemaining = MAGNET_DURATION;
  state.entities = [0, 1, 2].map((lane) => ({ id: 100 + lane, type: 'mug', lane, z: 0.1, previousZ: 0.1, collected: false }));
  state.spawnIn = 100;
  updateGame(state, 0.02);
  assert.equal(state.mugs, 3);
  assert.equal(state.entities.length, 0);
});

test('the magnet does not collect mugs before they reach the player height', () => {
  const state = runningState();
  state.magnetRemaining = MAGNET_DURATION;
  crossingEntity(state, 'mug', state.lane === 0 ? 1 : 0);
  state.entities[0].z = 1;
  state.entities[0].previousZ = 1;
  updateGame(state, 0.02);
  assert.equal(state.mugs, 0);
  state.entities[0].z = 0.1;
  state.entities[0].previousZ = 0.1;
  updateGame(state, 0.02);
  assert.equal(state.mugs, 1);
});

test('the magnet never attracts barrels', () => {
  const state = runningState();
  state.magnetRemaining = MAGNET_DURATION;
  crossingEntity(state, 'barrel', state.lane === 0 ? 1 : 0);
  updateGame(state, 0.02);
  assert.equal(state.status, 'running');
  assert.equal(state.lives, 1);
  assert.equal(state.mugs, 0);
  assert.equal(state.entities.length, 1);
});

test('the magnet expires after five seconds and pauses with the game', () => {
  const state = runningState();
  state.magnetRemaining = MAGNET_DURATION;
  state.spawnIn = 100;
  state.specialIn = 100;
  togglePause(state);
  updateGame(state, 1);
  assert.equal(state.magnetRemaining, MAGNET_DURATION);
  togglePause(state);
  for (let index = 0; index < 20; index += 1) {
    updateGame(state, 0.25);
  }
  assert.equal(state.magnetRemaining, 0);
  assert.ok(state.events.some((event) => event.type === 'magnetEnd'));
});

test('a nonfatal collision costs one life and grants brief invulnerability', () => {
  const state = runningState();
  state.lives = 2;
  crossingEntity(state, 'barrel');
  updateGame(state, 0.02);
  assert.equal(state.status, 'running');
  assert.equal(state.lives, 1);
  assert.ok(state.invulnerableRemaining > 0);
  assert.equal(state.entities.length, 0);
  assert.ok(state.events.some((event) => event.type === 'lifeLost'));
  crossingEntity(state, 'barrel');
  updateGame(state, 0.02);
  assert.equal(state.lives, 1);
  assert.equal(state.status, 'running');
  state.invulnerableRemaining = 0;
  crossingEntity(state, 'barrel');
  updateGame(state, 0.02);
  assert.equal(state.lives, 0);
  assert.equal(state.status, 'gameover');
});

test('special mugs spawn on their own timer', () => {
  const state = runningState();
  state.spawnIn = 100;
  state.specialIn = 0;
  updateGame(state, 0.02);
  assert.equal(state.entities.filter((entity) => entity.type === 'specialMug').length, 1);
  assert.ok(state.specialIn > 0);
});
