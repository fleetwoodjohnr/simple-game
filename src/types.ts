export type Id = 'hearts' | 'spite' | 'harbor' | 'chess' | 'checkers' | 'seabattle'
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
  token: number
  mine: boolean
  online: boolean
}
type Session = {
  phase: 'home' | 'lobby' | 'game' | 'over'
  catalog: Meta[]
  saves: Partial<Record<Id, { at: number; unreadable: boolean }>>
  warning: string
  revision: number
  // On another device, which can join a table but not open one.
  remote: boolean
  lan?: { on: boolean; busy: boolean; url?: string; ip?: string; blocked?: boolean; error?: string }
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
export type Offer = {
  to: number
  give: number[]
  want: number[]
  givePass?: string
  wantPass?: string
  cash: number
}
export type Estate = {
  mortgage: number[]
  redeem: number[]
  upgrade: number[]
  demolish: number[]
  transfer: number[]
}
export type Voyage = {
  edition: 3
  rules: {
    cash: number
    rounds: number
    jackpot: number
    doubleStart: number
    noAuction: number
    jailNoRent: number
  }
  round: number
  turn: number
  phase: string
  log: string[]
  dice: [number, number]
  doubles: number
  rollId: number
  pot: number
  // Payments made by the latest move. `from` and `to` are seats, 'bank' or 'pot'.
  flow: {
    id: number
    list: { from: number | string; to: number | string; amount: number; reason: string }[]
  }
  players: { cash: number; out: boolean; pos: number; passes: string[]; token: number; jail: number }[]
  lots: { owner: number; level: number; mortgaged: boolean }[]
  auction?: { site: number; bidder: number; high: number; price: number }
  debts: { payer: number; amount: number; reason: string; to: string | number }[]
  trade?: Offer & { from: number; givePass: string | null; wantPass: string | null }
  motion: { id: number; seat: number; start: number; steps: number }
  event?: { key: string; title: string; description: string; action: string }
  winPot?: { id: number; seat: number; amount: number }
}
export type PortProps = { s: Session & { id: 'harbor'; pub: Voyage; priv?: Estate }; act: Send }
// Chess and checkers. Checkers adds the last three: see server/checkers.js.
export type Match = {
  fen: string
  white: number
  turn: number
  check: boolean
  offer: boolean
  history: string[]
  last: { from: string; to: string } | null
  captured: string[]
  ending: { winner: number | null; reason: string } | null
  steps?: [string, string][]
  chain?: string | null
  moves?: { from: string; to: string; jump: boolean }[]
}
export type ChessProps = {
  s: Session & { id: 'chess' | 'checkers'; pub: Match; priv?: object }
  act: Send
}
// `k` is the ship's place in the list in server/seabattle.js.
export type Ship = { at: number; down: boolean }
export type Afloat = Ship & { k: number; sunk: boolean }
export type Waters = {
  placed: boolean[]
  turn: number
  left: number
  pause: boolean
  over: boolean
  seas: { shots: { at: number; hit: boolean }[]; ships: Afloat[] }[]
  last: { from: number; at: number; hit: boolean; sunk: number | null } | null
}
export type SeaProps = {
  s: Session & { id: 'seabattle'; pub: Waters; priv?: { fleet: Ship[] | null } }
  act: Send
}
export type State = Session & (Hearts | Spite | PortProps['s'] | ChessProps['s'] | SeaProps['s'])
export type GameProps<I extends Id> = {
  s: Extract<Session & (Hearts | Spite), { id: I }>
  act: Send
}
export type Send = (m: { t: string; [k: string]: unknown }) => void
