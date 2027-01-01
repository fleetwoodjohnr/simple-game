// Party Station's single-table lifecycle, bot pump, timed transitions and
// per-client snapshots, adapted for guests and shared keyboard seats.
import { randomUUID } from 'node:crypto'
import { byId, modules, levels } from './registry.js'
import { botName } from './bots.js'
import { saves } from './saves.js'

const clean = (value) => (typeof value === 'string' ? value.trim().slice(0, 18) : '')
const catalog = modules.map(({ meta: { id, name, minPlayers, maxPlayers, options } }) => ({
  id,
  name,
  minPlayers,
  maxPlayers,
  options
}))
const send = (ws, msg) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(msg))
}
const makeSeat = (kind, name, owner = null) => ({ kind, name, owner, level: 'standard' })
const isIndex = (x) => Number.isInteger(x) && x >= 0 && x < 6
function validAction(id, a) {
  if (!a || typeof a.t !== 'string') return false
  if (id === 'hearts')
    return a.t === 'pass'
      ? Array.isArray(a.cards) && a.cards.length === 3 && a.cards.every((c) => typeof c === 'string')
      : a.t === 'play' && typeof a.card === 'string'
  if (id === 'spite')
    return (
      a.t === 'pass' ||
      (['play', 'discard'].includes(a.t) &&
        isIndex(a.to) &&
        a.to < 4 &&
        ((a.t === 'play' && a.from === 'payoff') || isIndex(a.i)))
    )
  return true
}

export function createLobby(dir, { pace = 700, lan, share } = {}) {
  const store = saves(dir),
    clients = new Map()
  let room = null,
    timer = null,
    revision = 0,
    warning = ''
  const connected = (token) => clients.get(token)?.readyState === 1
  const owned = (token) => room.seats.flatMap((s, i) => (s.owner === token ? [i] : []))
  const shared = (token) => owned(token).length > 1
  const current = (token) => {
    const seats = owned(token)
    return seats.length < 2
      ? (seats[0] ?? -1)
      : (room.game.awaiting().find((i) => seats.includes(i)) ?? -1)
  }
  // Only games with hidden hands need the "pass the screen" step.
  const secretive = (token) => shared(token) && !byId(room.id).open
  function snapshot(token) {
    const { remote } = clients.get(token)
    const common = {
      t: 'sync',
      catalog,
      saves: store.summaries(),
      warning,
      revision,
      remote,
      lan: remote ? undefined : lan
    }
    if (!room) return { ...common, phase: 'home' }
    const { id, phase, seats, options, game, host, resume } = room
    const view = {
      ...common,
      phase,
      id,
      options,
      resume: !!resume,
      host: token === host,
      hostOnline: connected(host),
      seats: seats.map(({ owner, ...seat }) => ({
        ...seat,
        mine: owner === token,
        online: seat.kind === 'cpu' || connected(owner)
      }))
    }
    if (!game) return view
    const you = current(token)
    const handoff = secretive(token) && you >= 0 && room.shown !== you
    return {
      ...view,
      you,
      handoff,
      awaiting: game.awaiting(),
      pub: game.pub(),
      result: game.over(),
      priv: you >= 0 && !handoff && !game.over() ? game.priv(you) : undefined
    }
  }
  function broadcast() {
    if (room?.id === 'harbor' && room.phase === 'lobby') {
      const used = new Set(room.seats.map((s) => s.token))
      for (const seat of room.seats) {
        if (seat.token == null) {
          seat.token = [0, 1, 2, 3, 4, 5].find((i) => !used.has(i))
          used.add(seat.token)
        }
      }
    }
    for (const [token, ws] of clients) send(ws, snapshot(token))
  }
  function stop() {
    clearTimeout(timer)
    timer = null
    room = null
    warning = ''
    revision++
  }
  function save() {
    try {
      if (room.phase === 'over') store.clear(room.id)
      else store.save(room)
      warning = ''
      return true
    } catch {
      warning = 'Could not update the local save. Check available disk space and folder permissions.'
      return false
    }
  }
  function pump() {
    clearTimeout(timer)
    timer = null
    const { game, seats } = room
    revision++
    if (game.over()) room.phase = 'over'
    if (room.shown !== current(room.host)) room.shown = -1
    save()
    broadcast()
    schedule()
  }
  function schedule() {
    if (timer || room?.phase !== 'game' || !room.seats.some((s) => connected(s.owner))) return
    const { game, seats } = room
    const p = game.awaiting().find((i) => seats[i].kind === 'cpu')
    const ms = game.pending?.()
    if (p === undefined && ms == null) return
    timer = setTimeout(
      () => {
        timer = null
        if (!room || room.game !== game || !seats.some((s) => connected(s.owner))) return
        if (p === undefined) game.tick()
        else {
          const move = game.botAct(p, seats[p].level)
          const result = game.act(p, move)
          if (result.err) {
            warning = result.err
            broadcast()
            return
          }
        }
        pump()
      },
      ms ?? pace * (game.slow?.() ?? 1)
    )
  }
  function unique(name, except = -1) {
    const taken = room.seats.filter((_, i) => i !== except).map((s) => s.name.toLowerCase())
    let n = name,
      j = 2
    while (taken.includes(n.toLowerCase())) n = name.slice(0, 15) + ' ' + j++
    return n
  }
  const cpu = () => makeSeat('cpu', botName(room.seats.map((s) => s.name)))
  function start() {
    const mod = byId(room.id)
    room.game = room.resume ? mod.restore(room, structuredClone(room.resume)) : mod.create(room)
    room.resume = null
    room.phase = 'game'
    room.shown = -1
    pump()
  }
  function command(token, m) {
    const error = (text) => send(clients.get(token), { t: 'error', text })
    const invalid = () => error('This action is no longer available.')
    const { remote } = clients.get(token)
    if (m.t === 'lan' && !remote) return void share?.(typeof m.on === 'boolean' ? m.on : undefined)
    // Saved games belong to this computer. Players on other devices only join.
    if (remote && (!room || m.t === 'recover')) return error('Waiting for the host.')
    if (!room) {
      const mod = byId(m.id)
      if (m.t !== 'open' || !mod) return invalid()
      const { options, minPlayers } = mod.meta
      const data = store.load(m.id)
      if (m.resume && (!data || data.unreadable)) return error('Unable to open this save.')
      if (data && !m.resume && !m.replace) return error('Choose Resume or confirm a new match.')
      room = {
        id: m.id,
        host: token,
        phase: 'lobby',
        options: Object.fromEntries(options.map((o) => [o.key, o.def])),
        seats: [makeSeat('local', clean(m.name) || 'Player 1', token)],
        shown: -1
      }
      if (m.resume) {
        room.options = { ...data.options }
        room.seats = data.seats.map((s) => ({ ...s, owner: s.kind === 'local' ? token : null }))
        room.resume = data.state
      }
      while (room.seats.length < minPlayers) room.seats.push(cpu())
      revision++
      broadcast()
      return
    }
    const { seats, id, game, phase } = room
    const meta = byId(id).meta
    const host = room.host === token
    if (!connected(room.host) && m.t === 'recover') {
      if (seats.some((s) => connected(s.owner)) && owned(token).length === 0) return invalid()
      // Save and reopen the lobby before assigning anyone else's hand.
      if (phase === 'game' && !save()) return broadcast()
      stop()
      broadcast()
      return
    }
    if (m.t === 'close' && host) {
      if (phase === 'game' && !save()) return broadcast()
      stop()
      broadcast()
      return
    }
    if (m.t === 'rematch' && phase === 'over' && host) {
      room.game = null
      room.phase = 'lobby'
      revision++
      broadcast()
      return
    }
    if (phase === 'lobby' && m.t === 'join' && !owned(token).length) {
      const name = clean(m.name)
      const seat = makeSeat(
        'guest',
        unique(
          name === 'Player 1'
            ? 'Player ' + (seats.filter((s) => s.kind !== 'cpu').length + 1)
            : name || 'Guest'
        ),
        token
      )
      const open = seats.findIndex((s) => s.kind === 'guest' && !connected(s.owner))
      const bot = seats.findLastIndex((s) => s.kind === 'cpu')
      if (open >= 0) {
        seat.token = seats[open].token
        if (room.resume) seat.name = seats[open].name
        seats[open] = seat
      } else if (room.resume) return error('No guest seats reserved for this save.')
      else if (bot >= 0) seats[bot] = seat
      else if (seats.length < meta.maxPlayers) seats.push(seat)
      else return error('All seats are taken.')
      broadcast()
      return
    }
    const i = m.i,
      seat = isIndex(i) ? seats[i] : null
    if (
      m.t === 'token' &&
      phase === 'lobby' &&
      id === 'harbor' &&
      !room.resume &&
      seat &&
      isIndex(m.value)
    ) {
      if (seat.owner !== token && !(host && seat.kind === 'cpu')) return invalid()
      const other = seats.find((x) => x.token === m.value)
      if (other && other.owner !== token && other.kind !== 'cpu') return error('That boat is taken.')
      if (other) other.token = seat.token
      seat.token = m.value
      broadcast()
      return
    }
    if (m.t === 'leave' && phase === 'lobby' && !host && owned(token).length) {
      const j = owned(token)[0]
      if (room.resume) seats[j].owner = null
      else if (seats.length <= meta.minPlayers) seats[j] = cpu()
      else seats.splice(j, 1)
      broadcast()
      return
    }
    if (
      host &&
      m.t === 'substitute' &&
      seat?.kind === 'guest' &&
      !connected(seat.owner) &&
      phase !== 'over'
    ) {
      seat.kind = m.local ? 'local' : 'cpu'
      seat.owner = m.local ? token : null
      room.shown = -1
      if (game) pump()
      else broadcast()
      return
    }
    if (phase === 'lobby' && host) {
      if (m.t === 'start') {
        if (seats.some((s) => s.kind === 'guest' && !connected(s.owner)))
          return error('Reconnect or replace the missing player.')
        return start()
      }
      if (m.t === 'level' && seat?.kind === 'cpu' && (meta.levels ?? levels).includes(m.level))
        seat.level = m.level
      else if (room.resume) return invalid()
      else if (m.t === 'add' && seats.length < meta.maxPlayers) {
        seats.push(m.local ? makeSeat('local', unique('Player ' + (seats.length + 1)), token) : cpu())
      } else if (m.t === 'toggle' && seat && i > 0 && seat.kind !== 'guest') {
        const boat = seat.token
        seats[i] = seat.kind === 'cpu' ? makeSeat('local', unique('Player ' + (i + 1)), token) : cpu()
        seats[i].token = boat
      } else if (m.t === 'rename' && seat?.kind === 'local' && clean(m.name))
        seat.name = unique(clean(m.name), i)
      else if (
        m.t === 'remove' &&
        seat &&
        i > 0 &&
        seat.kind !== 'guest' &&
        seats.length > meta.minPlayers
      )
        seats.splice(i, 1)
      else if (
        m.t === 'option' &&
        meta.options.some((o) => o.key === m.key && o.choices.some((c) => c.v === m.value))
      )
        room.options[m.key] = m.value
      else return invalid()
      broadcast()
      return
    }
    if (phase !== 'game') return invalid()
    const p = current(token)
    if (p < 0 || !game.awaiting().includes(p)) return invalid()
    if (secretive(token) && room.shown !== p) {
      if (m.t !== 'reveal' || p !== m.seat) return invalid()
      room.shown = p
      broadcast()
      return
    }
    if (m.t !== 'act' || p !== m.seat || !validAction(id, m.a)) return invalid()
    // Hearts passes and fleets arrive independently while other seats are still choosing.
    if (
      m.revision !== revision &&
      !(id === 'hearts' && m.a.t === 'pass' && m.round === game.pub().round) &&
      !(id === 'seabattle' && m.a.t === 'place')
    )
      return invalid()
    const result = game.act(p, m.a)
    if (result.err) return error(result.err)
    pump()
  }
  function attach(ws) {
    let token
    ws.on('message', (raw) => {
      let m
      try {
        m = JSON.parse(raw)
      } catch {
        return
      }
      if (!m || typeof m.t !== 'string') return
      if (!token) {
        if (m.t !== 'hello') return
        // A duplicated tab may inherit sessionStorage. Never displace a live player.
        const returning = typeof m.token === 'string' && room?.seats.some((s) => s.owner === m.token)
        token = returning && !connected(m.token) ? m.token : randomUUID()
        clients.set(token, ws)
        send(ws, { t: 'welcome', token })
        broadcast()
        schedule()
        return
      }
      if (clients.get(token) !== ws) return
      try {
        command(token, m)
      } catch (e) {
        // A malformed message must not end everyone's game.
        console.error(e)
        send(ws, { t: 'error', text: 'This action is no longer available.' })
      }
    })
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      if (!token || clients.get(token) !== ws) return
      clients.delete(token)
      if (room?.host === token) room.shown = -1
      broadcast()
    })
  }
  return { attach, stop, broadcast }
}
