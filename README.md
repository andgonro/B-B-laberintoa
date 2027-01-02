# The Lantern Trail / Farolen bidea

An original maze adventure for ages 9–12. Help a family of dogs (Ibai, Irati, Mama Lur and Papa Aitor) relight the lanterns across 23 mazes, from the community garden to the town festival. Stars are optional and there are no lives, but every maze has a countdown clock. Limits range from 2 minutes for the first mazes to 8½ minutes for the last one, roughly the shortest route plus plenty of time to explore. If the clock runs out, the maze must be restarted, and stars from earlier mazes are kept. The clock pauses during crossing puzzles and while the browser tab is hidden.

## Play

Serve the repository with a static web server. For example, with Python 3 installed:

```powershell
python -m http.server --bind 127.0.0.1 8000
```

Open http://127.0.0.1:8000 in a modern browser. For a physical tablet, open the game from a static host reachable by that device; the loopback address above is only for the device running the server. The game needs no build, account, or external assets.

- **Trail map:** The game opens on a trail map that scrolls sideways (swipe, the ‹ › buttons, the mouse wheel or the arrow keys). Every level is open, so tap any of the 23 round level buttons to play it. The family stands on the suggested level, and levels finished during this visit get a ✓ and their stars. After each level a **Well done!** pop-up offers **Next level** or **Trail map**. To go back to the map during a maze, pick **Trail map** in the **?** help menu.
- **Maze intro:** Each new maze opens with a card showing its name and story. The clock waits until you press **Start**.
- **Move:** Arrow keys, WASD, or the ‹ › ˄ ˅ arrows on the edges of the maze (tap or hold). The rest of the family follows the leader.
- **Change leader:** Tap one of the 4 family portraits in the family strip beside the maze (the leader glows in their color), or press keys 1–4. Q or Right Ctrl cycles through the family.
  - **Ibai** pushes crates.
  - **Irati** reads trail marks.
  - **Mama Lur** hops low fences.
  - **Papa Aitor** digs through soft soil.
- **Trail marks (optional):** When Irati leads the family onto the diamond, or you switch to her while standing on it, she reads its clue automatically. Marks are never required to finish a maze, but their clues reveal the safe answer at water crossings.
- **Help (?):** The **?** button at the bottom of the family strip offers **Get a hint**, **Maze symbols**, **Trail map** and the language switch. The chosen info opens on top of the maze, and the clock and movement pause until you close it (Back to the maze, Esc, or a tap outside).
- **Get unstuck:** Use **Get a hint** from the **?** button, or restart with the round ↺ button at the top left of the maze screen. If a crate is pushed somewhere that makes the maze impossible to finish, the game says so and offers a restart button, just like when the clock runs out. Restarting preserves the stars collected in earlier mazes of the same run.

The longer mazes scroll left and right as the leader walks, like a side-scrolling platformer. The strip under the board shows where the leader, the lantern and the exit are. On phones the squares stay big enough for small fingers, so the maze also scrolls up and down; the ˄ ˅ arrows on the board glow when there is more maze above or below. Those edge arrows (‹ › ˄ ˅) are always on the board and are buttons too: tap or hold one to walk the leader that way. The game is best played with the phone sideways: a slim top row holds the restart button, the maze number, the speech bubble, the clock and the stars, the maze fills the rest of the screen and the family strip runs down the right edge, like a handheld console. Long messages scroll inside the bubble. On Android, starting a maze also switches to full screen and holds landscape.

The game starts in Euskara (Basque). To play in English, open the **?** help menu during a maze and pick **🌐 In English** (or **🌐 Euskaraz** to switch back); progress in the current visit is kept. Nothing is saved in the browser: reloading the page starts again in Euskara at the trail map, where any level can be picked.

All characters and artwork are original and drawn with inline SVG, so the game needs no image files.

## Run the tests

With Node.js 22 or newer, run `node --test`. The tests include a breadth-first solver (`test/solver.js`) that checks every maze can be completed.
