import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, ExternalLink, X, BookOpen } from 'lucide-react'
import type { Id, State, Send } from './types'

export function Modal({
  title,
  close,
  children
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <div className="row spread">
          <h2 id="title">{title}</h2>
          <button autoFocus className="icon" aria-label="Close dialog" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
const rules = {
  hearts: [
    [
      'Aim low',
      'Each heart is worth one penalty point and the queen of spades is worth 13. The lowest total wins when someone reaches the target.'
    ],
    [
      'Pass three',
      'Pick three cards to send to the indicated seat. The direction changes each deal and includes a hold round. With five or six players, some low clubs and diamonds sit out.'
    ],
    [
      'Take tricks',
      'The lowest club opens. Follow the suit led if you can. The highest card in that suit wins the trick and leads next. On the first trick, avoid point cards if possible. You may lead hearts only once a heart has been played or you hold only hearts.'
    ],
    ['Shoot the moon', 'Take all 26 points in a deal and everyone else scores 26 instead.']
  ],
  spite: [
    [
      'Empty your payoff pile',
      'Be first to play your last payoff card. The number below each pile shows how many cards remain.'
    ],
    [
      'Build together',
      'Choose your payoff card, a card in hand or the top of one of your discard piles. Then choose a highlighted shared pile. Build from ace to queen. Kings and jokers stand in for any rank. Finished piles are recycled.'
    ],
    [
      'End your turn',
      'Keep playing as long as you like. Empty your hand for five more cards. To finish, select a card in hand and put it on one of your four discard piles. Draw back to five at the start of your next turn.'
    ]
  ],
  harbor: [
    [
      'Go around',
      'Start with $1500. Roll two dice and collect $200 each time you reach or pass Home Port. Doubles roll again. Three in a row send you to Port Jail. The last solvent captain wins.'
    ],
    [
      'Buy and collect',
      'When you land on an open site you can buy it, auction it to the highest bidder, or pass and leave it unowned. Visitors pay rent. Owning a whole colour district doubles bare rent. Ferry lines earn $25, $50, $100 or $200 by how many you own. Utilities earn 4× the dice, or 10× with both.'
    ],
    [
      'Build',
      'With a whole district you may add houses, then a hotel, evenly across its sites. The bank never runs out of either. Buildings sell back for half. Open Properties at any time to see what everyone owns and what each district still needs.'
    ],
    [
      'Trade and borrow',
      'On your turn you may trade deeds, cash and jail passes. Mortgage a deed for half its price; it then earns no rent. Redeeming costs 10% extra, as does receiving a mortgaged deed.'
    ],
    [
      'Port Jail',
      'Landing there normally is just a visit. When jailed, pay $50, use a pass or try for doubles. After a third miss you pay and move.'
    ],
    [
      'Going broke',
      'If you cannot pay after selling and mortgaging, you are out. Your deeds pass to whoever you owed. If you owed the bank, they are auctioned.'
    ],
    [
      'House rules',
      'The host can switch on a Free Anchorage jackpot, double pay for landing on Home Port, no auctions, no rent from jailed owners, other starting cash, or a round limit where the richest captain wins.'
    ]
  ],
  chess: [
    [
      'Checkmate',
      'White moves first. Attack the enemy king so that it cannot escape, capture the attacker or block. Choose Learn chess in the library for lessons on every piece and the main strategies.'
    ],
    [
      'Moving',
      'Select a piece, then a highlighted square. Castle by moving the king two squares. En passant and promotion are offered when legal.'
    ],
    [
      'Assist mode',
      'Switch it on when you set up the table. On your turn the coach suggests up to three good moves, says why, and gives strategy tips. Select a suggestion to mark it on the board, then make the move yourself.'
    ],
    [
      'Play the coach',
      'The coach grades each move you make, from Best move to Blunder, and says what went wrong and what was better. Against a CPU you can take a move back and try again. Choose Show hint if you are stuck.'
    ],
    [
      'Game recap',
      'When a game ends, choose Game recap to go through it move by move, see your mistakes and find out what to work on.'
    ],
    [
      'Draws',
      'Stalemate, too little material, threefold repetition and fifty moves without a capture or pawn move are draws. On your turn you may also offer a draw or resign.'
    ]
  ],
  checkers: [
    [
      'Take every piece',
      'Black moves first. Checkers move one square diagonally forward. Take all your opponent’s pieces, or leave them without a move, to win.'
    ],
    [
      'Jumping',
      'Jump over an enemy piece next to you when the square behind it is empty. If the same piece can jump again, keep going. If you can jump, you must. When several jumps are possible, choose any.'
    ],
    [
      'Kings',
      'A checker that reaches the far row becomes a king and its turn ends. Kings move and jump forward and backward, one square at a time.'
    ],
    [
      'Assist mode',
      'Switch it on when you set up the table. On your turn the coach suggests up to three good moves, says why, and gives strategy tips. Select a suggestion to mark it on the board, then make the move yourself.'
    ],
    [
      'House rule',
      'The host can make jumps optional. You may then ignore a jump, or choose End turn partway through a run of jumps.'
    ],
    [
      'Draws',
      'The same position three times, or forty moves each with no jump and no checker moved, is a draw. On your turn you may also offer a draw or resign.'
    ]
  ],
  seabattle: [
    [
      'Hide your fleet',
      'You have a Carrier (5 squares), Battleship (4), Cruiser (3), Submarine (3) and Destroyer (2). Select a ship, then a square to move it there. Select it again to turn it. Ships may touch but not overlap. Choose Ready when you are happy with the layout.'
    ],
    [
      'Take turns firing',
      'Select a square in the enemy waters. On a touchscreen, tap once to aim and again to fire. A flame marks a hit and a white ring marks a miss. The small map shows the other side of the battle.'
    ],
    ['Sink them all', 'You are told when a ship goes down. The first to sink all five ships wins.'],
    [
      'Firing',
      'The host picks one shot each, another shot after every hit, or a salvo with one shot for each of your ships still afloat.'
    ],
    [
      'Sharing a screen',
      'Each player sees only their own ships. Pass the screen when asked, or let the other player join from a phone.'
    ]
  ]
}
export function Rules({ id }: { id: Id }) {
  return (
    <div className="rules">
      {rules[id].map(([title, text]) => (
        <section key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </section>
      ))}
    </div>
  )
}
export function RulesButton({ name, open }: { name: string; open: () => void }) {
  return (
    <button
      className="icon rule"
      title={'How to play ' + name}
      aria-label={'How to play ' + name}
      onClick={open}
    >
      <BookOpen size={20} />
    </button>
  )
}
export function Invite({ s, send }: { s: State; send: Send }) {
  const [msg, set] = useState('')
  const { on, busy, url = '', ip, blocked, error } = s.lan ?? { on: false, busy: false }
  // The network may have changed since the address was last worked out.
  useEffect(() => {
    if (on) send({ t: 'lan' })
  }, [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      set('Copied')
    } catch {
      set('Select the address to copy')
    }
    setTimeout(() => set(''), 2400)
  }
  return (
    <>
      <label className="row phones">
        <input
          type="checkbox"
          checked={on}
          disabled={busy}
          onChange={(e) => send({ t: 'lan', on: e.target.checked })}
        />
        Let phones join
      </label>
      {on && url ? (
        <>
          <p>
            On a phone or computer using the same Wi-Fi, open this address in the browser. Choose{' '}
            <strong>Join table</strong> before the host starts the game.
          </p>
          <div className="url row spread">
            <code>{url}</code>
            <button className="icon" aria-label="Copy link" onClick={copy}>
              {msg === 'Copied' ? <Check /> : <Copy size={18} />}
            </button>
          </div>
          {msg && <small role="status">{msg}</small>}
          {ip && (
            <small>
              If that does not open, try <code>{ip}</code>
            </small>
          )}
        </>
      ) : (
        <p>
          Anyone on your Wi-Fi can then take a seat, without a password. Your computer may ask you to
          allow it.
        </p>
      )}
      {busy ? (
        <p role="status">Checking the network. Answer any permission prompt to continue.</p>
      ) : (
        on &&
        blocked && (
          <div className="offline row" role="alert">
            Your firewall is blocking phones.
            <button onClick={() => send({ t: 'lan', on: true })}>Allow</button>
          </div>
        )
      )}
      {error && <p role="alert">{error}</p>}
      <a className="btn primary" href="/" target="_blank" rel="noopener">
        <ExternalLink size={18} /> Open player window
      </a>
    </>
  )
}
export function Replacements({ s, send }: { s: State; send: Send }) {
  return (
    s.host &&
    s.seats.map((seat, i) =>
      seat.kind === 'guest' && !seat.online ? (
        <div className="offline row" key={i}>
          <strong>{seat.name} is offline</strong>
          <button onClick={() => send({ t: 'substitute', i })}>Use CPU</button>
          <button onClick={() => send({ t: 'substitute', i, local: true })}>Share screen</button>
        </div>
      ) : null
    )
  )
}
