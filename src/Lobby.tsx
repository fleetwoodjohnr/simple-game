import { ArrowLeft, Bot, Monitor, Play, Plus, UserRound, UserPlus, X } from 'lucide-react'
import { tokens } from '../server/board.js'
import { Art } from './Art'
import type { Meta, Send, State } from './types'
import { Invite, Replacements, RulesButton } from './Common'

export function Lobby({
  s,
  send,
  meta,
  help,
  name
}: {
  s: State
  send: Send
  meta: Meta
  help: () => void
  name: string
}) {
  const me = s.seats.find((seat) => seat.mine)
  const canEdit = s.host && !s.resume
  const full = s.seats.length === meta.maxPlayers
  const missing = s.seats.some((seat) => !seat.online)
  const isSwitch = (o: Meta['options'][number]) => o.choices.length === 2 && o.choices[1].label === 'On'
  const choose = (o: Meta['options'][number]) => (
    <label className="row spread option" key={o.key}>
      {o.label}
      <select
        disabled={!canEdit}
        value={s.options[o.key]}
        onChange={(e) => send({ t: 'option', key: o.key, value: +e.target.value })}
      >
        {o.choices.map((c) => (
          <option key={c.v} value={c.v}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <main className="setup frame">
      <div className="heading">
        {me && (
          <button className="back row" onClick={() => send({ t: s.host ? 'close' : 'leave' })}>
            <ArrowLeft size={18} />
            {s.host ? 'Library' : 'Leave'}
          </button>
        )}
        <h1>{s.resume ? 'Resume game' : 'Set up table'}</h1>
      </div>
      <div className="setupGrid">
        <div className="panel preview">
          <Art id={s.id} />
          <div className="pad">
            <div className="row spread">
              <h2>{meta.name}</h2>
              <RulesButton name={meta.name} open={help} />
            </div>
            <small>
              {meta.minPlayers === meta.maxPlayers
                ? meta.maxPlayers
                : meta.minPlayers + '–' + meta.maxPlayers}{' '}
              players
            </small>
            {meta.options.filter((o) => !isSwitch(o)).map(choose)}
            {meta.options.some(isSwitch) && (
              <fieldset className="house">
                <legend>House rules</legend>
                {meta.options.filter(isSwitch).map((o) => (
                  <label className="row" key={o.key}>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={!!s.options[o.key]}
                      onChange={(e) => send({ t: 'option', key: o.key, value: +e.target.checked })}
                    />
                    {o.label}
                  </label>
                ))}
              </fieldset>
            )}
            {s.host && (
              <details>
                <summary>Invite players</summary>
                <Invite s={s} send={send} />
              </details>
            )}
          </div>
        </div>
        <section className="panel pad roster">
          <div className="row spread">
            <h2>Players</h2>
            <small>
              {s.seats.length} / {meta.maxPlayers} seats
            </small>
          </div>
          <p>
            {s.host
              ? s.resume
                ? 'Your previous seats are reserved. Reconnect guests or replace them below.'
                : 'Switch any CPU to a local player to share the screen. Guests can also join from a phone or another window.'
              : me
                ? 'You’re seated. Waiting for the host to start.'
                : 'Join this game in your own window.'}
          </p>
          {s.seats.map((seat, i) => (
            <div key={i} className="seat row">
              <span className={'face ' + seat.kind}>
                {seat.kind === 'cpu' ? <Bot /> : seat.kind === 'guest' ? <Monitor /> : <UserRound />}
              </span>
              {canEdit && seat.kind === 'local' ? (
                <input
                  key={seat.name}
                  maxLength={18}
                  defaultValue={seat.name}
                  aria-label={'Player ' + (i + 1) + ' name'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                  onBlur={(e) => {
                    const value = e.target.value.trim()
                    e.target.value = value || seat.name
                    if (value !== seat.name && value) send({ t: 'rename', i, name: value })
                  }}
                />
              ) : (
                <b>{seat.name}</b>
              )}
              {canEdit && i > 0 && seat.kind !== 'guest' ? (
                <select
                  aria-label={'Seat ' + (i + 1) + ' type'}
                  value={seat.kind}
                  onChange={() => send({ t: 'toggle', i })}
                >
                  <option value="cpu">CPU</option>
                  <option value="local">Local</option>
                </select>
              ) : (
                <small>
                  {!i ? 'Host' : seat.kind === 'cpu' ? 'CPU' : seat.mine ? 'Local' : 'Guest'}
                </small>
              )}
              {seat.kind === 'cpu' && (
                <select
                  aria-label={seat.name + ' difficulty'}
                  value={seat.level}
                  disabled={!s.host}
                  onChange={(e) => send({ t: 'level', i, level: e.target.value })}
                >
                  {(s.id === 'chess' || s.id === 'checkers') && (
                    <option value="beginner">Very easy</option>
                  )}
                  <option value="easy">Easy</option>
                  <option value="standard">Standard</option>
                  <option value="hard">Hard</option>
                </select>
              )}
              {i > 0 && seat.kind !== 'guest' && canEdit && s.seats.length > meta.minPlayers && (
                <button
                  className="icon"
                  aria-label={'Remove ' + seat.name}
                  onClick={() => send({ t: 'remove', i })}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
          {s.id === 'harbor' && (
            <details className="boats">
              <summary>Choose boats</summary>
              {s.seats.map((seat, i) => (
                <label key={i} className="row spread">
                  {seat.name}
                  <select
                    disabled={s.resume || !(seat.mine || (s.host && seat.kind === 'cpu'))}
                    aria-label={seat.name + ' boat'}
                    value={seat.token}
                    onChange={(e) => send({ t: 'token', i, value: Number(e.target.value) })}
                  >
                    {tokens.map((token, index) => (
                      <option
                        key={token}
                        value={index}
                        disabled={s.seats.some(
                          (other) =>
                            other !== seat &&
                            !other.mine &&
                            other.kind !== 'cpu' &&
                            other.token === index
                        )}
                      >
                        {token}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </details>
          )}
          <Replacements s={s} send={send} />
          {canEdit && !full && (
            <div className="row add">
              <button className="row" onClick={() => send({ t: 'add', local: true })}>
                <UserPlus size={18} />
                Add player
              </button>
              <button className="row" onClick={() => send({ t: 'add' })}>
                <Plus size={18} />
                Add CPU
              </button>
            </div>
          )}
          {s.host ? (
            <button className="btn primary" disabled={missing} onClick={() => send({ t: 'start' })}>
              <Play size={16} fill="currentColor" />
              {s.resume ? 'Resume game' : 'Start game'}
            </button>
          ) : (
            !me && (
              <button className="btn primary" onClick={() => send({ t: 'join', name })}>
                Join table
              </button>
            )
          )}
        </section>
      </div>
    </main>
  )
}
