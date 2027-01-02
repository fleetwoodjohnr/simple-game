# Simple Games

An offline desktop collection for Linux, Windows and macOS. Play against CPUs, share a screen, or let friends join from their phones over your Wi-Fi.

[Download Simple Games](https://github.com/fleetwoodjohnr/simple-game/releases/latest)

![Simple Games library with six illustrated games](docs/library.png)

| Game | Seats | Goal |
|---|---|---|
| Hearts | 4–6 | Avoid hearts and the queen of spades or shoot the moon. Play to 50 or 100. |
| Spite & Malice | 2–6 | Clear a payoff pile of 10, 15 or 20 cards. Kings and jokers are wild. |
| Harbor Exchange | 2–6 | Buy, auction, trade and build on a waterfront property board. Be the last solvent captain. |
| Chess | 2 | Checkmate the other king. Play a person or the CPU, or take the lessons. |
| Checkers | 2 | Jump and take every enemy piece, or leave them without a move. Play a person or the CPU. |
| Sea Battle | 2 | Hide your fleet, then find and sink the other one first. |

Select the book next to a game for its rules. The times on the library tiles are estimates.

## Harbor Exchange

![Harbor Exchange on its 3D board with houses, hotels and boats](docs/harbor.png)

A property-trading game with the classic rules on an original harbor board: 40 spaces, eight colour districts, four ferry lines, two utilities, houses and hotels, auctions, trades, mortgages and jail. Each captain starts with $1500 and collects $200 for passing Home Port.

Press **Roll dice** or the space bar. Select any space to see its title deed and to build, sell or mortgage. When you land on an open site you can buy it, auction it, or pass and leave it unowned. **Properties** opens at any time and shows what each captain owns by district, what is missing, and on your turn the buttons to build, sell or mortgage. **Trade** makes an offer. When money changes hands, coins cross the board and the panel shows who paid whom and why. Drag the board to turn it, scroll to zoom, or switch to the top view. **All spaces** below the board lists every square for keyboard use.

The host can set starting cash and a 20 or 40 round limit, and switch on house rules: a Free Anchorage jackpot, double pay for landing on Home Port, no auctions, and no rent from jailed owners.

Two differences from the classic rules: only the player whose turn it is can propose a trade, and the bank never runs out of houses or hotels.

The [movement report](docs/odds.md) includes the exact two-dice matrix and a simulation of one million turns. Hard CPUs use the landing frequencies to value sites.

## Chess

![Chess against the CPU on a 3D board](docs/chess.png)

Play a friend on one screen or in two windows, or play the CPU on Very easy, Easy, Standard or Hard. Very easy plays mostly random moves, for a first game. All the rules are enforced, including castling, en passant, promotion, repetition and the fifty-move rule. You can resign or offer a draw, turn the board, and switch to a flat 2D board that works from the keyboard. The CPU is a casual opponent, not a tournament engine.

Set **Assist mode** to **Moves and strategy** when you set up the table to play with a coach. On each of your turns it lists up to three good moves with a reason for each, marks the first on the board, and gives strategy tips: threats to deal with, the opening you are in, and what to aim for next. Select another suggestion to mark that one instead. You still make every move yourself. In a match between two people, both get advice on their own turn.

### Play the coach

Choose **Play the coach** on the library tile, or set **Assist mode** to **Coach grades my moves**. Nothing is suggested up front. After each of your moves the coach grades it as a book move, best move, excellent, good, inaccuracy, mistake or blunder, says what it allows, and names a better one. **Take back** undoes your move and the CPU's reply so you can try again, and **Show hint** lists good moves for the current turn. Between two people, both get grades but moves stand.

### Game recap

![A chess recap with a blunder explained, accuracy for both players and a graph of who was winning](docs/recap.png)

When a chess game ends, choose **Game recap**. It grades every move by both players, usually in a few seconds, and shows accuracy, a graph of who was winning and how many moves earned each grade. **Next mistake** steps through yours, and **Show better** puts the better move on the board. **Where to improve** lists up to three things that cost you most, each with an example from the game and a lesson to take. The recap is available until you start a rematch or return to the library.

Grades and accuracy are estimates from the built-in engine, which looks about four moves ahead, counting both sides. It is good at spotting lost pieces, short tactics and quick checkmates, and it can misjudge a deep sacrifice or a subtle move.

## Learn chess

![A knight lesson on the 3D board](docs/learn.png)

Choose **Learn chess** on the library tile. Lessons cover the board, each piece, special rules, strategy, six openings, tactics puzzles and basic endgames. Your progress is kept on this computer.

## Checkers

![Checkers on a 3D board with kings on both sides and assist mode on](docs/checkers.png)

American checkers on an eight-by-eight board. Black moves first. Checkers move one square diagonally forward and jump over an enemy piece to take it. A checker that reaches the far row becomes a king, which also moves backward. Take every piece, or leave your opponent without a move, to win. The same position three times, or forty moves each with no jump and no checker moved, is a draw.

If you can jump, you must, and the same piece keeps jumping while it can. Select each jump in turn. To play more casually, switch on the house rule **Jumps are optional** when you set up the table. You may then ignore a jump, or choose **End turn** partway through a run of jumps.

The CPU plays on Very easy, Easy, Standard or Hard, and **Assist mode** works as it does in chess, with advice worked out on each player's own device. Computers start with the 3D board and phones with the flat one.

## Sea Battle

![Sea Battle on its 3D board with hits, misses and two sunk ships](docs/seabattle.png)

Each player hides five ships on a ten-by-ten sea: a Carrier (5 squares), Battleship (4), Cruiser (3), Submarine (3) and Destroyer (2). You start with a random layout. Select a ship, then a square to move it there, select it again to turn it, or choose **Shuffle**. Choose **Ready** when it suits you.

Then take turns firing. The large board shows the waters under fire and the small map shows the other side. A flame marks a hit, a white ring marks a miss, and you are told when a ship goes down. With a mouse, select a square to fire. On a touchscreen the first tap aims, and a second tap or the **Fire** button fires.

Under **Firing**, the host can choose one shot each, another shot after every hit, or a salvo with one shot for each of your ships still afloat. Computers start with the 3D board and phones with the flat one. Switch at any time; each device remembers its own choice. Use the 2D board to play from the keyboard.

A phone that joins at **http://simple-games.local** is sent only its own fleet. On a shared screen, pass the computer when asked.

## Desktop updates

**Install manually if you have 0.1.0.** Harbor Exchange matches saved by 0.1.0 or 0.2.0 cannot be resumed in 0.3.0, because the board and rules changed. Start a new match. Hearts and Spite & Malice saves carry over.

The desktop app checks [GitHub Releases](https://github.com/fleetwoodjohnr/simple-game/releases/latest) daily for stable updates. Open **Updates** using the library gear to see the installed version, check now, view progress or turn off automatic checks. Windows and Linux verify the download and install when you quit. A DEB or RPM update may require an administrator prompt. On macOS, use **Downloads** to install the new DMG manually. Builds have no publisher certificate or Apple notarization.

Playing works offline. Update checks need internet access. Browser guests have no update controls.

## Playing together

1. Choose **Play**. The lobby fills the minimum seats with Standard CPUs. Pick Easy, Standard or Hard separately for each opponent. Chess and checkers add Very easy.
2. For one screen, change a CPU to **Local** or choose **Add player**. Name the players. In the card games and Sea Battle, each person reveals their hand or fleet after a handoff.
3. For phones, expand **Invite players** and turn on **Let phones join**. On a phone using the same Wi-Fi, open **http://simple-games.local**. For another window on this computer, choose **Open player window**. Set the guest name in the upper right and choose **Join table**. Guests replace a CPU first. Add more CPUs if desired.
4. Choose **Start game**. Everyone can see the table. Only the controlling window receives a private hand or fleet. Keep other windows out of sight on a shared display.

The app has no accounts. Until you turn on **Let phones join**, it accepts connections only from this computer. While it is on, anyone on your network can open the address and take a seat, so use it on networks you trust. Other devices can only join: starting, resuming and replacing saved games stays on the host computer. The switch is remembered until you turn it off.

### If a phone cannot connect

- Check that it is on the same Wi-Fi as the computer, not mobile data or a guest network. Some public and guest networks keep devices apart.
- Type the whole address, including `http://`. If the name does not open, use the IP address shown below it. Android 11 and older cannot open `.local` names.
- On Fedora and other systems with firewalld, turning on the switch asks for your password once. It allows mDNS and redirects port 80 to the game's port, 47646, in the current firewall zone. Turning the switch off removes the redirect and leaves mDNS allowed. If you move to a network in another zone, choose **Allow** when the app says the firewall is blocking phones.
- On Linux without firewalld, or if something else uses port 80, the address ends in `:47646`. With another firewall, allow TCP 47646 and UDP 5353 yourself.
- On Windows and macOS, allow Simple Games when the system firewall asks. On Windows, choose private networks.
- Only one computer on a network can use the name at a time. Use the IP address for a second one.

## Saves and disconnections

The host saves each move into its application data folder under `saves`. Use **Save & exit** to return to the library. **Resume** restores the match, including the current phase. Rejoin guest seats in their original order or assign offline seats to CPUs or shared controls. Starting a new game of the same type replaces its single previous save. Finished games offer a rematch.

Reloading a guest tab will normally reconnect its seat. If a guest closes a window during play, the host can choose a replacement. If the desktop app closes, reopen it and resume, then ask guests to join again.

## Development

Use Node.js 24 and npm. Run `npm ci` and then `npm start` for Electron. For browser development use `npm run dev` and open the printed address (default port 4173, configurable with PORT). The browser-only host uses `~/.simple-games/saves` and a separate set of saves.

- `npm test` checks rules, private views, handoffs, reconnection and persistence.
- `npm run odds` regenerates the two matrices, movement report and CPU visit data. `npm run balance` plays 10,000 seeded Harbor Exchange matches for two to six seats.
- `server/engine.js` is the chess CPU, and `src/coach.js` turns its best moves into assist mode's advice, move grades and the recap in web workers. `npm test` checks its move generator against published node counts and plays every lesson position.
- `server/checkers.js` holds the checkers rules and CPU, and `src/checkersCoach.js` its assist mode. `npm test` checks its moves against published node counts too.
- `xvfb-run -a npm run test:feed` checks corrupt and valid downloads and installation on quit using a temporary Linux AppImage fixture.
- `npm run simulate -- 10` runs 10 complete CPU matches per combination of game, seats, options and difficulty profile.
- `npm run build`, `npx playwright install chromium --only-shell` and `npm run e2e` exercise the browser interface.
- `npm run test:desktop` checks the Electron application, including shutdown and resume. On headless Linux, run it under `xvfb-run -a`. Set GAMES_EXECUTABLE to exercise a packaged binary.
- `npm run dist` builds for the current OS with electron-builder. Linux packaging needs rpmbuild and the libraries required by FPM. CI builds Linux AppImage, DEB and RPM, Windows x64 NSIS and macOS arm64 and x64 DMGs. The builds have no publisher certificate or Apple notarization.

## Releases

Push the version change and changelog to main. The build workflow runs tests, packages each platform, checks the file names, sizes and SHA-512 hashes against each update manifest, and uploads installers with their update data. Once it passes, tag that commit with the matching version (for example, `v0.2.0`) and push the tag. Run **Prepare a release draft** on main with the successful build run ID. It collects the artifacts, adds SHA256SUMS.txt and checks each uploaded digest. Review the draft before publishing it as a stable release. Keep the manifests and block maps attached so installed clients can update.

## Design and credits

React renders the catalog, lobby and tables. [Three.js](https://threejs.org) draws the 3D boards and [chess.js](https://github.com/jhlywa/chess.js) referees chess; their licences are in resources. The local server resolves actions and sends a separate WebSocket snapshot to each window. Each game implements creation, restoration, public and private views, legal turns, CPU decisions and results. The game state is serialized as JSON after every accepted action.

The Hearts and Spite & Malice engines, card utilities, CPU helpers, and parts of the lobby, save, reconnect and simulation logic were adapted from [Party Station](https://github.com/fleetwoodjohnr/party-station). See [its MIT notice](LICENSE.party-station). Harbor Exchange uses the familiar property-trading mechanics with its own name, board, cards and art. Fraunces and DM Sans are bundled locally under their SIL Open Font Licenses in resources. Simple Games is [MIT licensed](LICENSE).
