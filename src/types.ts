export type Id = 'hearts' | 'spite' | 'harbor'
export type Meta = {
  id: Id
  name: string
  minPlayers: number
  maxPlayers: number
  options: { key: string; label: string; choices: { label: string; v: number }[] }[]
}
export type Seat = {
  name: string
  kind: 'cpu' | 'guest' | 'local'
  level: string
  mine: boolean
  online: boolean
}
type Session = {
  phase: 'home' | 'lobby' | 'game' | 'over'
  catalog: Meta[]
  saves: Partial<Record<Id, { at: number; unreadable: boolean }>>
  warning: string
  revision: number
  host: boolean
  hostOnline: boolean
  resume: boolean
  options: Record<string, number>
  seats: Seat[]
  you: number
  handoff: boolean
  awaiting: number[]
  result?: { title: string; lines: string[] }
}
type Hearts = {
  id: 'hearts'
  priv?: { hand: string[]; passing: boolean; legal: string[] }
  pub: {
    phase: string
    round: number
    turn: number
    dir: number
    target: number
    scores: number[]
    takenPts: number[]
    heartsBroken: boolean
    trick: { seat: number; card: string }[]
    sweep?: { winner: number; pts: number }
    lastRound: number[]
    shooter: number
  }
}
export type Pile = { count: number; top: string | null; need?: number }
type Spite = {
  id: 'spite'
  priv?: {
    hand: string[]
    legal: {
      payoff: number[]
      hand: Record<number, number[]>
      discard: Record<number, number[]>
      canPass: boolean
    }
  }
  pub: {
    turn: number
    build: Pile[]
    payoff: Pile[]
    discards: Pile[][]
    stock: number
    log: string[]
    handCounts: number[]
  }
}
export type PortState = {
  round: number
  turn: number
  die: number
  phase: string
  traded: boolean
  log: string[]
  lots: { owner: number; level: number }[]
  players: { cash: number; pos: number; out: boolean }[]
  auction?: { bidder: number; high: number; next: number }
  trade?: { to: number; give: number; want: number; cash: number }
  debt?: { amount: number; to: number }
}
type Harbor = { id: 'harbor'; pub: PortState; priv?: { upgrades: number[] } }
export type State = Session & (Hearts | Spite | Harbor)
export type GameProps<I extends Id> = { s: Extract<State, { id: I }>; act: Send }
export type Send = (m: { t: string; [k: string]: unknown }) => void
