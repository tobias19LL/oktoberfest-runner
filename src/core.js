export const LANE_COUNT = 3;
export const MAX_SPEED = 30;
export const MAX_LIVES = 3;
export const MAGNET_DURATION = 5;
export const SPAWN_Z = 64;

const GRAVITY = 24;
const JUMP_VELOCITY = 9.2;
const BARREL_CLEARANCE = 1;
const DESPAWN_Z = -6;
const SPECIAL_FIRST_SPAWN = 8;
const SPECIAL_SPAWN_INTERVAL = 20;
const INVULNERABILITY_DURATION = 1.5;

function emit(state, type) {
  state.events.push({ type });
  if (state.events.length > 24) {
    state.events.shift();
  }
}

function randomLane(state) {
  return Math.min(LANE_COUNT - 1, Math.floor(state.random() * LANE_COUNT));
}

function addEntity(state, type, lane, z) {
  state.entities.push({
    id: state.nextId++,
    type,
    lane,
    z,
    previousZ: z,
    collected: false,
  });
}

function addMugLine(state, lane, count = 3) {
  for (let index = 0; index < count; index += 1) {
    addEntity(state, 'mug', lane, SPAWN_Z - 12 + index * 4);
  }
}

export function createInitialState(random = Math.random) {
  return {
    status: 'ready',
    lane: 1,
    jumpHeight: 0,
    jumpVelocity: 0,
    distance: 0,
    speed: 12,
    score: 0,
    mugs: 0,
    lives: 1,
    magnetRemaining: 0,
    invulnerableRemaining: 0,
    elapsed: 0,
    entities: [],
    events: [],
    spawnIn: 0.6,
    specialIn: SPECIAL_FIRST_SPAWN,
    nextId: 1,
    random,
  };
}

export function startGame(state) {
  const fresh = createInitialState(state.random);
  fresh.status = 'running';
  emit(fresh, 'start');
  return fresh;
}

export function movePlayer(state, direction) {
  if (state.status !== 'running' || ![-1, 1].includes(direction)) {
    return false;
  }
  const nextLane = Math.max(0, Math.min(LANE_COUNT - 1, state.lane + direction));
  if (nextLane === state.lane) {
    return false;
  }
  state.lane = nextLane;
  emit(state, 'move');
  return true;
}

export function jumpPlayer(state) {
  if (state.status !== 'running' || state.jumpHeight > 0 || state.jumpVelocity > 0) {
    return false;
  }
  state.jumpVelocity = JUMP_VELOCITY;
  emit(state, 'jump');
  return true;
}

export function fastFall(state) {
  if (state.status !== 'running' || state.jumpHeight <= 0) {
    return false;
  }
  state.jumpVelocity = Math.min(state.jumpVelocity, -14);
  return true;
}

export function togglePause(state) {
  if (state.status === 'running') {
    state.status = 'paused';
    emit(state, 'pause');
    return true;
  }
  if (state.status === 'paused') {
    state.status = 'running';
    emit(state, 'resume');
    return true;
  }
  return false;
}

export function spawnWave(state) {
  const roll = state.random();
  const allowDouble = state.distance >= 120;

  if (allowDouble && roll < 0.3) {
    const safeLane = randomLane(state);
    for (let lane = 0; lane < LANE_COUNT; lane += 1) {
      if (lane !== safeLane) {
        addEntity(state, 'barrel', lane, SPAWN_Z);
      }
    }
    addMugLine(state, safeLane);
    return;
  }

  const lane = randomLane(state);
  if (roll < 0.8) {
    addMugLine(state, lane);
    addEntity(state, 'barrel', lane, SPAWN_Z);
    return;
  }

  addMugLine(state, lane, 5);
}

function collectMug(state, entity) {
  entity.collected = true;
  state.mugs += 1;
  if (entity.type !== 'specialMug') {
    emit(state, 'collect');
  } else if (state.lives < MAX_LIVES) {
    state.lives += 1;
    emit(state, 'life');
  } else {
    state.magnetRemaining = MAGNET_DURATION;
    emit(state, 'magnet');
  }
}

function hitBarrel(state, entity) {
  state.lives = Math.max(0, state.lives - 1);
  if (state.lives === 0) {
    entity.z = 0;
    state.status = 'gameover';
    emit(state, 'crash');
    return;
  }
  entity.collected = true;
  state.invulnerableRemaining = INVULNERABILITY_DURATION;
  emit(state, 'lifeLost');
}

function updateStep(state, dt) {
  state.elapsed += dt;
  state.distance += state.speed * dt;
  state.speed = Math.min(MAX_SPEED, 12 + state.distance * 0.015);
  if (state.magnetRemaining > 0) {
    state.magnetRemaining = Math.max(0, state.magnetRemaining - dt);
    if (state.magnetRemaining < 0.000001) {
      state.magnetRemaining = 0;
      emit(state, 'magnetEnd');
    }
  }
  state.invulnerableRemaining = Math.max(0, state.invulnerableRemaining - dt);

  if (state.jumpHeight > 0 || state.jumpVelocity > 0) {
    state.jumpVelocity -= GRAVITY * dt;
    state.jumpHeight += state.jumpVelocity * dt;
    if (state.jumpHeight <= 0) {
      state.jumpHeight = 0;
      state.jumpVelocity = 0;
      emit(state, 'land');
    }
  }

  state.spawnIn -= dt;
  if (state.spawnIn <= 0) {
    spawnWave(state);
    state.spawnIn = Math.max(0.62, Math.min(1.6, 20 / state.speed));
  }
  state.specialIn -= dt;
  if (state.specialIn <= 0) {
    addEntity(state, 'specialMug', randomLane(state), SPAWN_Z);
    state.specialIn = SPECIAL_SPAWN_INTERVAL;
  }

  for (const entity of state.entities) {
    entity.previousZ = entity.z;
    entity.z -= state.speed * dt;
    const crossing = entity.previousZ > 0 && entity.z <= 0;
    const mug = entity.type === 'mug' || entity.type === 'specialMug';
    const magnetized = mug && state.magnetRemaining > 0;
    if (!crossing || (!magnetized && entity.lane !== state.lane)) {
      continue;
    }
    if (mug) {
      collectMug(state, entity);
    } else if (entity.type === 'barrel' && entity.lane === state.lane && state.jumpHeight < BARREL_CLEARANCE && state.invulnerableRemaining <= 0) {
      hitBarrel(state, entity);
      if (state.status === 'gameover') {
        break;
      }
    }
  }

  state.entities = state.entities.filter((entity) => !entity.collected && entity.z > DESPAWN_Z);
  state.score = Math.floor(state.distance * 4) + state.mugs * 50;
}

export function updateGame(state, dt) {
  if (state.status !== 'running' || dt <= 0) {
    return state;
  }

  let remaining = Math.min(dt, 0.25);
  while (remaining > 0 && state.status === 'running') {
    const step = Math.min(remaining, 1 / 60);
    updateStep(state, step);
    remaining -= step;
  }
  return state;
}
