# Simple Games 0.9.0

Chess now tells you how well you played.

- Play the coach: a new button on the Chess tile. After each move the coach grades it, from Best move to Blunder, says what it allows and names a better one. Take back a mistake and try again, or ask for a hint when you are stuck. Choose the CPU's level as usual.
- Game recap: when any chess game ends, go through it move by move with a grade and a note for each. It shows accuracy for both players, a graph of who was winning, your mistakes with better moves on the board, and up to three things to work on with a lesson for each. It works on phones too.
- Grades come from the built-in engine and are estimates. It is good at spotting lost pieces and short tactics, and can misjudge deep sacrifices.
- Saved games from 0.3.0 or later can be resumed.

# Simple Games 0.8.0

Checkers joins the collection.

- Checkers: American rules on a 3D or flat 2D board. Play the CPU on Very easy, Easy, Standard or Hard, share the screen, or play someone on a phone at http://simple-games.local.
- Assist mode works as it does in chess: on your turn a coach suggests up to three good moves with reasons, marks them on the board, and gives strategy tips. Players on phones get their own advice.
- Jumps are required, as in the standard rules. A new house rule makes them optional, with an End turn button for stopping partway through a run of jumps.
- On the 3D chessboard, the letters and numbers now face you when you play Black.
- The library shows its six games in two rows. Saved games from 0.3.0 or later can be resumed.

# Simple Games 0.7.0

Sea Battle joins the collection.

- Sea Battle: hide five ships, then take turns to find and sink the other fleet. Play the CPU on Easy, Standard or Hard, share the screen, or play someone on a phone at http://simple-games.local. Each device receives only its own fleet.
- Choose the firing rule when you set up the table: one shot each, fire again after a hit, or a salvo with one shot for each ship still afloat.
- Play on a 3D sea or a flat 2D board. Phones start in 2D and aim with one tap before firing with the next.
- The library fits five games. Saved games from 0.3.0 or later can be resumed.

# Simple Games 0.6.0

Harbor Exchange gives you more choice, and shows where the money goes.

- Pass on a property: when you land on an open site you can now buy it, auction it, or pass and leave it unowned. The No auctions house rule still removes auctions altogether.
- The bank no longer runs out of houses or hotels. A property still holds up to four houses, then one hotel.
- The new Properties window replaces the Deeds list and opens on anyone's turn. See every captain's properties by district, what is missing and who has it, current rents and the rent after the next building. Build, sell and mortgage from the same place on your turn.
- See payments happen: coins cross the board, each boat shows what it gained or paid, and the panel says who paid whom and why. Cash totals now change when the boat arrives, not before.
- CPU turns pause a little longer after a payment, and wait for long card trips to finish.
- Matches saved in 0.3.0 or later can be resumed.

# Simple Games 0.5.1

- Chess lesson progress, the mute setting and the 2D or 3D board choice are now kept when you close the desktop app. Earlier versions started fresh each time.
- Lessons finished in an earlier version are not carried over. Saved games are unaffected.

# Simple Games 0.5.0

Phones can join the table.

- Turn on **Let phones join** when you invite players, then open http://simple-games.local on any phone or computer using the same Wi-Fi. The IP address is shown as a backup.
- This fixes invites that showed an address only the host computer could open.
- The switch is off until you turn it on, and is remembered after that. There is no password, so use it on networks you trust. Other devices can join a table, but only the host computer can start, resume or replace saved games.
- On Fedora and other Linux systems with firewalld, the app asks for your password once to let phones through. Windows and macOS may show their own firewall prompt.

# Simple Games 0.4.0

Chess gets friendlier to newcomers.

- Very easy: a new chess CPU level below Easy that plays mostly random moves.
- Assist mode for chess: on your turn a coach suggests up to three good moves with reasons, marks them on the board, and gives strategy tips for the position. Turn it on when you set up the table.

# Simple Games 0.3.0

Chess arrives, and Harbor Exchange is rebuilt.

- Harbor Exchange now plays by the classic property-trading rules: eight colour districts, ferry lines, utilities, houses, hotels, auctions, trades, mortgages and jail, with $1500 to start and $200 for passing Home Port.
- A new 3D board with tumbling dice and boats that sail space by space. Title deeds open from any square, and the space bar rolls.
- House rules: jackpot, double pay on Home Port, no auctions, no rent from jail, starting cash and round limits.
- Chess against a person or a CPU, on a 3D or 2D board.
- Learn chess: every piece, the special rules, strategy, openings, tactics and endgames, with moves to try.
- Board games no longer ask you to pass the screen between turns, and stay visible when they end.

**Harbor Exchange matches saved by 0.1.0 or 0.2.0 cannot be resumed.** Start a new match. Card game saves are unaffected.

# Simple Games 0.2.0

Harbor Exchange has a new, original 40-space board. Choose a boat, roll two dice and build up six waterfront districts. Visit the ferries, utilities and markets, or bid at auction. Trade sites, cash and release passes with other captains.

- Harbor Fortune and Community Fund add 32 cards. Taxes, fines and repair bills fill the pot. Collect it at Free Anchorage.
- Roll doubles for another move. Three doubles in a row send you to Port Jail. Pay a bond, use a pass or try for doubles to leave.
- Build evenly up to a tower, mortgage open sites and budget $6 per site for crew wages each turn.
- Continue a saved 0.1.0 match on its original board. A new match or rematch uses the expanded board.
- Use the gear in the library to check for stable releases or turn off automatic checks.

## Installing and updating

If you have 0.1.0, install 0.2.0 manually once. Choose the Windows x64 setup program, Linux x86-64 AppImage, DEB or RPM, or the Mac DMG for Apple silicon (arm64) or Intel (x64).

Windows and Linux check GitHub daily and download future stable releases in the background. Quit normally to install a downloaded update. Your operating system may ask for permission. macOS checks for new versions and opens the download page for manual installation.

The installers have no publisher certificate or Apple notarization. SHA256SUMS.txt lists the checksums for installers, block maps and update manifests. Players only need the installer for their system.

# Simple Games 0.1.0

First desktop release with Hearts, Spite & Malice and Harbor Exchange.

- Play solo or mix human seats with Easy, Standard and Hard CPUs.
- Share a screen with private handoffs or play in separate windows on the same computer.
- Resume an unfinished match for each game, including auctions and trade offers.

The host accepts localhost connections only. Installers are unsigned by a publisher and macOS builds are not notarized.
