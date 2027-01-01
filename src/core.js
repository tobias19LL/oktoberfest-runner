export const LANE_COUNT = 3;
export const MAX_SPEED = 30;
export const SPAWN_Z = 64;

const GRAVITY = 24;
const JUMP_VELOCITY = 9.2;
const BARREL_CLEARANCE = 1;
const DESPAWN_Z = -6;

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
    elapsed: 0,
    entities: [],
    events: [],
    spawnIn: 0.6,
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

function updateStep(state, dt) {
  state.elapsed += dt;
  state.distance += state.speed * dt;
  state.speed = Math.min(MAX_SPEED, 12 + state.distance * 0.015);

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

  for (const entity of state.entities) {
    entity.previousZ = entity.z;
    entity.z -= state.speed * dt;

    if (entity.previousZ > 0 && entity.z <= 0 && entity.lane === state.lane) {
      if (entity.type === 'mug') {
        entity.collected = true;
        state.mugs += 1;
        emit(state, 'collect');
      } else if (state.jumpHeight < BARREL_CLEARANCE) {
        entity.z = 0;
        state.status = 'gameover';
        emit(state, 'crash');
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
