import { Anchor, Coins, Landmark, Shield, TicketCheck, Wrench, ArrowUpRight } from 'lucide-react'
import { colors } from '../server/board.js'

// Flat silhouettes for the captain list and the illustrated event cards.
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
const events: Record<string, typeof Coins> = {
  pass: TicketCheck,
  jail: Shield,
  credit: Coins,
  fine: Landmark,
  repairs: Wrench,
  payEach: Coins,
  collectEach: Coins,
  nearest: Anchor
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
