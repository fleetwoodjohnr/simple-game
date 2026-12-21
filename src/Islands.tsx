import { useState, useRef, useEffect } from 'react'
import { Minus, Plus, Maximize2 } from 'lucide-react'
import { board, colors, rent, tokens, payoff } from '../server/board.js'
import { Boat, LandmarkArt, Scenery } from './PortArt'
import { Modal } from './Common'
import type { PortProps } from './types'

const position = (i: number) => {
  const [a, b] = i < 10 ? [10 - i, 10] : i < 20 ? [0, 20 - i] : i < 30 ? [i - 20, 0] : [10, i - 30]
  return [560 + 50 * (a - b), 83 + 30 * (a + b)]
}
const path = 'M-50 0L0 -30 50 0 0 30Z'
const tags: Record<string, string> = {
  start: 'Start',
  jail: 'Jail',
  anchor: 'Pot',
  market: '+$40',
  fortune: 'Fortune',
  fund: 'Fund',
  transfer: 'Patrol'
}
const order = board.map((_, i) => i).sort((i, j) => position(i)[1] - position(j)[1])
const pips = [
  [0, 0],
  [-1, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, 0],
  [1, 0]
]
const faces = [[], [0], [1, 2], [1, 0, 2], [1, 2, 3, 4], [0, 1, 2, 3, 4], [1, 2, 3, 4, 5, 6]]
function Cube({ n, x }: { n: number; x: number }) {
  return (
    <g transform={'translate(' + x + ' 380)'}>
      <g className="cube">
        <rect x="-36" y="-27" width={72} height={72} fill="#cea367" rx="14" />
        <rect
          x="-36"
          y="-36"
          width={72}
          height={72}
          fill="#fff7db"
          stroke="#e6c399"
          strokeWidth="2"
          rx="14"
        />
        {faces[n].map((i) => (
          <circle
            key={i}
            cx={pips[i][0] * 19}
            cy={pips[i][1] * 19}
            r={6}
            fill={n === 1 ? '#c44332' : '#153e3e'}
          />
        ))}
      </g>
    </g>
  )
}
export function Islands({ s }: { s: PortProps['s'] }) {
  const { pub: g, seats } = s
  const [zoom, setZoom] = useState(1)
  const [site, inspect] = useState<number>()
  const [hover, target] = useState<number>()
  const scroller = useRef<HTMLDivElement>(null)
  const selected = site ?? hover ?? g.players[g.turn].pos
  const b = board[selected],
    l = g.lots[selected]
  useEffect(() => {
    const el = scroller.current!
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
    el.scrollTop = (el.scrollHeight - el.clientHeight) / 2
  }, [zoom])
  function info(i: number) {
    const b = board[i],
      lot = g.lots[i]
    if (!b.price)
      return b.kind === 'tax' ? '$' + b.amount + ' to pot' : b.kind === 'anchor' ? '$' + g.pot : ''
    if (lot.owner === -1) return '$' + b.price
    return (
      seats[lot.owner].name +
      ' · ' +
      (lot.mortgaged ? 'Mortgaged' : '$' + rent(g.lots, i, g.dice[0] + g.dice[1] || 7) + ' rent')
    )
  }
  return (
    <div className="chart">
      <div className="charthead row spread">
        <h1>Harbor Exchange</h1>
        <div className="row zoom">
          <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>
            <Minus size={17} />
          </button>
          <button onClick={() => setZoom(1)} aria-label="Fit board">
            <Maximize2 size={17} />
          </button>
          <button aria-label="Zoom in" disabled={zoom >= 2.5} onClick={() => setZoom(zoom + 0.5)}>
            <Plus size={17} />
          </button>
        </div>
      </div>
      <div ref={scroller} className="mapwindow">
        <svg
          className="islandmap"
          viewBox="0 0 1120 748"
          style={{ width: zoom * 100 + '%', height: zoom === 1 ? '100%' : 'auto' }}
          aria-label="Harbor Exchange board"
        >
          <defs>
            <linearGradient id="ocean" x2="0.22" y2="1">
              <stop stopColor="#65c8bf" />
              <stop offset="1" stopColor="#176783" />
            </linearGradient>
            <pattern id="waves" width="140" height="67" patternUnits="userSpaceOnUse">
              <g className="waves" fill="none" stroke="#cafff3" strokeWidth="2">
                <path d="M5 9q8 5 16 0t16 0M77 44q14 5 28 0M95 34h8M56 64h12" />
              </g>
            </pattern>
          </defs>
          <path
            d="M10 383L560 53 1110 383V401L560 733 10 401Z"
            fill="#8b442d"
            stroke="#412f24"
            strokeWidth="7"
          />
          <path d="M10 392L560 723 1110 392" stroke="#edb26d" strokeWidth="3" fill="none" />
          <path
            d="M10 383L560 53 1110 383 560 713Z"
            fill="url(#ocean)"
            stroke="#e8bd76"
            strokeWidth="8"
          />
          <path
            d="M104 383L560 109 1016 383 560 657Z"
            fill="url(#waves)"
            stroke="#afdec0"
            strokeWidth="9"
          />
          <Scenery />
          <g textAnchor="middle" pointerEvents="none">
            <path
              d="M437 257H683L662 286 683 315H437L458 286Z"
              stroke="#fdd288"
              strokeWidth="3"
              fill="#174954"
            />
            <text x="560" y="277" fontSize="16" fontWeight="750" letterSpacing="2" fill="#ffeabc">
              POT
            </text>
            <text x="560" y="306" fontFamily="Fraunces" fontSize="32" fontWeight="650" fill="#ffda82">
              ${g.pot}
            </text>
            <g key={g.rollId}>
              <Cube x={514} n={g.dice[0] || 1} />
              <Cube x={606} n={g.dice[1] || 1} />
            </g>
            <text x="560" y="465" fill="#ffffe0" style={{ fontSize: 23, fontWeight: 750 }}>
              {g.rollId ? 'Roll · ' + (g.dice[0] + g.dice[1]) : 'Ready to sail'}
            </text>
          </g>
          {order.map((i) => {
            const [x, y] = position(i),
              b = board[i],
              lot = g.lots[i],
              occupied = g.players[g.turn].pos === i
            return (
              <g
                transform={'translate(' + x + ' ' + y + ')'}
                key={i}
                role="button"
                tabIndex={0}
                className="dock"
                aria-label={b.name + ' ' + info(i)}
                onClick={() => inspect(i)}
                onMouseEnter={() => target(i)}
                onMouseLeave={() => target(undefined)}
                onFocus={() => target(i)}
                onBlur={() => target(undefined)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    inspect(i)
                  }
                }}
              >
                <path
                  d={path}
                  stroke="#794a32"
                  strokeWidth="2"
                  fill={
                    occupied ? '#ffd26c' : lot.mortgaged ? '#acbab6' : !b.price ? '#f0cc92' : '#ffedc5'
                  }
                />
                <path d="M-45 0L0 27 45 0" stroke={b.color} strokeWidth="6" fill="none" />
                <g
                  transform="translate(0 3) scale(.81)"
                  opacity={lot.mortgaged ? 0.55 : 1}
                  pointerEvents="none"
                >
                  <g className={lot.owner >= 0 ? 'build-site' : ''} key={lot.owner + '-' + lot.level}>
                    <LandmarkArt i={i} level={lot.level} />
                  </g>
                </g>
                <g textAnchor="middle" pointerEvents="none">
                  <rect
                    x="-24"
                    y="4"
                    width="48"
                    height="17"
                    rx="6"
                    fill={lot.owner >= 0 ? colors[lot.owner] : '#163e41'}
                  />
                  <text y="17" fontWeight="800" fill="#fff9de" fontSize="13">
                    {lot.mortgaged
                      ? 'Loan'
                      : lot.owner >= 0
                        ? 'P' + (lot.owner + 1) + (lot.level ? ' · ' + lot.level : '')
                        : b.price
                          ? '$' + b.price
                          : tags[b.kind] || '−' + b.amount}
                  </text>
                </g>
                {(i === hover || occupied) && (
                  <path
                    className="edge"
                    d={path}
                    fill="none"
                    stroke={i === hover ? 'white' : '#ffb025'}
                    strokeWidth="5"
                    pointerEvents="none"
                  />
                )}
              </g>
            )
          })}
          {g.players.map((p, i) => {
            if (p.out) return null
            const [x, y] = position(p.pos)
            const fleet = g.players.filter((q) => !q.out && q.pos === p.pos)
            const j = fleet.indexOf(p),
              many = fleet.length > 2
            const dx =
              fleet.length === 1 ? 0 : ((j % 3) - (Math.min(fleet.length, 3) - 1) / 2) * (many ? 26 : 39)
            const dy = -9 - (j >= 3 ? 34 : 0)
            const motion = g.motion,
              steps = Math.abs(motion.steps)
            const route = Array.from({ length: steps + 1 }, (_, k) =>
              position((motion.start + Math.sign(motion.steps) * k + 40) % 40).join(' ')
            ).join(';')
            return (
              <g key={i} transform={'translate(' + x + ' ' + y + ')'} pointerEvents="none">
                {i === motion.seat && steps > 0 && (
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    key={motion.id}
                    values={route}
                    dur=".57s"
                    begin="indefinite"
                    className="voyage-motion"
                    ref={(el) => {
                      if (el && !el.hasAttribute('data-run')) {
                        el.setAttribute('data-run', '1')
                        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
                          (el as SVGAnimationElement).beginElement?.()
                      }
                    }}
                  />
                )}
                <g transform={'translate(' + dx + ' ' + dy + ') scale(' + (many ? 0.6 : 0.91) + ')'}>
                  <ellipse rx="34" ry="14" fill="#fff9cf" stroke={colors[i]} strokeWidth="4" />
                  <Boat token={p.token} color={colors[i]} />
                  <circle cx="20" cy="-35" r="12" fill={colors[i]} stroke="white" strokeWidth="2" />
                  <text x="20" y="-29" textAnchor="middle" fontSize="17" fontWeight="800" fill="white">
                    {i + 1}
                  </text>
                </g>
              </g>
            )
          })}
        </svg>
      </div>
      <button className="mapinfo" onClick={() => inspect(selected)}>
        {b.name} {info(selected) && ' · ' + info(selected)} <span>View details ›</span>
      </button>
      {site !== undefined && (
        <Modal title={b.name} close={() => inspect(undefined)}>
          <svg viewBox="-65 -77 130 92" height={112} aria-hidden>
            <LandmarkArt i={site} level={l.level} />
          </svg>
          {b.price ? (
            <>
              <h3>
                {b.district || b.name} · ${b.price}
              </h3>
              <p>
                {l.owner < 0 ? 'Open for purchase' : info(site)}
                {b.kind === 'site' ? ' · Level ' + l.level : ''}
              </p>
              <p>
                {b.kind === 'site'
                  ? 'Rent starts at $' +
                    b.price / 5 +
                    '. Build evenly across all three sites for $' +
                    b.build +
                    ' per level.'
                  : b.kind === 'utility'
                    ? 'Earn 5× the dice total, or 12× with both utilities.'
                    : 'Earn $35 per active ferry line.'}
              </p>
              <p>
                Mortgage ${b.price / 2} · Redeem ${payoff(site)}
              </p>
            </>
          ) : (
            <p>
              {(
                {
                  market: 'Collect $40 for your cargo.',
                  tax: 'Pay $' + b.amount + ' to the pot.',
                  anchor: 'Collect the entire $' + g.pot + ' pot.',
                  jail: 'Visitors are free. Detained captains may pay, use a pass or try for doubles.',
                  transfer: 'Go directly to Port Jail.',
                  start: 'Collect $90 each time you cross Home Port going forward.'
                } as Record<string, string>
              )[b.kind] || 'Draw the next ' + b.name + ' card.'}
            </p>
          )}
          {g.players.map(
            (p, j) =>
              !p.out &&
              p.pos === site && (
                <p key={j}>
                  {seats[j].name} · {tokens[p.token]}
                </p>
              )
          )}
        </Modal>
      )}
    </div>
  )
}
