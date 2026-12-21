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
      'Chart your course',
      'Start with $900. Earn $90 on each forward crossing of Home Port and $40 at markets. Roll two dice. Doubles grant another roll after management. Three consecutive doubles send you to Port Jail. The last solvent captain wins.'
    ],
    [
      'Port Jail',
      'Visit freely on a normal landing. Patrol and certain cards detain you. Use a pass, pay $50, or attempt doubles. A third failed attempt costs $50 and you sail the rolled distance. Release doubles give no extra roll.'
    ],
    [
      'The pot',
      'Harbor Fortune and Community Fund cards can move your boat or change your cash. Taxes, card fines and repairs go into the pot. Land at Free Anchorage to collect it all.'
    ],
    [
      'Buy and collect',
      'Buy unclaimed sites or auction them, starting at half price with $10 bid increments. Passing withdraws you. Rent starts at one fifth of list price and doubles for an unmortgaged district. Ferries earn $35 per active line you own. Utilities earn 5× the dice total, or 12× with both.'
    ],
    [
      'Develop and trade',
      'Build evenly across an entire district, up to four levels and a premium tower. Sell levels evenly for half cost. Once per turn you may exchange cash, passes and multiple sites. Clear all buildings from a district before trading or mortgaging its sites.'
    ],
    [
      'Finances',
      'Crew wages cost $6 per owned site per turn. Mortgages raise half the price, suspend rent and cost 55% of list to redeem. Mortgages follow the deed. If sales and mortgages cannot cover a bill, pay what you can and return all sites to the port.'
    ]
  ],
  classic: [
    [
      'Stay solvent',
      'Start with $500. Roll one die to sail clockwise. Each of the six landmarks pays $60. The last player still in business wins.'
    ],
    [
      'Buy or auction',
      'Buy an open site at list price or start bidding at half price. Bids rise by $10. Passing takes you out of this auction. The last bidder wins.'
    ],
    [
      'Collect rent',
      'Visitors pay a quarter of the list price. Each of two possible upgrades costs half the price and adds another quarter in rent. Holding all three sites in a district adds another quarter.'
    ],
    [
      'Trade and manage',
      'After landing, upgrade your sites and make up to one trade offer per turn. Upgrades stay with a traded site.'
    ],
    [
      'Port dues',
      'Starting in round 11, pay $10 before rolling. Dues rise by $10 each round. To cover a debt, sell sites back for half their list price and half the cost of upgrades. If you still owe money, you go bankrupt.'
    ]
  ]
}
export function Rules({ id, classic }: { id: Id; classic?: boolean }) {
  return (
    <div className="rules">
      {rules[id === 'harbor' && classic ? 'classic' : id].map(([title, text]) => (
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
export function Invite() {
  const [msg, set] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin)
      set('Copied')
    } catch {
      set('Select the address to copy')
    }
    setTimeout(() => set(''), 2400)
  }
  return (
    <>
      <p>
        Open this address in another browser tab on this computer. Choose <strong>Join table</strong>{' '}
        before the host starts the game.
      </p>
      <div className="url row spread">
        <code>{location.origin}</code>
        <button className="icon" aria-label="Copy link" onClick={copy}>
          {msg === 'Copied' ? <Check /> : <Copy size={18} />}
        </button>
      </div>
      {msg && <small role="status">{msg}</small>}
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
