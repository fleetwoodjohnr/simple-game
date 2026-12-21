# Simple Games

An offline desktop collection for Linux, Windows and macOS. Play against CPUs, share a screen, or open several browser windows on the same computer.

[Download Simple Games](https://github.com/fleetwoodjohnr/simple-game/releases/latest)

![Simple Games library with three illustrated games](docs/library.png)

| Game | Seats | Goal |
|---|---|---|
| Hearts | 4–6 | Avoid hearts and the queen of spades or shoot the moon. Play to 50 or 100. |
| Spite & Malice | 2–6 | Clear a payoff pile of 10, 15 or 20 cards. Kings and jokers are wild. |
| Harbor Exchange | 2–6 | Buy, auction, trade and improve waterfront businesses. Collect the pot and be the last solvent captain. |

Select the book next to a game for its rules. The times on the library tiles are estimates.

## Harbor Exchange

![Harbor Exchange with four players, dice, an interactive harbor and the shared pot](docs/harbor.png)

Pick a boat in the lobby. Select any of the 40 spaces to see its rules, price, rent and occupants. The zoom buttons enlarge the map or fit it back into the window. Select a captain to inspect their portfolio.

Each captain starts with $900. Roll two dice, collect $90 for crossing Home Port and buy open sites or send them to auction. Build across complete districts, collect ferry and utility rent, and trade sites, cash and release passes. Set aside $6 in wages per site at the end of your turn. Sell levels or mortgage sites to cover a shortfall.

Doubles earn another roll. Three consecutive doubles send you to Port Jail. Use a pass, post a $50 bond, or try for doubles on up to three turns. After the third miss, pay the bond and move. A regular visit to jail is free.

Harbor Fortune and Community Fund each have 16 original cards. Taxes and the amounts actually paid for fines and repairs feed a shared pot. Land on Free Anchorage to claim it. Rent, crew wages and jail bonds stay out of the pot.

The [movement report](docs/odds.md) includes the exact two-dice matrix and a simulation of one million turns with card moves, doubles and detention. Hard CPUs use the observed landing frequencies to value sites.

## Desktop updates

**Install 0.2.0 manually if you have 0.1.0.** Existing 24-space saves use the original rules until the match ends. Rematches and new games use the new board.

The desktop app checks [GitHub Releases](https://github.com/fleetwoodjohnr/simple-game/releases/latest) daily for stable updates. Open **Updates** using the library gear to see the installed version, check now, view progress or turn off automatic checks. Windows and Linux verify the download and install when you quit. A DEB or RPM update may require an administrator prompt. On macOS, use **Downloads** to install the new DMG manually. Builds have no publisher certificate or Apple notarization.

Playing works offline. Update checks need internet access. Browser guests have no update controls.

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
- `npm run odds` regenerates the two matrices, movement report and CPU visit data. `npm run balance` plays 10,000 seeded Harbor Exchange matches for two to six seats.
- `xvfb-run -a npm run test:feed` checks corrupt and valid downloads and installation on quit using a temporary Linux AppImage fixture.
- `npm run simulate -- 10` runs 10 complete CPU matches per combination of game, seats, options and difficulty profile.
- `npm run build`, `npx playwright install chromium --only-shell` and `npm run e2e` exercise the browser interface.
- `npm run test:desktop` checks the Electron application, including shutdown and resume. On headless Linux, run it under `xvfb-run -a`. Set GAMES_EXECUTABLE to exercise a packaged binary.
- `npm run dist` builds for the current OS with electron-builder. Linux packaging needs rpmbuild and the libraries required by FPM. CI builds Linux AppImage, DEB and RPM, Windows x64 NSIS and macOS arm64 and x64 DMGs. The builds have no publisher certificate or Apple notarization.

## Releases

Push the version change and changelog to main. The build workflow runs tests, packages each platform, checks the file names, sizes and SHA-512 hashes against each update manifest, and uploads installers with their update data. Once it passes, tag that commit with the matching version (for example, `v0.2.0`) and push the tag. Run **Prepare a release draft** on main with the successful build run ID. It collects the artifacts, adds SHA256SUMS.txt and checks each uploaded digest. Review the draft before publishing it as a stable release. Keep the manifests and block maps attached so installed clients can update.

## Design and credits

React renders the catalog, lobby and tables. The local server resolves actions and sends a separate WebSocket snapshot to each window. Each game implements creation, restoration, public and private views, legal turns, CPU decisions and results. The game state is serialized as JSON after every accepted action.

The Hearts and Spite & Malice engines, card utilities, CPU helpers, and parts of the lobby, save, reconnect and simulation logic were adapted from [Party Station](https://github.com/fleetwoodjohnr/party-station). See [its MIT notice](LICENSE.party-station). Harbor Exchange is an original game. Fraunces and DM Sans are bundled locally under their SIL Open Font Licenses in resources. Simple Games is [MIT licensed](LICENSE).
