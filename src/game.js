export const directions = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

export const members = ['ibai', 'irati', 'lur', 'aitor'];
const followerCount = members.length - 1;
const activeNotice = (member) => `active${member[0].toUpperCase()}${member.slice(1)}`;

export function defineLevel({ id, rows, quiz = null, theme = id, time = 180 }) {
  const tiles = rows.join('');
  const width = rows[0]?.length;
  const locations = (tile) => Array.from(tiles, (value, index) => value === tile ? index : -1)
    .filter((index) => index !== -1);
  if (!width || rows.some((row) => row.length !== width) || /[^#.@*CPGMLEQSF]/.test(tiles)) {
    throw new Error(`Invalid map geometry: ${id}`);
  }
  const [start] = locations('@');
  const plates = locations('P');
  const crates = locations('C');
  if (['@', 'M', 'L', 'E'].some((tile) => locations(tile).length !== 1)
      || locations('Q').length !== Number(Boolean(quiz))
      || Boolean(locations('G').length) !== Boolean(plates.length)
      || plates.length !== crates.length) {
    throw new Error(`Invalid map objectives: ${id}`);
  }
  return {
    id, theme, time, width, height: rows.length, start, plates, crates, quiz,
    tiles: tiles.replace(/[@C]/g, '.'),
  };
}

export function newGame(levels, index = 0, banked = 0) {
  const level = levels[index];
  return {
    index, banked, position: level.start, leader: members[0], crates: level.crates,
    facing: 'down', trail: Array(followerCount + 1).fill(level.start), dug: [],
    stars: [], markRead: false, lantern: false, crossed: false, pending: null,
    finished: false, timedOut: false, stuck: false, notice: 'findLantern',
  };
}

export function gatesOpen(level, state) {
  return level.plates.every((plate) => state.crates.includes(plate));
}

export function totalStars(state) {
  return state.banked + state.stars.length;
}

export function neighbor(level, position, direction) {
  const [dx, dy] = directions[direction];
  const x = position % level.width + dx;
  const y = Math.floor(position / level.width) + dy;
  return x >= 0 && x < level.width && y >= 0 && y < level.height ? y * level.width + x : null;
}

// Searches walking routes and crate pushes (any member may lead, crossings can be answered).
// Returns whether the exit can still be reached with the lantern, and every tile the family can stand on.
function explore(level, state) {
  const order = (crates) => [...crates].sort((a, b) => a - b);
  const first = { position: state.position, crates: order(state.crates), lantern: state.lantern };
  const keyOf = ({ position, crates, lantern }) => `${position}|${crates}|${Number(lantern)}`;
  const seen = new Set([keyOf(first)]);
  const tiles = new Set([state.position]);
  const queue = [first];
  let finishable = false;
  for (let next = 0; next < queue.length; next += 1) {
    const current = queue[next];
    const open = level.plates.every((plate) => current.crates.includes(plate));
    for (const direction of Object.keys(directions)) {
      const target = neighbor(level, current.position, direction);
      const tile = level.tiles[target];
      if (!tile || tile === '#' || (tile === 'G' && !open)) continue;
      if (tile === 'E') {
        finishable ||= current.lantern;
        continue;
      }
      let { crates } = current;
      if (crates.includes(target)) {
        const beyond = neighbor(level, target, direction);
        if (!['.', 'P'].includes(level.tiles[beyond]) || crates.includes(beyond)) continue;
        crates = order(crates.map((crate) => crate === target ? beyond : crate));
      }
      const after = { position: target, crates, lantern: current.lantern || tile === 'L' };
      const key = keyOf(after);
      if (seen.has(key)) continue;
      seen.add(key);
      tiles.add(target);
      queue.push(after);
    }
  }
  return { finishable, tiles };
}

export const canFinish = (level, state) => explore(level, state).finishable;
export const reachableTiles = (level, state) => explore(level, state).tiles;

// Irati reads a trail mark automatically whenever she leads the family onto it.
function readMark(level, state) {
  if (state.leader !== 'irati' || level.tiles[state.position] !== 'M') return state;
  return { ...state, markRead: true, notice: 'levelClue' };
}

// Followers walk in the leader's footsteps; the extra entry lets the last follower animate its step.
function stepTo(state, position, changes) {
  return { ...state, ...changes, position, trail: [state.position, ...state.trail].slice(0, followerCount + 1) };
}

export function play(levels, state, action) {
  if (state.finished) return state;
  const level = levels[state.index];
  const tell = (notice) => ({ ...state, notice });
  // When the maze clock runs out, only restarting the maze is allowed.
  if (action.type === 'timeUp') return { ...state, pending: null, timedOut: true, notice: 'timeUp' };
  if ((state.timedOut || state.stuck) && action.type !== 'restart') return state;
  if (state.pending !== null) {
    if (action.type === 'dismissQuiz') return { ...state, pending: null, notice: 'crossingWaiting' };
    if (action.type !== 'answer') return state;
    if (!level.quiz.choices.includes(action.choice)) throw new Error(`Unknown crossing choice: ${action.choice}`);
    return action.choice === level.quiz.correct
      ? stepTo(state, state.pending, { pending: null, crossed: true, notice: 'crossingPassed' })
      : { ...state, pending: null, notice: 'wrongAnswer' };
  }

  switch (action.type) {
    case 'restart':
      return { ...newGame(levels, state.index, state.banked), notice: 'restarted' };
    case 'switch': {
      const leader = members[(members.indexOf(state.leader) + 1) % members.length];
      return readMark(level, { ...state, leader, notice: activeNotice(leader) });
    }
    case 'choose':
      if (!members.includes(action.member)) throw new Error(`Unknown family member: ${action.member}`);
      return readMark(level, { ...state, leader: action.member, notice: activeNotice(action.member) });
    case 'hint':
      return tell(state.lantern ? 'findExit' : 'levelHint');
    case 'move': {
      const moved = { ...move(levels, level, state, action.direction), facing: action.direction };
      return moved.position === state.position || moved.index !== state.index ? moved : readMark(level, moved);
    }
    default:
      throw new Error(`Unknown game action: ${action.type}`);
  }
}

function move(levels, level, state, direction) {
  const tell = (notice) => ({ ...state, notice });
  const target = neighbor(level, state.position, direction);
  const tile = level.tiles[target];
  if (!tile || tile === '#') return tell('blocked');
  if (tile === 'G' && !gatesOpen(level, state)) return tell('gateClosed');
  if (tile === 'Q' && !state.crossed) return { ...state, pending: target };
  if (tile === 'F') {
    return state.leader === 'lur' ? stepTo(state, target, { notice: 'fenceHopped' }) : tell('needLur');
  }
  if (tile === 'S' && !state.dug.includes(target)) {
    if (state.leader !== 'aitor') return tell('needAitor');
    return stepTo(state, target, { dug: [...state.dug, target], notice: 'soilDug' });
  }
  if (tile === 'E') {
    if (!state.lantern) return tell('exitNeedsLantern');
    return state.index + 1 === levels.length
      ? stepTo(state, target, { finished: true })
      : { ...newGame(levels, state.index + 1, totalStars(state)), notice: 'levelArrived' };
  }

  if (state.crates.includes(target)) {
    if (state.leader !== 'ibai') return tell('needIbai');
    const beyond = neighbor(level, target, direction);
    if (!['.', 'P'].includes(level.tiles[beyond]) || state.crates.includes(beyond)) {
      return tell('crateBlocked');
    }
    const crates = state.crates.map((crate) => crate === target ? beyond : crate);
    const opened = !gatesOpen(level, state) && gatesOpen(level, { crates });
    const pushed = stepTo(state, target, { crates, notice: opened ? 'gateOpened' : 'crateMoved' });
    return canFinish(level, pushed) ? pushed : { ...pushed, stuck: true, notice: 'stuck' };
  }
  if (tile === '*' && !state.stars.includes(target)) {
    return stepTo(state, target, { stars: [...state.stars, target], notice: 'starFound' });
  }
  if (tile === 'L' && !state.lantern) {
    return stepTo(state, target, { lantern: true, notice: 'lanternFound' });
  }
  // A plain step replaces any warning about the previous move with the current goal.
  return stepTo(state, target, { notice: tile === 'M' ? 'markFound' : state.lantern ? 'findExit' : 'findLantern' });
}
