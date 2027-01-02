import { directions, gatesOpen, members, neighbor, newGame, play, totalStars } from './game.js';
import { characterSvg, tileSvg } from './art.js';
import { levels } from './levels.js';
import { markTiles, messages, translate } from './messages.js';

const byId = (id) => document.getElementById(id);
const board = byId('board');
const track = document.createElement('div');
track.className = 'board-track';
board.replaceChildren(track);
const progress = byId('trail-progress');
const narrow = matchMedia('(max-width: 40rem)');
const phone = matchMedia('(pointer: coarse) and (max-width: 40rem), (pointer: coarse) and (max-height: 32rem)');
const playScreen = byId('play-screen');
const dialog = byId('crossing');
const timeUpDialog = byId('time-up');
const keyboard = {
  arrowup: 'up', w: 'up', arrowleft: 'left', a: 'left',
  arrowdown: 'down', s: 'down', arrowright: 'right', d: 'right',
};
// Nothing is saved in the browser: every visit starts in Basque.
let language = 'eu';
let state = null;
let rendered = null;
let crossingFocus = null;
let camera = 0;
let rowCamera = 0;
// Phones show fewer, bigger squares; fitBoard sets how many columns and rows fit, null means the default.
let view = { cols: null, rows: null };
// Holding a key or d-pad button walks one tile per beat, matching the CSS walk animation.
const stepMs = 220;
const held = [];
let walkTimer = null;
// Maze clock: counts only while the player can act (not during quizzes or with the tab hidden).
let elapsed = 0;
let lastTick = performance.now();

const text = (key, values) => translate(language, key, values);
const textOr = (key, fallback, values) => (Object.hasOwn(messages[language], key) ? text(key, values) : text(fallback, values));
const columnOf = (level, position) => position % level.width;
const rowOf = (level, position) => Math.floor(position / level.width);

const setText = (id, value) => {
  const element = byId(id);
  if (element.textContent !== value) element.textContent = value;
};

const teamButtons = members.map((member) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `pad-member ${member}`;
  button.innerHTML = characterSvg(member);
  button.addEventListener('click', () => {
    send({ type: 'choose', member });
    board.focus({ preventScroll: true });
  });
  return button;
});
byId('pad-team').replaceChildren(...teamButtons);

for (const lineup of document.querySelectorAll('.family-lineup')) {
  lineup.replaceChildren(...members.map((member) => {
    const figure = document.createElement('span');
    figure.className = `lineup-dog ${member}`;
    figure.innerHTML = characterSvg(member);
    return figure;
  }));
}

function localize() {
  document.documentElement.lang = language;
  document.title = text('title');
  for (const element of document.querySelectorAll('[data-text]')) {
    element.textContent = text(element.dataset.text);
  }
  for (const element of document.querySelectorAll('[data-label]')) {
    element.setAttribute('aria-label', text(element.dataset.label));
  }
  board.setAttribute('aria-label', text('board'));
  byId('switch-language').lang = text('otherLanguageCode');
}

function legendItems() {
  return Object.values(markTiles)
    .filter((name) => name !== 'wall' && name !== 'path')
    .concat('openGate', 'dugSoil', 'crate')
    .map((name) => {
      const item = document.createElement('li');
      const icon = document.createElement('span');
      icon.className = `tile ${name}`;
      icon.innerHTML = tileSvg(name);
      item.append(icon, text(name));
      return item;
    });
}

function tileAt(level, position, gateOpen) {
  const tile = level.tiles[position];
  if (!tile) return 'wall';
  if (state.crates.includes(position)) return 'crate';
  if (tile === '*' && state.stars.includes(position)) return 'path';
  if (tile === 'G') return gateOpen ? 'openGate' : 'closedGate';
  if (tile === 'S' && state.dug.includes(position)) return 'dugSoil';
  return markTiles[tile];
}

function stepBetween(level, from, to) {
  const dx = to % level.width - from % level.width;
  const dy = Math.floor(to / level.width) - Math.floor(from / level.width);
  if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
  return Object.keys(directions).find((name) => directions[name][0] === dx && directions[name][1] === dy);
}

function familySprites(level) {
  const moved = rendered?.index === state.index && rendered.position !== state.position;
  const start = members.indexOf(state.leader);
  const followers = members.slice(start + 1).concat(members.slice(0, start));
  const walkers = [state.leader, ...followers].map((member, order) => {
    const at = order === 0 ? state.position : state.trail[order - 1];
    const from = order === 0 ? state.trail[0] : state.trail[order];
    const step = stepBetween(level, from, at);
    return { member, order, at, step: moved ? step : null, facing: order === 0 ? state.facing : step ?? state.facing };
  });
  const slots = new Map();
  return walkers.map((walker) => {
    const slot = slots.get(walker.at) ?? 0;
    slots.set(walker.at, slot + 1);
    const sprite = document.createElement('span');
    sprite.className = `dog-sprite ${walker.member} ${walker.order === 0 ? 'leader' : 'follower'} slot-${slot}`;
    sprite.innerHTML = characterSvg(walker.member, walker.facing);
    if (walker.step) {
      const [dx, dy] = directions[walker.step];
      sprite.classList.add('arrive');
      sprite.style.setProperty('--from-x', -dx);
      sprite.style.setProperty('--from-y', -dy);
    }
    return { at: walker.at, sprite };
  });
}

function visibleCols(level) {
  return Math.min(level.width, view.cols ?? (narrow.matches ? 9 : 15));
}

function visibleRows(level) {
  return Math.min(level.height, view.rows ?? level.height);
}

// Platformer-style dead zone: only scroll when the leader nears an edge of the view.
function follow(at, current, visible, total, before, after) {
  const near = Math.min(before, Math.floor((visible - 1) / 2));
  const far = Math.min(after, visible - 1 - near);
  let next = current;
  if (at - next < near) next = at - near;
  if (next + visible - 1 - at < far) next = at - visible + 1 + far;
  return Math.max(0, Math.min(total - visible, next));
}

function moveCamera(level, instant) {
  const visible = visibleCols(level);
  const rows = visibleRows(level);
  const x = columnOf(level, state.position);
  const y = rowOf(level, state.position);
  const furthest = level.width - visible;
  if (instant) {
    camera = x - Math.floor(visible / 2);
    rowCamera = y - Math.floor(rows / 2);
  }
  camera = follow(x, camera, visible, level.width, 3, 4);
  rowCamera = follow(y, rowCamera, rows, level.height, 2, 2);
  track.style.setProperty('--columns', level.width);
  board.style.setProperty('--visible', visible);
  board.style.setProperty('--rows', level.height);
  board.style.setProperty('--visible-rows', rows);
  if (instant) track.style.transition = 'none';
  track.style.setProperty('--camera', camera);
  track.style.setProperty('--row-camera', rowCamera);
  if (instant) {
    void track.offsetWidth;
    track.style.transition = '';
  }
  board.classList.toggle('more-left', camera > 0);
  board.classList.toggle('more-right', camera < furthest);
  board.classList.toggle('scrolls', furthest > 0);
  board.classList.toggle('more-up', rowCamera > 0);
  board.classList.toggle('more-down', rowCamera < level.height - rows);
}

function renderProgress(level) {
  progress.hidden = level.width <= visibleCols(level);
  if (progress.hidden) return;
  const span = level.width - 1;
  const place = (position) => `${(columnOf(level, position) / span) * 100}%`;
  const marker = (name, position, html) => {
    const item = document.createElement('span');
    item.className = `progress-marker ${name}`;
    item.style.left = place(position);
    item.innerHTML = html;
    return item;
  };
  const view = document.createElement('span');
  view.className = 'progress-view';
  const visible = Number(board.style.getPropertyValue('--visible'));
  view.style.left = `${(camera / level.width) * 100}%`;
  view.style.width = `${(visible / level.width) * 100}%`;
  const lantern = level.tiles.indexOf('L');
  const exit = level.tiles.indexOf('E');
  progress.setAttribute('aria-label', text('progress'));
  progress.replaceChildren(
    view,
    marker('lantern', lantern, tileSvg('lantern', { lit: state.lantern })),
    marker('exit', exit, tileSvg('exit')),
    marker('leader', state.position, characterSvg(state.leader)),
  );
}

function whereIs(level, target) {
  const dx = columnOf(level, target) - columnOf(level, state.position);
  const dy = rowOf(level, target) - rowOf(level, state.position);
  if (dx === 0 && dy === 0) return text('whereHere');
  if (Math.abs(dx) >= 3 || Math.abs(dx) >= Math.abs(dy)) {
    if (dx > 0) return text(dx >= 8 ? 'whereFarRight' : 'whereRight');
    return text(dx <= -8 ? 'whereFarLeft' : 'whereLeft');
  }
  return text(dy < 0 ? 'whereUp' : 'whereDown');
}

function genericHint(level) {
  const loose = state.crates.find((crate) => !level.plates.includes(crate));
  if (!gatesOpen(level, state) && loose !== undefined) return text('hintCrates', { where: whereIs(level, loose) });
  if (level.quiz && !state.crossed && !state.markRead) return text('hintMark', { where: whereIs(level, level.tiles.indexOf('M')) });
  return text('hintLantern', { where: whereIs(level, level.tiles.indexOf('L')) });
}

function hintText(level) {
  if (state.lantern) return text('findExit');
  return Object.hasOwn(messages[language], `${level.id}Hint`) ? text(`${level.id}Hint`) : genericHint(level);
}

function noticeText(level) {
  if (state.notice === 'levelHint') return hintText(level);
  if (state.notice === 'levelClue') return textOr(`${level.id}Clue`, 'genericClue');
  return text(state.notice);
}

function renderBoard(level) {
  const gateOpen = gatesOpen(level, state);
  const cells = Array.from(level.tiles, (_, index) => {
    const name = tileAt(level, index, gateOpen);
    const cell = document.createElement('span');
    cell.className = `tile ${name}`;
    cell.setAttribute('aria-hidden', 'true');
    cell.innerHTML = tileSvg(name, { lit: state.lantern, safe: state.crossed });
    return cell;
  });
  for (const { at, sprite } of familySprites(level).reverse()) cells[at].append(sprite);
  board.dataset.theme = level.theme;
  track.replaceChildren(...cells);
  moveCamera(level, rendered?.index !== state.index);
  renderProgress(level);
  rendered = { index: state.index, position: state.position };
  const nearby = Object.keys(directions).map((direction) => text('nearby', {
    direction: text(direction),
    tile: text(tileAt(level, neighbor(level, state.position, direction), gateOpen)),
  })).join('; ');
  setText('board-status', text('position', {
    name: text(state.leader),
    column: columnOf(level, state.position) + 1,
    row: rowOf(level, state.position) + 1,
    tile: text(tileAt(level, state.position, gateOpen)),
    nearby,
  }));
}

function renderTeam() {
  teamButtons.forEach((button, index) => {
    const member = members[index];
    const active = state.leader === member;
    button.classList.toggle('leading', active);
    button.setAttribute('aria-pressed', String(active));
    const label = active ? text('active', { name: text(member) }) : text('chooseMember', { name: text(member), key: index + 1 });
    button.setAttribute('aria-label', label);
    button.title = `${label} — ${text(`${member}Skill`)}`;
  });
}

function renderCrossing(level) {
  if (state.pending === null) {
    if (dialog.open) {
      dialog.close();
      crossingFocus?.focus({ preventScroll: true });
      crossingFocus = null;
    }
    return;
  }
  if (dialog.open) return;
  crossingFocus = document.activeElement;
  setText('question', text(level.quiz.question));
  setText('question-clue', textOr(`${level.id}Clue`, 'genericClue'));
  byId('answers').replaceChildren(...level.quiz.choices.map((choice) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text(choice);
    button.addEventListener('click', () => send({ type: 'answer', choice }));
    return button;
  }));
  dialog.showModal();
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function renderTimer(level) {
  const remaining = Math.max(0, Math.ceil(level.time - elapsed / 1000));
  const label = formatTime(remaining);
  setText('timer-text', label);
  const timer = byId('timer');
  timer.setAttribute('aria-label', text('timeLeft', { time: label }));
  timer.classList.toggle('low', remaining <= 30);
  timer.classList.toggle('critical', remaining <= 10);
  byId('timer-fill').style.width = `${(remaining / level.time) * 100}%`;
}

function renderTimeUp() {
  const over = state.timedOut || state.stuck;
  if (over) {
    const reason = state.timedOut ? 'timeUp' : 'stuck';
    timeUpDialog.classList.toggle('stuck', !state.timedOut);
    setText('time-up-eyebrow', text(`${reason}Eyebrow`));
    setText('time-up-title', text(`${reason}Title`));
    setText('time-up-text', text(`${reason}Text`));
  }
  if (over && !timeUpDialog.open) {
    stopWalking();
    timeUpDialog.showModal();
    byId('time-up-restart').focus();
  } else if (!over && timeUpDialog.open) {
    timeUpDialog.close();
  }
}

function clockRunning() {
  return state !== null && !state.finished && !state.timedOut && !state.stuck && state.pending === null
    && infoOpen === null && !document.hidden;
}

setInterval(() => {
  const now = performance.now();
  if (clockRunning()) {
    elapsed += now - lastTick;
    const level = levels[state.index];
    if (elapsed >= level.time * 1000) {
      stopWalking();
      send({ type: 'timeUp' });
    } else {
      renderTimer(level);
    }
  }
  lastTick = now;
}, 200);

// Trail map: every level is open; levels finished during this visit get a tick and their stars (nothing is saved).
const map = byId('map');
const mapTrack = byId('map-track');
const mapFamily = document.createElement('div');
mapFamily.className = 'map-family';
mapFamily.setAttribute('aria-hidden', 'true');
mapFamily.innerHTML = members.map((member) => `<span class="lineup-dog ${member}">${characterSvg(member)}</span>`).join('');
const cleared = new Map();
let mapFocus = 0;
const themeLook = {
  garden: ['#5f9e4a', '🌻'], rain: ['#4f8c9d', '☔'], hill: ['#8d6aa6', '⛰️'], meadow: ['#86a537', '🌾'],
  forest: ['#2f6a3c', '🌲'], beach: ['#3f9fa8', '🐚'], town: ['#a8624a', '🏠'], marsh: ['#5c7a5a', '🐸'],
  snow: ['#6c9cb4', '❄️'], canyon: ['#b8603a', '🌵'], night: ['#3a4a8a', '🌙'],
};
const mapSpot = (index) => ({ x: index + 0.5, y: 52 + 19 * Math.sin(index * 1.15) });

const mapNodes = levels.map((level, index) => {
  const { x, y } = mapSpot(index);
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'map-node';
  node.style.left = `${(x / levels.length) * 100}%`;
  node.style.top = `${y}%`;
  node.style.setProperty('--theme', themeLook[level.theme][0]);
  node.innerHTML = `<span class="map-icon" aria-hidden="true">${themeLook[level.theme][1]}</span>
    <span class="map-check" aria-hidden="true" hidden>✓</span>
    <span class="map-number" aria-hidden="true">${index + 1}</span>
    <span class="map-stars" aria-hidden="true" hidden></span>
    <span class="map-name" aria-hidden="true"></span>`;
  node.addEventListener('click', () => start(index));
  return node;
});
{
  const points = levels.map((_, index) => mapSpot(index));
  const route = points.map(({ x, y }, index) => (index === 0 ? `M${x} ${y}`
    : `C${points[index - 1].x + 0.5} ${points[index - 1].y} ${x - 0.5} ${y} ${x} ${y}`)).join(' ');
  mapTrack.style.setProperty('--count', levels.length);
  mapTrack.style.backgroundImage = `linear-gradient(90deg, ${levels.map((level, index) =>
    `${themeLook[level.theme][0]}66 ${((index + 0.5) / levels.length) * 100}%`).join(', ')})`;
  mapTrack.innerHTML = `<div class="map-layer"><svg class="map-trail" viewBox="0 0 ${levels.length} 100" preserveAspectRatio="none" aria-hidden="true">
    <path class="road" d="${route}"/><path class="dashes" d="${route}"/></svg></div>`;
  mapTrack.firstChild.append(...mapNodes, mapFamily);
}

function renderMap() {
  mapNodes.forEach((node, index) => {
    const title = text(`${levels[index].id}Title`);
    const done = cleared.has(index);
    node.querySelector('.map-name').textContent = title;
    node.querySelector('.map-check').hidden = !done;
    const starBadge = node.querySelector('.map-stars');
    starBadge.hidden = !cleared.get(index);
    starBadge.textContent = `★ ${cleared.get(index) ?? 0}`;
    node.classList.toggle('done', done);
    node.classList.toggle('next', index === mapFocus);
    const label = `${text('level', { number: index + 1 })}: ${title}`;
    node.setAttribute('aria-label', done ? `${label}, ${text('mapDone', { count: cleared.get(index) })}` : label);
  });
  mapFamily.style.left = mapNodes[mapFocus].style.left;
  mapFamily.style.top = mapNodes[mapFocus].style.top;
}

function centerMap() {
  const node = mapNodes[mapFocus];
  map.scrollTo({ left: node.offsetLeft - map.clientWidth / 2, behavior: 'instant' });
  updateMapArrows();
}

function updateMapArrows() {
  const end = map.scrollWidth - map.clientWidth - 2;
  for (const arrow of document.querySelectorAll('.map-scroll')) {
    arrow.disabled = Number(arrow.dataset.scroll) < 0 ? map.scrollLeft <= 2 : map.scrollLeft >= end;
  }
}

function showMap() {
  stopWalking();
  toggleHelpMenu(false);
  infoOpen = null;
  infoPanel.hidden = true;
  if (dialog.open) dialog.close();
  if (timeUpDialog.open) timeUpDialog.close();
  if (state && !state.finished) mapFocus = state.index;
  state = null;
  rendered = null;
  render();
  mapNodes[mapFocus].focus({ preventScroll: true });
}

function render() {
  byId('title-screen').hidden = state !== null;
  playScreen.hidden = state === null || state.finished;
  byId('end-screen').hidden = !state?.finished;
  if (!state) {
    renderMap();
    requestAnimationFrame(centerMap);
    return;
  }
  const stars = text('stars', { count: totalStars(state) });
  if (state.finished) {
    setText('final-stars', stars);
    return;
  }
  const level = levels[state.index];
  setText('stage', text('level', { number: state.index + 1 }));
  setText('level-title', text(`${level.id}Title`));
  setText('stars', stars);
  renderBoard(level);
  renderTeam();
  renderCrossing(level);
  renderTimer(level);
  renderTimeUp();
  setText('notice', noticeText(level));
  const portrait = byId('notice-portrait');
  if (portrait.dataset.member !== state.leader) {
    portrait.dataset.member = state.leader;
    portrait.innerHTML = characterSvg(state.leader);
  }
  fitBoard(level);
}

// Sizes the maze to the screen so no device has to scroll the page to play.
// Desktops show the whole maze height; touch screens keep the squares big and let the maze scroll up and down instead.
const touch = matchMedia('(pointer: coarse)');
const comfyTile = () => (phone.matches ? 40 : 32);
let fitted = '';
function fitBoard(level) {
  const area = playScreen.querySelector('.play-area');
  const top = Math.round(board.getBoundingClientRect().top + window.scrollY);
  const key = [level.id, window.innerWidth, window.innerHeight, top].join('|');
  if (key === fitted) return;
  fitted = key;
  const before = visibleCols(level) + '|' + visibleRows(level);
  area.style.maxWidth = '';
  view = { cols: null, rows: null };
  renderProgress(level);
  const frame = board.offsetWidth - board.clientWidth;
  const room = area.clientWidth - frame;
  const space = () => {
    const strip = progress.hidden ? 0 : progress.getBoundingClientRect().bottom - board.getBoundingClientRect().bottom;
    return window.innerHeight - top - strip - 16 - frame;
  };
  let tile = Math.min(space() / level.height, room / visibleCols(level));
  if (touch.matches && tile < comfyTile()) {
    view.cols = Math.min(level.width, Math.max(7, Math.floor(room / 40)));
    renderProgress(level);
    const height = space();
    tile = Math.min(48, room / view.cols);
    view.rows = Math.min(level.height, Math.max(4, Math.floor(height / tile)));
    tile = Math.min(tile, height / view.rows);
  }
  tile = Math.max(touch.matches ? 20 : 26, tile);
  const width = Math.floor(tile * visibleCols(level) + frame);
  if (width < area.clientWidth) area.style.maxWidth = `${width}px`;
  if (before !== visibleCols(level) + '|' + visibleRows(level)) moveCamera(level, true);
  renderProgress(level);
}

// The help panel and the maze intro pause the maze: the clock stops and no moves are taken until it closes.
let infoOpen = null;
// Level just finished, shown in the "well done" pop-up that offers the next level or the map.
let lastCleared = null;
// These pop-ups need a button press: tapping outside or Escape does not close them.
const mustAnswer = (kind) => kind === 'intro' || kind === 'cleared';
const helpButton = byId('pad-help');
const helpMenu = byId('help-menu');
const infoPanel = byId('info-panel');

function toggleHelpMenu(open = helpMenu.hidden) {
  helpMenu.hidden = !open;
  helpButton.setAttribute('aria-expanded', String(open));
  if (open) helpMenu.querySelector('button').focus();
}

function fillInfo() {
  const level = levels[state.index];
  const intro = infoOpen === 'intro';
  const done = infoOpen === 'cleared';
  infoPanel.classList.toggle('intro', intro);
  infoPanel.classList.toggle('cleared', done);
  byId('info-eyebrow').hidden = !intro && !done;
  byId('info-map').hidden = !done;
  setText('info-eyebrow', text('level', { number: (done ? lastCleared.index : state.index) + 1 }));
  setText('info-title', intro ? text(`${level.id}Title`) : text(done ? 'clearedTitle' : infoOpen));
  setText('info-close', text(intro ? 'go' : done ? 'nextLevel' : 'backToMaze'));
  if (done) {
    const message = document.createElement('p');
    message.textContent = text('clearedText', { number: lastCleared.index + 1, count: lastCleared.stars });
    byId('info-body').replaceChildren(message);
  } else if (intro) {
    const story = document.createElement('p');
    story.textContent = text(`${level.id}Story`);
    byId('info-body').replaceChildren(story);
  } else if (infoOpen === 'hint') {
    const wrap = document.createElement('div');
    wrap.className = 'info-hint';
    const portrait = document.createElement('span');
    portrait.className = 'portrait';
    portrait.innerHTML = characterSvg(state.leader);
    const message = document.createElement('p');
    message.textContent = hintText(level);
    wrap.append(portrait, message);
    byId('info-body').replaceChildren(wrap);
  } else {
    const list = document.createElement('ul');
    list.className = 'legend-list';
    list.append(...legendItems());
    byId('info-body').replaceChildren(list);
  }
}

function showInfo(kind) {
  if (!state || state.finished || state.timedOut || state.stuck || state.pending !== null) return;
  stopWalking();
  toggleHelpMenu(false);
  closeInfo(false);
  infoOpen = kind;
  fillInfo();
  infoPanel.hidden = false;
  byId('info-close').focus();
}

function closeInfo(refocus = true) {
  if (infoOpen === null) return;
  infoOpen = null;
  if (!refocus) return;
  infoPanel.hidden = true;
  board.focus({ preventScroll: true });
}

function send(action) {
  if (infoOpen !== null) return;
  const before = state;
  const previous = state.index;
  state = play(levels, state, action);
  if (state.index !== previous || action.type === 'restart') elapsed = 0;
  if (state.index !== previous || state.finished) {
    lastCleared = { index: previous, stars: before.stars.length };
    cleared.set(previous, Math.max(cleared.get(previous) ?? 0, before.stars.length));
    mapFocus = state.finished ? previous : state.index;
  }
  render();
  if (state.finished) byId('end-title').focus();
  else if (state.index !== previous) showInfo('cleared');
}

function stopWalking() {
  held.length = 0;
  clearTimeout(walkTimer);
  walkTimer = null;
}

function walkStep() {
  const direction = held.at(-1);
  if (!direction || !state || state.finished || state.timedOut || state.stuck || state.pending !== null) {
    stopWalking();
    return;
  }
  const level = state.index;
  send({ type: 'move', direction });
  if (state.finished || state.index !== level || state.pending !== null) {
    stopWalking();
    return;
  }
  walkTimer = setTimeout(walkStep, stepMs);
}

function pressDirection(direction) {
  if (!state || infoOpen !== null || state.timedOut || state.stuck || state.pending !== null) return;
  const existing = held.indexOf(direction);
  if (existing !== -1) held.splice(existing, 1);
  held.push(direction);
  if (walkTimer === null) walkStep();
}

function releaseDirection(direction) {
  const existing = held.indexOf(direction);
  if (existing !== -1) held.splice(existing, 1);
  if (!held.length) stopWalking();
}

// Phones play best sideways: go full screen and hold landscape where the browser allows it (Android does, iPhone Safari does not).
function playSideways() {
  const page = document.documentElement;
  if (!phone.matches || document.fullscreenElement || !page.requestFullscreen) return;
  page.requestFullscreen({ navigationUI: 'hide' })
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => {});
}

function start(index = 0, banked = 0) {
  playSideways();
  stopWalking();
  state = newGame(levels, index, banked);
  elapsed = 0;
  rendered = null;
  mapFocus = index;
  render();
  showInfo('intro');
}

window.addEventListener('resize', () => {
  if (state && !state.finished && !playScreen.hidden) render();
});
byId('switch-language').addEventListener('click', () => {
  language = text('otherLanguageCode');
  toggleHelpMenu(false);
  localize();
  render();
  board.focus({ preventScroll: true });
});
byId('replay').addEventListener('click', showMap);
byId('to-map').addEventListener('click', showMap);
map.addEventListener('scroll', updateMapArrows, { passive: true });
// A mouse wheel scrolls the map sideways on desktop.
map.addEventListener('wheel', (event) => {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  event.preventDefault();
  map.scrollBy({ left: event.deltaY, behavior: 'instant' });
}, { passive: false });
for (const arrow of document.querySelectorAll('.map-scroll')) {
  arrow.addEventListener('click', () => {
    map.scrollBy({ left: Number(arrow.dataset.scroll) * map.clientWidth * 0.7, behavior: 'smooth' });
  });
}
map.addEventListener('keydown', (event) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  const index = mapNodes.indexOf(document.activeElement);
  if (!step || index === -1) return;
  event.preventDefault();
  const next = mapNodes[Math.min(levels.length - 1, Math.max(0, index + step))];
  next.focus({ preventScroll: true });
  map.scrollTo({ left: next.offsetLeft - map.clientWidth / 2, behavior: 'smooth' });
});
narrow.addEventListener('change', () => {
  if (!state || state.finished) return;
  rendered = null;
  render();
});
byId('top-restart').addEventListener('click', () => {
  send({ type: 'restart' });
  board.focus({ preventScroll: true });
});
helpButton.addEventListener('click', () => toggleHelpMenu());
for (const item of helpMenu.querySelectorAll('[data-info]')) {
  item.addEventListener('click', () => showInfo(item.dataset.info));
}
helpMenu.addEventListener('keydown', (event) => {
  const items = [...helpMenu.querySelectorAll('button')];
  const index = items.indexOf(document.activeElement);
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    toggleHelpMenu(false);
    helpButton.focus();
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    event.stopPropagation();
    items[(index + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
  }
});
document.addEventListener('pointerdown', (event) => {
  if (!helpMenu.hidden && !helpMenu.contains(event.target) && !helpButton.contains(event.target)) toggleHelpMenu(false);
});
byId('info-close').addEventListener('click', () => {
  if (infoOpen === 'cleared') showInfo('intro');
  else closeInfo();
});
byId('info-map').addEventListener('click', showMap);
infoPanel.addEventListener('pointerdown', (event) => {
  if (event.target === infoPanel && !mustAnswer(infoOpen)) closeInfo();
});
for (const button of document.querySelectorAll('[data-move]')) {
  const direction = button.dataset.move;
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    button.classList.add('pressed');
    pressDirection(direction);
  });
  const lift = () => {
    button.classList.remove('pressed');
    releaseDirection(direction);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, lift);
  // Keyboard activation (Enter/Space on a focused button) still takes a single step.
  button.addEventListener('click', (event) => {
    if (event.detail === 0) send({ type: 'move', direction });
  });
}
for (const area of [byId('movement'), board.parentElement]) area.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('blur', stopWalking);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopWalking();
});
byId('time-up-restart').addEventListener('click', () => {
  send({ type: 'restart' });
  board.focus();
});
timeUpDialog.addEventListener('cancel', (event) => event.preventDefault());
byId('close-crossing').addEventListener('click', () => send({ type: 'dismissQuiz' }));
dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  send({ type: 'dismissQuiz' });
});
playScreen.addEventListener('keydown', (event) => {
  if (infoOpen !== null) {
    if (event.key === 'Escape' && !mustAnswer(infoOpen)) {
      event.preventDefault();
      closeInfo();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const buttons = [...infoPanel.querySelectorAll('.info-actions button:not([hidden])')];
      const at = buttons.indexOf(document.activeElement);
      buttons[(at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
    }
    return;
  }
  if (!helpMenu.hidden) return;
  if (state.pending !== null) return;
  if (event.code === 'ControlRight' && !event.repeat && !event.altKey && !event.metaKey) {
    event.preventDefault();
    send({ type: 'switch' });
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (Object.hasOwn(keyboard, key)) {
    event.preventDefault();
    if (!event.repeat) pressDirection(keyboard[key]);
  } else if (event.repeat) {
    return;
  } else if (key === 'q') {
    event.preventDefault();
    send({ type: 'switch' });
  } else if (/^[1-4]$/.test(key)) {
    event.preventDefault();
    send({ type: 'choose', member: members[Number(key) - 1] });
  }
});

playScreen.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (Object.hasOwn(keyboard, key)) releaseDirection(keyboard[key]);
});
playScreen.addEventListener('focusout', (event) => {
  if (!playScreen.contains(event.relatedTarget)) stopWalking();
});

localize();
render();
window.addEventListener('resize', () => {
  if (!state) centerMap();
});
