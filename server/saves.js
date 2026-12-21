// Adapted from Party Station. Write synchronously on accepted moves so an
// immediate desktop exit always resumes at the last acknowledged position.
import fs from 'node:fs'
import path from 'node:path'
import { modules } from './registry.js'
export function saves(dir) {
  fs.mkdirSync(dir, { recursive: true })
  const file = (id) => path.join(dir, id + '.json')
  const cache = new Map()
  for (const mod of modules) {
    const { id, minPlayers, maxPlayers } = mod.meta
    if (!fs.existsSync(file(id))) continue
    try {
      const data = JSON.parse(fs.readFileSync(file(id), 'utf8'))
      if (data.version !== 1 || !Array.isArray(data.seats) || !data.state)
        throw Error('Unknown save format')
      if (
        data.seats.length < minPlayers ||
        data.seats.length > maxPlayers ||
        data.seats[0].kind !== 'local' ||
        data.seats.some((s) => !['local', 'guest', 'cpu'].includes(s.kind) || typeof s.name !== 'string')
      )
        throw Error('Invalid seats')
      const game = mod.restore(data, data.state)
      if (game.over() || (!game.awaiting().length && game.pending?.() == null))
        throw Error('Invalid phase')
      const view = game.pub()
      if (
        id === 'harbor' &&
        (!view.lots ||
          view.lots.length !== (view.edition === 2 ? 40 : 24) ||
          view.players.length !== data.seats.length)
      )
        throw Error('Incomplete board')
      data.seats.forEach((_, i) => game.priv(i))
      cache.set(id, data)
    } catch {
      cache.set(id, { unreadable: true })
    }
  }
  return {
    load: (id) => cache.get(id),
    summaries: () =>
      Object.fromEntries([...cache].map(([id, { at, unreadable }]) => [id, { at, unreadable }])),
    save(room) {
      const data = {
        version: 1,
        at: Date.now(),
        options: room.options,
        seats: room.seats.map(({ owner, ...s }) => s),
        state: room.game.state
      }
      const dest = file(room.id)
      fs.writeFileSync(dest + '.tmp', JSON.stringify(data), { mode: 0o600 })
      fs.renameSync(dest + '.tmp', dest)
      cache.set(room.id, data)
    },
    clear(id) {
      fs.rmSync(file(id), { force: true })
      cache.delete(id)
    }
  }
}
