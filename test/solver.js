import { directions, members, play } from '../src/game.js';

const keyOf = (state) => [
  state.position, state.crates.join(','), Number(state.markRead), Number(state.lantern),
  Number(state.crossed), [...state.dug].sort((a, b) => a - b).join(','),
].join('|');

// Breadth-first search over real game moves (never reading trail marks); any family member may lead each step.
// Returns the fewest moves needed to leave the maze, or null when it cannot be completed.
export function solve(levels, start, limit = 400000) {
  const level = levels[start.index];
  const done = (state) => state.finished || state.index !== start.index;
  const seen = new Set([keyOf(start)]);
  let frontier = [start];
  for (let moves = 1; frontier.length; moves += 1) {
    const next = [];
    for (const state of frontier) {
      const options = [];
      for (const leader of members) {
        for (const direction of Object.keys(directions)) {
          let after = play(levels, { ...state, leader }, { type: 'move', direction });
          if (after.pending !== null) after = play(levels, after, { type: 'answer', choice: level.quiz.correct });
          options.push(after);
        }
      }
      for (const option of options) {
        if (done(option)) return moves;
        const key = keyOf(option);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(option);
      }
    }
    if (seen.size > limit) throw new Error(`Search limit reached for ${level.id}`);
    frontier = next;
  }
  return null;
}
