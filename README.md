# Simple Games

An offline desktop collection for Linux, Windows and macOS. Play against CPUs, share a screen, or open several browser windows on the same computer.

[Download Simple Games](https://github.com/fleetwoodjohnr/simple-game/releases/latest)

![Simple Games library with three illustrated games](docs/library.png)

| Game | Seats | Goal |
|---|---|---|
| Hearts | 4–6 | Avoid hearts and the queen of spades or shoot the moon. Play to 50 or 100. |
| Spite & Malice | 2–6 | Clear a payoff pile of 10, 15 or 20 cards. Kings and jokers are wild. |
| Harbor Exchange | 2–6 | Buy, auction, trade and improve waterfront businesses. Survive rising port dues and be the last solvent player. |

Select the book next to a game for its rules. The times on the library tiles are estimates.

## Playing together

1. Choose **Play**. The lobby fills the minimum seats with Standard CPUs. Pick Easy, Standard or Hard separately for each opponent.
2. For one screen, change a CPU to **Local** or choose **Add player**. Name the players. Each person reveals their hand after a handoff.
3. For separate windows, expand **Invite another window** and choose **Open player window**. Set the guest name in the upper right and choose **Join table**. Guests replace a CPU first. Add more CPUs if desired.
4. Choose **Start game**. Everyone can see the table. Only the controlling window receives a private hand. Keep other windows out of sight on a shared display.

The desktop app hosts one table on a temporary port bound to 127.0.0.1. The invite works only on that computer while the app is open. Play with trusted local users. The app has no accounts, and anyone using the same computer can access the local save files.

## Saves and disconnections

The host saves each move into its application data folder under `saves`. Use **Save & exit** to return to the library. **Resume** restores the match, including the current phase. Rejoin guest seats in their original order or assign offline seats to CPUs or shared controls. Starting a new game of the same type replaces its single previous save. Finished games offer a rematch.

Reloading a guest tab will normally reconnect its seat. If a guest closes a window during play, the host can choose a replacement. If the desktop app closes, reopen it and resume, then invite guests using the new address.

## Development

Use Node.js 24 and npm. Run `npm ci` and then `npm start` for Electron. For browser development use `npm run dev` and open the printed address (default port 4173, configurable with PORT). The browser-only host uses `~/.simple-games/saves` and a separate set of saves.

- `npm test` checks rules, private views, handoffs, reconnection and persistence.
- `npm run simulate -- 10` runs 10 complete CPU matches per combination of game, seats, options and difficulty profile.
- `npm run build`, `npx playwright install chromium --only-shell` and `npm run e2e` exercise the browser interface.
- `npm run test:desktop` checks the Electron application, including shutdown and resume. On headless Linux, run it under `xvfb-run -a`. Set GAMES_EXECUTABLE to exercise a packaged binary.
- `npm run dist` builds for the current OS with electron-builder. Linux packaging needs rpmbuild and the libraries required by FPM. CI builds Linux AppImage, DEB and RPM, Windows x64 NSIS and macOS arm64 and x64 DMGs. The builds have no publisher certificate or Apple notarization.

## Design and credits

React renders the catalog, lobby and tables. The local server resolves actions and sends a separate WebSocket snapshot to each window. Each game implements creation, restoration, public and private views, legal turns, CPU decisions and results. The game state is serialized as JSON after every accepted action.

The Hearts and Spite & Malice engines, card utilities, CPU helpers, and parts of the lobby, save, reconnect and simulation logic were adapted from [Party Station](https://github.com/fleetwoodjohnr/party-station). See [its MIT notice](LICENSE.party-station). Harbor Exchange is an original game. Fraunces and DM Sans are bundled locally under their SIL Open Font Licenses in resources. Simple Games is [MIT licensed](LICENSE).
