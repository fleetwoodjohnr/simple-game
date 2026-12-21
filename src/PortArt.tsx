import {
  Anchor,
  BookOpen,
  Compass,
  Coins,
  Landmark,
  Shield,
  TicketCheck,
  Wind,
  Wrench,
  ArrowUpRight
} from 'lucide-react'
import { board, colors } from '../server/board.js'

// All silhouettes share a baseline at (0,0), so they can also be used in the
// ledger and on the illustrated event cards.
export function Boat({ token = 0, color = '#a6362e' }: { token?: number; color?: string }) {
  return (
    <g stroke="#153b49" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-26 -9H29L18 2H-18Z" fill={color} />
      <path d="M-24 -6H24" stroke="#ffeab2" strokeWidth="2" />
      {token % 2 === 0 ? (
        <>
          <path d="M-2 -9V-44" strokeWidth="3" />
          <path d="M0 -39L14 -44 0 -46Z" fill={color} />
          <path d="M-6 -37L-25 -13H-6Z" fill="#fff8da" />
          <path d="M2 -36Q16 -27 21 -13H2Z" fill={color} />
          {token !== 0 && (
            <path d={token === 2 ? 'M14 -31V-12H27Z' : 'M-6 -22L-19 -13H-6Z'} fill="#f6bb56" />
          )}
        </>
      ) : (
        <>
          <path d="M-17 -10V-22H10L19 -10Z" fill="#fff1c9" />
          <path d="M-10 -22V-34H-3V-22" fill={color} />
          <path d="M-13 -16H7" strokeWidth="5" strokeDasharray="4 3" />
          {token === 3 && <path d="M-5 -23V-29H15L17 -23Z" fill="#ffd460" />}
          {token === 5 && <path d="M9 -22V-35L22 -26V-17" fill="none" strokeWidth="2.5" />}
          {token === 1 && <circle cx="-11" cy="-8" r="5" fill="none" strokeWidth="4" />}
        </>
      )}
    </g>
  )
}
function House({ color, level = 0, seed = 0 }: { color: string; level?: number; seed?: number }) {
  const h = 13 + level * 5 + (seed % 3) * 3
  return (
    <>
      <path d={'M-21 -11v-' + h + 'l21 10v' + h + 'Z'} fill="#fce2a8" />
      <path d={'M0 -1v-' + h + 'l21 -11v' + h + 'Z'} fill="#cb955d" />
      <g transform={'translate(0 ' + -h + ')'}>
        <path d="M-24 -11L-12 -28 12 -37 24 -12 0 0Z" fill={color} />
        <path d="M-24 -11L-12 -28 0 0Z" fill="#fff0c3" />
        <path
          d="M-12 -28L12 -37M-24 -11L-12 -28 0 0 24 -12"
          fill="none"
          stroke="#643e36"
          strokeWidth="2"
        />
        <circle cx="-12" cy="-15" r="3" fill="#345065" />
        {seed % 2 === 1 && <path d="M9 -24L8 -41H14V-27" fill="#614437" />}
        {level === 5 && (
          <path d="M0 -31V-57L18 -51 0 -44" stroke="#784733" strokeWidth="2" fill="#ffbd31" />
        )}
      </g>
      <path d="M-16 -8V-19L-8 -15V-5" fill="#285063" />
      {Array.from({ length: 1 + Math.floor(level / 2) }, (_, i) => (
        <path
          key={i}
          d="M4 -10L18 -17"
          transform={'translate(0 ' + -i * 8 + ')'}
          stroke="#25566a"
          strokeWidth="5"
          strokeDasharray="4 2"
        />
      ))}
    </>
  )
}
function Light() {
  return (
    <>
      <path d="M-17 0L-10 -68H10L17 0Z" fill="#fff1cb" stroke="#593f35" strokeWidth="2" />
      <path d="M-12 -57H12L13 -40H-13ZM-15 -26H15L16 -11H-16Z" fill="#d55137" />
      <path d="M5 -68H10L17 0H8Z" fill="#4f2a3438" />
      <path d="M-16 -71V-90L0 -104 16 -90V-71L21 -69V-64H-21V-69Z" fill="#1d4654" />
      <path d="M-10 -86H10V-73H-10Z" fill="#ffd769" />
      <path d="M0 -86V-73M-17 -90H17M0 -104V-113" stroke="#253d46" strokeWidth="3" />
      <path d="M-5 0V-10Q0 -16 5 -10V0" fill="#25404e" />
    </>
  )
}
function Crane() {
  return (
    <g stroke="#64432a" strokeWidth="2" strokeLinejoin="round">
      <path d="M-17 0L-8 -69H4L14 0H7L-3 -49 -10 0Z" fill="#e59a39" />
      <path d="M-36 -57L-36 -69H55L-20 -57Z" fill="#f9ba4b" />
      <path d="M-28 -69L-4 -86 49 -69M-4 -69V-86M41 -67V-34" fill="none" />
      <path d="M29 -35H54V-16H29Z" fill="#cf5133" />
      <path d="M-17 -54H6V-35H-17Z" fill="#ffce60" />
      <path d="M-12 -49H1V-42H-12Z" fill="#235469" />
    </g>
  )
}
function Pine() {
  return (
    <>
      <path d="M0 0V-25" stroke="#654831" strokeWidth="4" />
      <path d="M-14 -8L-7 -20H-11L0 -43 11 -20H7L14 -8Z" fill="#25765b" />
      <path d="M0 -43L11 -20H7L14 -8H0Z" fill="#114e4b" />
    </>
  )
}
export function LandmarkArt({ i, level }: { i: number; level: number }) {
  const b = board[i]
  if (b.kind === 'site') return <House color={b.color} level={level} seed={i} />
  if (!i)
    return (
      <g transform="scale(.59)">
        <Light />
      </g>
    )
  if (b.kind === 'ferry') return <Boat token={3} color="#236f93" />
  if (b.kind === 'market')
    return (
      <>
        <path d="M-18 -6V-34M18 -6V-34" stroke="#694730" strokeWidth="4" />
        <path d="M-21 -1H21V-16H-21Z" fill="#b57844" />
        <path d="M-25 -20L-16 -38H16L25 -20Z" fill="#c14232" />
        <path d="M-12 -20L-8 -38M12 -20L8 -38" strokeWidth="7" stroke="#ffe8b5" />
      </>
    )
  if (b.kind === 'jail')
    return (
      <>
        <path d="M-22 -2V-38H-15V-31H-9V-38H-2V-31H5V-38H12V-31H18V-38H23V-2Z" fill="#6b7477" />
        <path d="M-14 -2V-24H14V-2" fill="#173240" />
        <path d="M-10 -24V-2M0 -24V-2M10 -24V-2" stroke="#c4b89c" strokeWidth="4" />
      </>
    )
  if (b.kind === 'utility' && i === 13)
    return (
      <>
        <path d="M-4 0L0 -32 4 0Z" fill="#30566a" />
        <g className="mill">
          <path
            d="M0 -32L-4 -55 2 -55 0 -32 19 -21 16 -15 0 -32 -20 -18 -23 -23Z"
            fill="#f6faf4"
            stroke="#346370"
            strokeWidth="2"
          />
          <circle cy="-32" r="4" fill="#bd402b" />
        </g>
      </>
    )
  const Icon = (
    {
      anchor: Anchor,
      fund: BookOpen,
      fortune: Compass,
      transfer: Shield,
      tax: Landmark,
      utility: Wind
    } as Record<string, typeof Anchor>
  )[b.kind]
  const color =
    b.kind === 'fortune'
      ? '#823957'
      : b.kind === 'fund'
        ? '#277251'
        : b.kind === 'tax'
          ? '#a44231'
          : '#174e6b'
  return (
    <g transform="translate(0 -17)">
      <circle r="22" fill={color} stroke="#ecc673" strokeWidth="3" />
      <Icon x="-14" y="-14" size={28} stroke="#fff3c8" />
    </g>
  )
}
function Pier() {
  return (
    <>
      <path d="M-84 0L0 -43 84 0V11L0 54 -84 11Z" fill="#93543c" />
      <path d="M-84 0L0 -43 84 0 0 43Z" fill="#f0be72" />
      <path d="M-48 -18L25 20M-34 -26L40 13M-63 -8L12 31" stroke="#b27446" strokeWidth="3" />
    </>
  )
}
export function Scenery() {
  return (
    <g pointerEvents="none">
      <g transform="translate(328 383)">
        <Pier />
        <g transform="translate(-38 -5)">
          <Pine />
        </g>
        <g transform="translate(-14 0) scale(1.08)">
          <Light />
        </g>
        <g transform="translate(28 6)">
          <House color="#c94a2d" />
        </g>
        <g transform="translate(-32 16) scale(.65)">
          <Pine />
        </g>
      </g>
      <g transform="translate(779 382)">
        <Pier />
        <g transform="translate(-29 -16) scale(1.13)">
          <Crane />
        </g>
        <g transform="translate(28 6)">
          <House seed={2} color="#156c72" />
        </g>
        <g transform="translate(-22 14)">
          <House color="#dd6435" />
        </g>
      </g>
      <g transform="translate(423 464) scale(1.2)" className="bobbing">
        <Boat color="#e66742" />
      </g>
      <g transform="translate(679 448) scale(-1 1)" className="bobbing">
        <Boat color="#dc9d32" token={5} />
      </g>
      <g transform="translate(557 549)">
        <Pier />
        <g transform="translate(-30 -6)">
          <House seed={1} color="#d34f2c" />
        </g>
        <g transform="translate(5 -6)">
          <House level={3} color="#1d7278" />
        </g>
        <g transform="translate(28 13)">
          <House color="#e67d32" />
        </g>
        <g transform="translate(54 0)">
          <Pine />
        </g>
        <g transform="translate(-50 1)">
          <Pine />
        </g>
      </g>
      <path
        d="M403 307q10 -4 19 4q5 -12 17 -12M693 295q10 -4 19 4q5 -12 17 -12M374 271q9 -2 14 4q3 -9 12 -9"
        fill="none"
        stroke="#fff7ce"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </g>
  )
}
const events: Record<string, typeof Coins> = {
  pass: TicketCheck,
  jail: Shield,
  credit: Coins,
  fine: Landmark,
  repairs: Wrench,
  anchor: Anchor
}
export function EventArt({ action }: { action: string }) {
  const Icon = events[action] ?? ArrowUpRight
  return (
    <svg aria-hidden viewBox="0 0 240 90" className="eventart">
      <circle cx="120" cy="50" r="41" fill="#ffce76" />
      <path d="M0 73Q30 50 70 67T150 64T240 65V90H0Z" fill="#479697" />
      <g transform="translate(41 78) scale(.65)">
        <Light />
      </g>
      <g transform="translate(201 76) scale(.8)">
        <Boat color="#c34235" />
      </g>
      <Icon x="95" y="20" size={50} stroke="#724026" />
      <path d="M0 78Q40 65 92 76T174 77T240 77V90H0Z" fill="#1a5d6c" />
    </svg>
  )
}
export function ShipIcon({ i, token }: { i: number; token: number }) {
  return (
    <svg viewBox="-31 -50 62 56" width={34} height={32} aria-hidden>
      <Boat token={token} color={colors[i]} />
    </svg>
  )
}
