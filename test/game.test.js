import assert from 'node:assert/strict';
import test from 'node:test';
import { defineLevel, gatesOpen, newGame, play, reachableTiles, totalStars } from '../src/game.js';
import { levels } from '../src/levels.js';
import { messages, translate } from '../src/messages.js';
import { solve } from './solver.js';

const steps = { U: 'up', D: 'down', L: 'left', R: 'right' };
const walkIn = (maze, state, route) => [...route].reduce(
  (current, step) => play(maze, current, { type: 'move', direction: steps[step] }),
  state,
);
const walk = (state, route) => walkIn(levels, state, route);
const act = (state, type) => play(levels, state, { type });
const choose = (state, member, maze = levels) => play(maze, state, { type: 'choose', member });
const answer = (state, choice) => play(levels, state, { type: 'answer', choice });

test('only Irati reads trail marks and only Ibai pushes crates', () => {
  const onMark = walk(newGame(levels), 'DD');
  assert.equal(onMark.notice, 'markFound');
  assert.equal(onMark.markRead, false);
  const ready = act(onMark, 'switch');
  assert.equal(ready.leader, 'irati');
  assert.equal(ready.markRead, true);
  assert.equal(ready.notice, 'levelClue');
  const walkedOn = walk(choose(walk(newGame(levels), 'D'), 'irati'), 'D');
  assert.equal(walkedOn.markRead, true);
  assert.equal(walkedOn.notice, 'levelClue');
  const inFrontOfCrate = walk(ready, 'R');
  const stuck = walk(inFrontOfCrate, 'R');
  assert.equal(stuck.notice, 'needIbai');
  assert.equal(stuck.position, inFrontOfCrate.position);
  const pushed = walk(choose(stuck, 'ibai'), 'R');
  assert.equal(gatesOpen(levels[0], pushed), true);
  assert.deepEqual(ready.crates, levels[0].crates);
});

test('switch cycles through all four family members', () => {
  const order = [];
  let game = newGame(levels);
  for (let turn = 0; turn < 4; turn += 1) {
    order.push(game.leader);
    game = act(game, 'switch');
  }
  assert.deepEqual(order, ['ibai', 'irati', 'lur', 'aitor']);
  assert.equal(game.leader, 'ibai');
  assert.throws(() => choose(game, 'stranger'));
});

test('only Papa Aitor digs soft soil, and the dug path stays open until restart', () => {
  const maze = [defineLevel({ id: 'soil', rows: ['#######', '#@SMLE#', '#######'] })];
  const start = newGame(maze);
  const blocked = walkIn(maze, start, 'R');
  assert.equal(blocked.notice, 'needAitor');
  assert.equal(blocked.position, start.position);
  const dug = walkIn(maze, choose(blocked, 'aitor', maze), 'R');
  assert.equal(dug.notice, 'soilDug');
  assert.deepEqual(dug.dug, [start.position + 1]);
  const back = walkIn(maze, choose(dug, 'ibai', maze), 'LR');
  assert.equal(back.position, start.position + 1);
  assert.deepEqual(play(maze, back, { type: 'restart' }).dug, []);
});

test('only Mama Lur hops low fences', () => {
  const maze = [defineLevel({ id: 'fence', rows: ['#######', '#@FMLE#', '#######'] })];
  const start = newGame(maze);
  assert.equal(walkIn(maze, start, 'R').notice, 'needLur');
  const hopped = walkIn(maze, choose(start, 'lur', maze), 'R');
  assert.equal(hopped.notice, 'fenceHopped');
  assert.equal(hopped.position, start.position + 1);
  assert.equal(walkIn(maze, choose(hopped, 'irati', maze), 'R').position, start.position + 2);
});

test('the leader turns even when blocked and the family follows its footsteps', () => {
  const start = newGame(levels);
  const turned = walk(start, 'U');
  assert.equal(turned.facing, 'up');
  assert.equal(turned.position, start.position);
  const moved = walk(turned, 'RRRD');
  assert.equal(moved.facing, 'down');
  assert.deepEqual(moved.trail, [start.position + 3, start.position + 2, start.position + 1, start.position]);
});

test('a wrong answer or dismissal leaves the player on the bank and permits another try', () => {
  const onMark = walk(newGame(levels, 1), 'RRDD');
  const bank = walk(onMark, 'RR');
  const pending = walk(bank, 'R');
  const dismissed = act(pending, 'dismissQuiz');
  assert.equal(dismissed.position, bank.position);
  assert.equal(dismissed.pending, null);
  const wrong = answer(walk(dismissed, 'R'), 'rainAnswerBoards');
  assert.equal(wrong.position, bank.position);
  assert.equal(wrong.notice, 'wrongAnswer');
  const correct = answer(walk(wrong, 'R'), 'rainAnswerStones');
  assert.equal(correct.position, pending.pending);
  assert.equal(correct.trail[0], bank.position);
  assert.equal(correct.crossed, true);
  assert.equal(walk(correct, 'LR').pending, null);
});

test('restart recovers an overshot crate and preserves only previously earned stars', () => {
  const initial = newGame(levels, 0, 2);
  const onMark = walk(initial, 'DDDDUU');
  assert.equal(totalStars(onMark), 3);
  const solved = walk(choose(act(onMark, 'switch'), 'ibai'), 'RR');
  assert.equal(gatesOpen(levels[0], solved), true);
  const overshot = walk(solved, 'R');
  assert.equal(gatesOpen(levels[0], overshot), false);
  assert.equal(overshot.stuck, true);
  assert.equal(overshot.notice, 'stuck');
  assert.equal(walk(overshot, 'L'), overshot);
  const restarted = act(overshot, 'restart');
  assert.equal(restarted.stuck, false);
  assert.equal(totalStars(restarted), 2);
  assert.equal(restarted.markRead, false);
  assert.equal(restarted.position, initial.position);
  assert.deepEqual(restarted.crates, initial.crates);
});

test('the first three mazes can be completed in order without picking up any stars', () => {
  let game = walk(newGame(levels), 'DD');
  game = choose(act(game, 'switch'), 'ibai');
  game = walk(game, 'RRLLUURRRRDDRRRRDDUUUU');
  assert.equal(levels[game.index].id, 'rain');

  game = act(walk(game, 'RRDD'), 'switch');
  game = answer(walk(game, 'RRR'), 'rainAnswerStones');
  game = walk(choose(game, 'aitor'), 'RRDDUURUU');
  assert.equal(levels[game.index].id, 'hill');

  game = choose(act(walk(game, 'DDDD'), 'switch'), 'ibai');
  game = walk(game, 'RRLLUU');
  assert.equal(gatesOpen(levels[2], game), false);
  game = walk(game, 'RRLLUURRRRDDR');
  assert.equal(gatesOpen(levels[2], game), true);
  assert.equal(walk(game, 'R').notice, 'needLur');
  game = walk(choose(game, 'lur'), 'RRRDDUUUU');
  assert.equal(levels[game.index].id, 'meadow');
  assert.equal(totalStars(game), 0);
});

test('when time runs out only restarting the maze is allowed', () => {
  const crossing = walk(newGame(levels, 1), 'RRDDRRR');
  const late = play(levels, crossing, { type: 'timeUp' });
  assert.equal(late.timedOut, true);
  assert.equal(late.pending, null);
  assert.equal(walk(late, 'L'), late);
  assert.equal(act(late, 'hint'), late);
  const again = act(late, 'restart');
  assert.equal(again.timedOut, false);
  assert.equal(again.position, levels[1].start);
  assert.ok(levels.every((level) => level.time >= 60));
});

test('the lantern and the crossing do not require reading the trail mark', () => {
  const maze = [defineLevel({ id: 'short', rows: ['######', '#@LEM#', '######'] })];
  const lit = walkIn(maze, newGame(maze), 'R');
  assert.equal(lit.markRead, false);
  assert.equal(lit.lantern, true);
  assert.equal(walkIn(maze, lit, 'R').finished, true);
  const crossing = walk(newGame(levels, 1), 'RRDDRRR');
  assert.equal(crossing.markRead, false);
  assert.notEqual(crossing.pending, null);
});

test('a successful step clears warnings about the previous move', () => {
  const blocked = walk(newGame(levels), 'L');
  assert.equal(blocked.notice, 'blocked');
  assert.equal(walk(blocked, 'R').notice, 'findLantern');
  const maze = [defineLevel({ id: 'short', rows: ['#######', '#@.EML#', '#######'] })];
  const atExit = walkIn(maze, newGame(maze), 'RR');
  assert.equal(atExit.notice, 'exitNeedsLantern');
  assert.equal(walkIn(maze, atExit, 'L').notice, 'findLantern');
});

test('every star can be collected without crossing the exit', () => {
  for (const [index, level] of levels.entries()) {
    const reachable = reachableTiles(level, newGame(levels, index));
    [...level.tiles].forEach((tile, position) => {
      if (tile === '*') assert.ok(reachable.has(position), `${level.id} star at ${position}`);
    });
  }
});

test('every maze can be completed without reading trail marks, and the last one finishes the adventure', () => {
  assert.equal(new Set(levels.map((level) => level.id)).size, levels.length);
  for (const [index, level] of levels.entries()) {
    assert.ok(solve(levels, newGame(levels, index)), `${level.id} has no solution`);
    for (const key of ['Title', 'Story']) assert.ok(messages.en[`${level.id}${key}`], `${level.id}${key}`);
    if (level.quiz) {
      for (const key of [level.quiz.question, ...level.quiz.choices, `${level.id}Clue`]) assert.ok(messages.en[key], key);
    }
  }
  const last = { ...newGame(levels, levels.length - 1), markRead: true, lantern: true };
  const exit = last.position === levels.at(-1).tiles.indexOf('E') ? last : { ...last, position: levels.at(-1).tiles.indexOf('E') - 1 };
  assert.equal(play(levels, exit, { type: 'move', direction: 'right' }).finished, true);
});

test('both languages define the same messages and interpolation fields', () => {
  const fields = (message) => [...message.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();
  assert.deepEqual(Object.keys(messages.eu).sort(), Object.keys(messages.en).sort());
  for (const [key, value] of Object.entries(messages.en)) {
    const names = fields(value);
    assert.deepEqual(fields(messages.eu[key]), names, key);
    const values = Object.fromEntries(names.map((name) => [name, '1']));
    assert.ok(translate('en', key, values).trim(), key);
    assert.ok(translate('eu', key, values).trim(), key);
  }
});
