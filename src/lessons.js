// Every lesson is a position. `line` is stepped through move by move; `goal` asks for one move
// ('mate', 'check', or a list of accepted moves). tests/chess.test.js plays all of them.
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export const chapters = [
  {
    title: 'The basics',
    lessons: [
      {
        id: 'board',
        title: 'The board and the goal',
        fen: START,
        text: [
          'Chess is played on 8 files (a to h) and 8 ranks (1 to 8). Each square has a name, such as e4. A light square sits at each player’s right-hand corner.',
          'White moves first and players take turns, one piece per turn. You win by checkmate: the enemy king is attacked and has no way out.',
          'Try it. Select any piece to see where it can go.'
        ]
      },
      {
        id: 'setup',
        title: 'Setting up and piece values',
        fen: START,
        text: [
          'Rooks go in the corners, then knights, then bishops. The queen starts on her own colour (white queen on light d1), the king beside her. Eight pawns stand in front.',
          'Rough values help you judge a trade: pawn 1, knight 3, bishop 3, rook 5, queen 9. The king is priceless, because losing it is losing the game.'
        ]
      }
    ]
  },
  {
    title: 'The pieces',
    lessons: [
      {
        id: 'pawn',
        title: 'Pawn',
        fen: '4k3/8/8/3p4/4P3/8/6P1/4K3 w - - 0 1',
        goal: ['e4d5'],
        hint: 'Pawns capture one square diagonally forward.',
        praise: 'Captured! A pawn moves straight ahead but takes on the diagonal.',
        text: [
          'Pawns move one square forward, or two from their starting square. They never move backwards.',
          'They capture differently from how they move: one square diagonally forward.',
          'Your turn: capture the black pawn.'
        ]
      },
      {
        id: 'knight',
        title: 'Knight',
        fen: '4k3/8/8/2p5/8/3N4/2PPP3/4K3 w - - 0 1',
        goal: ['d3c5'],
        hint: 'Two squares one way, then one to the side.',
        praise: 'Well jumped. The knight is the only piece that leaps over others.',
        text: [
          'The knight moves in an L: two squares in one direction and then one to the side. It jumps over anything in the way.',
          'Knights are strongest near the centre, where they reach eight squares. “A knight on the rim is dim.”',
          'Your turn: take the pawn with your knight.'
        ]
      },
      {
        id: 'bishop',
        title: 'Bishop',
        fen: '4k3/8/8/6p1/8/8/8/2B1K3 w - - 0 1',
        goal: ['c1g5'],
        hint: 'Follow the diagonal up and to the right.',
        praise: 'Good. A bishop stays on one colour for the whole game.',
        text: [
          'The bishop slides any number of squares diagonally, and cannot jump.',
          'Each side has one light-squared and one dark-squared bishop. Together they are a strong pair.',
          'Your turn: take the pawn.'
        ]
      },
      {
        id: 'rook',
        title: 'Rook',
        fen: '4k3/p7/8/8/8/8/8/R3K3 w - - 0 1',
        goal: ['a1a7'],
        hint: 'Rooks travel in straight lines.',
        praise: 'Straight up the file. Rooks love open files and the seventh rank.',
        text: [
          'The rook slides any number of squares along a rank or file.',
          'It is weak while boxed in and powerful once files open. Two rooks working together are worth more than a queen.',
          'Your turn: take the pawn.'
        ]
      },
      {
        id: 'queen',
        title: 'Queen',
        fen: '4k3/8/8/7p/8/8/8/3QK3 w - - 0 1',
        goal: ['d1h5'],
        hint: 'The pawn is on a diagonal from your queen.',
        praise: 'Captured, and notice that your queen now gives check too.',
        text: [
          'The queen combines rook and bishop: any distance, straight or diagonal.',
          'She is your most valuable attacker. Bring her out too early and the enemy gains time by chasing her.',
          'Your turn: take the pawn.'
        ]
      },
      {
        id: 'king',
        title: 'King',
        fen: '4k3/8/8/8/8/8/3p4/4K3 w - - 0 1',
        goal: ['e1d2'],
        hint: 'Your king is attacked. The attacker is unprotected.',
        praise: 'Safe again. A king may capture any unprotected piece next to it.',
        text: [
          'The king moves one square in any direction. It may never move onto an attacked square.',
          'Keep it sheltered early on. In the endgame it becomes a fighting piece.',
          'Your turn: the black pawn is attacking your king. Deal with it.'
        ]
      }
    ]
  },
  {
    title: 'Special rules',
    lessons: [
      {
        id: 'castling',
        title: 'Castling',
        fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',
        goal: ['e1g1', 'e1c1'],
        hint: 'Select the king, then the square two to its left or right.',
        praise: 'Castled. The king is tucked away and a rook has joined the game.',
        text: [
          'Once per game the king may move two squares toward a rook, and the rook hops to the other side of it.',
          'Allowed only if neither has moved, the squares between are empty, and the king is not in check, passing through check or landing in it.',
          'Your turn: castle either side.'
        ]
      },
      {
        id: 'enpassant',
        title: 'En passant',
        fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2',
        goal: ['e5d6'],
        hint: 'Capture diagonally onto the empty square behind the black pawn.',
        praise: 'That is en passant, French for “in passing”.',
        text: [
          'Black’s pawn has just advanced two squares and landed beside yours.',
          'You may capture it as if it had moved only one, but only on your very next turn.',
          'Your turn: capture it.'
        ]
      },
      {
        id: 'promotion',
        title: 'Promotion',
        fen: '8/4P1k1/8/8/8/8/8/4K3 w - - 0 1',
        goal: ['e7e8q'],
        hint: 'Push the pawn to the last rank and pick a queen.',
        praise: 'A new queen. Passed pawns decide many games.',
        text: [
          'A pawn reaching the far side becomes a queen, rook, bishop or knight.',
          'You can have two queens or more.',
          'Your turn: promote to a queen.'
        ]
      },
      {
        id: 'check',
        title: 'Check',
        fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1',
        goal: 'check',
        hint: 'Put your queen on a line that reaches the black king.',
        praise: 'Check! Black has to answer it immediately.',
        text: [
          'A king under attack is in check and its owner must deal with it at once.',
          'Your turn: give check with your queen.'
        ]
      },
      {
        id: 'escape',
        title: 'Getting out of check',
        fen: '4r1k1/8/8/8/8/8/3B1P2/4K3 w - - 0 1',
        goal: ['d2e3'],
        hint: 'Put the bishop between the rook and your king.',
        praise: 'Blocked. You could also have stepped aside.',
        text: [
          'There are three ways out of check: move the king, capture the attacker, or block the line.',
          'Your turn: block the rook with your bishop.'
        ]
      },
      {
        id: 'checkmate',
        title: 'Checkmate',
        fen: '6k1/8/6K1/8/8/8/8/Q7 w - - 0 1',
        goal: 'mate',
        hint: 'Your king already guards f7, g7 and h7.',
        praise: 'Checkmate. The king is attacked and cannot escape.',
        text: ['Checkmate is check with no way out. It ends the game.', 'Your turn: find a mate in one.']
      },
      {
        id: 'stalemate',
        title: 'Stalemate and draws',
        fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',
        text: [
          'Black is to move, is not in check, and has no legal move. That is stalemate, and the game is drawn. Watch for it when you are winning.',
          'Games are also drawn by agreement, when neither side has enough material to mate, when a position appears three times, or after fifty moves each with no capture or pawn move.'
        ]
      }
    ]
  },
  {
    title: 'Strategy',
    lessons: [
      {
        id: 'centre',
        title: 'Control the centre',
        fen: START,
        line: [
          ['e4', 'A pawn in the centre attacks d5 and f5, and opens lines for the queen and a bishop.'],
          ['e5', 'Black claims an equal share.'],
          ['d4', 'Two central pawns side by side are ideal if you can keep them.'],
          ['exd4', 'Black trades to break them up.'],
          ['Qxd4', 'White recovers the pawn, but the queen can now be chased.'],
          ['Nc6', 'Black develops and attacks the queen in one move.']
        ],
        text: [
          'The four middle squares are the high ground. Pieces placed there reach both sides of the board.',
          'Step through the moves.'
        ]
      },
      {
        id: 'develop',
        title: 'Develop your pieces',
        fen: START,
        line: [
          ['e4', 'Opens the way.'],
          ['e5', 'So does Black.'],
          ['Nf3', 'Knights before bishops is a good habit. This one attacks e5.'],
          ['Nc6', 'Defends e5 while developing.'],
          ['Bc4', 'The bishop eyes f7, Black’s weakest point.'],
          ['Bc5', 'Black mirrors.'],
          ['Nc3', 'Another piece out. Each move should bring something new into play.'],
          ['Nf6', 'Both sides are nearly ready to castle.']
        ],
        text: [
          'In the opening, get knights and bishops out quickly. Avoid moving the same piece twice or bringing the queen out early.',
          'Step through the moves.'
        ]
      },
      {
        id: 'safety',
        title: 'Keep your king safe',
        fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 1',
        line: [
          ['O-O', 'The king hides behind three unmoved pawns and the rook comes to f1.'],
          ['O-O', 'Black does the same.']
        ],
        text: [
          'Castle early, usually in the first ten moves.',
          'Think twice before pushing the pawns in front of your castled king: every advance leaves a hole that never closes.'
        ]
      },
      {
        id: 'structure',
        title: 'Pawn structure',
        fen: '4k3/pp3ppp/8/3p4/8/2P5/P1P2PPP/4K3 w - - 0 1',
        text: [
          'Pawns cannot go back, so their shape lasts.',
          'Doubled pawns (c2 and c3) get in each other’s way. An isolated pawn (a2, or Black’s d5) has no neighbour pawn to defend it, so pieces must.',
          'A passed pawn, with no enemy pawn able to stop it, is a great asset in the endgame.'
        ]
      },
      {
        id: 'thinking',
        title: 'Before every move',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        text: [
          'Ask: what did their last move attack? Then look at every check, capture and threat, for both sides.',
          'When ahead in material, trade pieces and keep pawns. When behind, keep pieces on and look for chances.',
          'Here it is Black’s turn. White threatens mate on f7. Can you stop it? Try …Nf6 or …g6.'
        ]
      }
    ]
  },
  {
    title: 'Openings',
    lessons: [
      {
        id: 'italian',
        title: 'Italian Game',
        fen: START,
        line: [
          ['e4', 'King’s pawn.'],
          ['e5', 'The classical reply.'],
          ['Nf3', 'Attacks e5.'],
          ['Nc6', 'Defends it.'],
          ['Bc4', 'The Italian bishop, aimed at f7.'],
          ['Bc5', 'Black does likewise.'],
          ['c3', 'Prepares d4 to build a big centre.'],
          ['Nf6', 'Attacks e4.'],
          ['d3', 'A quiet, solid setup: castle next and improve slowly.']
        ],
        text: ['One of the oldest openings and a fine first choice: natural moves and quick castling.']
      },
      {
        id: 'ruy',
        title: 'Ruy Lopez',
        fen: START,
        line: [
          ['e4', 'King’s pawn.'],
          ['e5', 'Matched.'],
          ['Nf3', 'Attacks e5.'],
          ['Nc6', 'Defends.'],
          ['Bb5', 'Pressures the defender of e5.'],
          ['a6', 'Asks the bishop what it wants.'],
          ['Ba4', 'Keeps the tension.'],
          ['Nf6', 'Counterattacks e4.'],
          ['O-O', 'e4 can wait; the king cannot.'],
          ['Be7', 'Black prepares to castle too.']
        ],
        text: ['The Spanish Game builds long-term pressure and is a favourite at every level.']
      },
      {
        id: 'sicilian',
        title: 'Sicilian Defence',
        fen: START,
        line: [
          ['e4', 'White takes the centre.'],
          ['c5', 'Black fights for d4 from the side.'],
          ['Nf3', 'Preparing d4.'],
          ['d6', 'Controls e5.'],
          ['d4', 'Opening the game.'],
          ['cxd4', 'Black swaps a wing pawn for a centre pawn.'],
          ['Nxd4', 'White has space and quick development.'],
          ['Nf6', 'Attacks e4.'],
          ['Nc3', 'Defends it.'],
          ['a6', 'The Najdorf: stops pieces landing on b5 and prepares to expand.']
        ],
        text: ['Black’s most combative answer to 1.e4. Expect unbalanced, attacking games.']
      },
      {
        id: 'french',
        title: 'French Defence',
        fen: START,
        line: [
          ['e4', 'King’s pawn.'],
          ['e6', 'Modest, but it prepares a strike.'],
          ['d4', 'White takes both centre squares.'],
          ['d5', 'Black hits back at once.'],
          ['Nc3', 'Defends e4.'],
          ['Nf6', 'Attacks it again.'],
          ['Bg5', 'Pins the knight to the queen.'],
          ['Be7', 'Breaks the pin.']
        ],
        text: [
          'A sturdy defence. Black’s light-squared bishop is slow to get out, the price of solidity.'
        ]
      },
      {
        id: 'gambit',
        title: 'Queen’s Gambit',
        fen: START,
        line: [
          ['d4', 'Queen’s pawn.'],
          ['d5', 'Matched.'],
          ['c4', 'Offers a wing pawn to lure Black away from the centre.'],
          ['e6', 'Declined: Black keeps d5 supported.'],
          ['Nc3', 'More pressure on d5.'],
          ['Nf6', 'Defends it.'],
          ['Bg5', 'Pins the defender.'],
          ['Be7', 'Unpins.'],
          ['e3', 'Frees the other bishop and finishes the setup.']
        ],
        text: ['Not a true sacrifice: White can usually win the pawn back.']
      },
      {
        id: 'london',
        title: 'London System',
        fen: START,
        line: [
          ['d4', 'Queen’s pawn.'],
          ['d5', 'Matched.'],
          ['Bf4', 'The bishop gets out before the pawn chain closes.'],
          ['Nf6', 'Development.'],
          ['e3', 'Supports d4.'],
          ['c5', 'Black challenges the centre.'],
          ['c3', 'White builds a solid pyramid.'],
          ['Nc6', 'More pressure.'],
          ['Nd2', 'Then Ngf3, Bd3 and castle.']
        ],
        text: ['An easy setup to learn: White plays much the same moves against most replies.']
      }
    ]
  },
  {
    title: 'Tactics',
    lessons: [
      {
        id: 'fork',
        title: 'The fork',
        fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
        goal: ['d5c7'],
        hint: 'Which square lets your knight reach both the king and the rook?',
        praise: 'Forked! The king must move and the rook falls.',
        text: ['A fork attacks two things at once. Knights are superb at it.', 'Your turn.']
      },
      {
        id: 'pin',
        title: 'The pin',
        fen: '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1',
        goal: ['f1b5'],
        hint: 'Line your bishop up with the knight and the king behind it.',
        praise: 'Pinned. The knight cannot legally move.',
        text: [
          'A pinned piece cannot move without exposing something more valuable behind it.',
          'Your turn: pin the knight.'
        ]
      },
      {
        id: 'skewer',
        title: 'The skewer',
        fen: '8/8/8/q3k3/8/8/8/6KR w - - 0 1',
        goal: ['h1h5'],
        hint: 'Check the king along the rank it shares with the queen.',
        praise: 'Skewered. The king steps aside and the queen is yours.',
        text: [
          'A skewer is a pin in reverse: the valuable piece is in front and must move, exposing the one behind.',
          'Your turn: win the queen.'
        ]
      },
      {
        id: 'discovered',
        title: 'Discovered attack',
        fen: '4k3/1q6/8/8/4N3/8/8/4R1K1 w - - 0 1',
        goal: ['e4d6'],
        hint: 'Move the knight so it checks the king too, and hits the queen.',
        praise: 'Double check! The king must move, and then your knight takes the queen.',
        text: [
          'Moving one piece can uncover an attack from another behind it.',
          'Your turn: your rook is waiting behind the knight.'
        ]
      },
      {
        id: 'backrank',
        title: 'Back-rank mate',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        goal: 'mate',
        hint: 'Black’s own pawns trap the king.',
        praise: 'Mate. Give your own king an escape square in your games.',
        text: ['A king stuck behind unmoved pawns can be mated by a single rook or queen.', 'Your turn.']
      },
      {
        id: 'scholar',
        title: 'The four-move mate',
        fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
        goal: 'mate',
        hint: 'f7 is defended only by the king.',
        praise: 'Scholar’s mate. Black needed …g6 or …Qe7 a move earlier.',
        text: ['Beginners fall for this often, so learn to spot it from both sides.', 'Your turn.']
      }
    ]
  },
  {
    title: 'Endgames',
    lessons: [
      {
        id: 'queenmate',
        title: 'Mating with a queen',
        fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1',
        goal: 'mate',
        hint: 'Put the queen right beside their king, protected by yours.',
        praise: 'Mate. Drive the king to the edge, then bring your own king up.',
        text: [
          'With king and queen against king: shrink the enemy king’s space with the queen, march your king closer, then mate. Beware stalemate.',
          'Your turn.'
        ]
      },
      {
        id: 'rookmate',
        title: 'Mating with a rook',
        fen: '6k1/8/6K1/8/8/8/8/R7 w - - 0 1',
        goal: 'mate',
        hint: 'The kings face each other. Check along the back rank.',
        praise: 'Mate. Facing kings is the pattern to aim for.',
        text: [
          'Use the rook to fence the king in, and your king to take away squares. Mate comes when the two kings stand face to face.',
          'Your turn.'
        ]
      },
      {
        id: 'opposition',
        title: 'Opposition and promotion',
        fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
        line: [
          ['Kd6', 'The king steps to the side, leading its pawn.'],
          ['Kd8', 'Black takes the opposition: kings facing with one square between.'],
          ['e6', 'Advancing.'],
          ['Ke8', 'Blocking the pawn.'],
          ['e7', 'No check, so Black must give way.'],
          ['Kf7', 'Forced.'],
          ['Kd7', 'The queening square is covered. e8=Q comes next.']
        ],
        text: [
          'In king and pawn endings, your king should go in front of the pawn.',
          'When the kings face each other with one square between, whoever must move gives ground.'
        ]
      }
    ]
  }
]
export const lessons = chapters.flatMap((c) => c.lessons)
