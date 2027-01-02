import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  Clock3,
  Monitor,
  Play,
  RotateCcw,
  Save,
  UsersRound,
  Volume2,
  VolumeX,
  UserRound,
  BookOpen,
  ArrowUpRight,
  Trophy,
  GraduationCap,
  MessageCircle
} from 'lucide-react'
import { Art } from './Art'
import { useTable, sound } from './net'
import { Modal, Invite, Rules, RulesButton, Replacements } from './Common'
import { UpdateSettings } from './Updates'
import { Lobby } from './Lobby'
import { Hearts, Spite } from './Cards'
import { Harbor } from './Harbor'
import { ChessGame } from './Chess'
import { SeaBattle } from './SeaBattle'
import { Learn } from './Learn'
import type { PortProps, ChessProps, SeaProps } from './types'
import type { Send, State, Meta } from './types'
import './style.css'
import './games.css'

const duration = {
  hearts: '20–40 min',
  spite: '15–30 min',
  harbor: '30–90 min',
  chess: '10–40 min',
  checkers: '10–25 min',
  seabattle: '5–15 min'
}
type Popup =
  { kind: 'player' | 'invite' | 'exit' } | { kind: 'rules' | 'replace'; meta: Meta; coach?: boolean }
function App() {
  const { state: s, send, error } = useTable()
  const [name, rename] = useState(() => sessionStorage.getItem('name') || 'Player 1')
  const [muted, mute] = useState(() => localStorage.getItem('silent') === 'yes')
  const [popup, show] = useState<Popup>()
  const [learning, learn] = useState(false)
  const close = () => show(undefined)
  const myTurn = s?.awaiting?.includes(s.you)
  useEffect(() => {
    if (myTurn) sound(!muted, true)
  }, [myTurn])
  useEffect(() => {
    close()
  }, [s?.phase])
  const turn: Send = (a) =>
    send({
      t: 'act',
      a,
      revision: s?.revision,
      seat: s?.you,
      round: s?.id === 'hearts' ? s.pub.round : undefined
    })
  // Opens a new table, with the chess coach switched on if asked. Check for a saved game first.
  function open(id: Meta['id'], coach?: boolean, replace?: boolean) {
    send({ t: 'open', id, name, replace })
    if (coach) send({ t: 'option', key: 'assist', value: 2 })
  }
  const meta = s?.catalog.find((g) => g.id === s.id)
  const help = () => meta && show({ kind: 'rules', meta })
  const home = s?.phase === 'home'
  const playing = s?.phase === 'game'
  // Board games stay on screen when they finish, so everyone can see how it ended.
  const boardGame = !!s?.id && s.id !== 'hearts' && s.id !== 'spite'
  const finished = s?.phase === 'over' && s.result
  return (
    <div
      className="app"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) sound(!muted)
      }}
    >
      <header>
        <div className="bar row spread">
          <div className="brand row">
            <img src="/mark.svg" alt="" />
            Simple Games
          </div>
          <nav className="row">
            {home && window.updates && <UpdateSettings />}
            {(playing || (finished && boardGame)) && (
              <>
                <button aria-label="Game rules" className="icon" onClick={help}>
                  <BookOpen size={21} />
                </button>
                {s!.host && playing && (
                  <button className="row exit" onClick={() => show({ kind: 'exit' })}>
                    <Save size={17} /> Save &amp; exit
                  </button>
                )}
              </>
            )}
            <button
              className="icon"
              aria-label={muted ? 'Enable sound' : 'Mute sound'}
              title={muted ? 'Enable sound' : 'Mute sound'}
              onClick={() => {
                mute(!muted)
                localStorage.setItem('silent', !muted ? 'yes' : 'no')
              }}
            >
              {muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
            </button>
            {s && (home || (s.phase === 'lobby' && !s.seats.some((p) => p.mine))) && (
              <button
                className="user row"
                onClick={() => show({ kind: 'player' })}
                aria-label={name + ' · Change player name'}
              >
                <span className="avatar">
                  <UserRound size={19} />
                </span>
                <strong>{name}</strong>
                <ChevronDown size={16} />
              </button>
            )}
          </nav>
        </div>
      </header>
      {!s && (
        <p className="center" role="status">
          Connecting to the local table…
        </p>
      )}
      {s && (error || s.warning) && (
        <div className="toast" role="alert">
          {error || s.warning}
        </div>
      )}
      {s && !home && !s.hostOnline && (
        <div className="offline row">
          Host disconnected.{' '}
          {!s.remote && <button onClick={() => send({ t: 'recover' })}>Return to library</button>}
        </div>
      )}
      {s && home && s.remote && (
        <main className="handoff panel pad center">
          <UsersRound size={38} />
          <h1>Waiting for the host</h1>
          <p>Choose a game on the computer. The table will appear here.</p>
        </main>
      )}
      {s && home && !s.remote && learning && (
        <Learn
          back={() => learn(false)}
          play={() => {
            learn(false)
            if (s.saves.chess) show({ kind: 'replace', meta: s.catalog.find((g) => g.id === 'chess')! })
            else open('chess')
          }}
        />
      )}
      {s && home && !s.remote && !learning && (
        <main className="library frame">
          <div className="heading">
            <i />
            <h1>Choose a game</h1>
            <i />
          </div>
          <div className="tiles">
            {s.catalog.map((g) => {
              const save = s.saves[g.id]
              const start = (coach?: boolean) =>
                save ? show({ kind: 'replace', meta: g, coach }) : open(g.id, coach)
              const play = () => start()
              return (
                <article className="tile panel" key={g.id}>
                  <button className="cover" tabIndex={-1} aria-hidden="true" onClick={play}>
                    <Art id={g.id} />
                  </button>
                  <div className="caption">
                    <h2>{g.name}</h2>
                    <div className="facts row">
                      <span>
                        <UsersRound />
                        {g.minPlayers === g.maxPlayers
                          ? g.maxPlayers
                          : g.minPlayers + '–' + g.maxPlayers}{' '}
                        players
                      </span>
                      <i />
                      <span>
                        <Clock3 />
                        {duration[g.id]}
                      </span>
                    </div>
                    <div className="actions row">
                      {save && !save.unreadable ? (
                        <>
                          <button
                            className="btn primary"
                            title={'Saved ' + new Date(save.at).toLocaleString()}
                            onClick={() => send({ t: 'open', id: g.id, resume: true })}
                          >
                            <RotateCcw size={17} />
                            Resume
                          </button>
                          <button
                            className="icon rule"
                            onClick={play}
                            title="New game"
                            aria-label={'New ' + g.name + ' game'}
                          >
                            <Play size={18} />
                          </button>
                        </>
                      ) : (
                        <button className="btn primary" aria-label={'Play ' + g.name} onClick={play}>
                          <Play size={16} fill="currentColor" />
                          Play
                        </button>
                      )}
                      <RulesButton name={g.name} open={() => show({ kind: 'rules', meta: g })} />
                    </div>
                    {g.id === 'chess' && (
                      <div className="row learnlink">
                        <button className="btn" onClick={() => learn(true)}>
                          <GraduationCap size={18} />
                          Learn chess
                        </button>
                        <button className="btn" onClick={() => start(true)}>
                          <MessageCircle size={18} />
                          Play the coach
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
          <div className="foot">
            <button className="row" onClick={() => show({ kind: 'invite' })}>
              <Monitor size={19} />
              Local multiplayer
              <ArrowUpRight size={16} />
            </button>
          </div>
        </main>
      )}
      {s && s.phase === 'lobby' && meta && (
        <Lobby s={s} send={send} meta={meta} help={help} name={name} />
      )}
      {s && (playing || (finished && boardGame)) && (
        <main className="match">
          <Replacements s={s} send={send} />
          {finished && (
            <section className="result panel row spread">
              <Trophy size={30} />
              <div>
                <h2>{s.result!.title}</h2>
                {s.result!.lines.map((l) => (
                  <small key={l}>{l}</small>
                ))}
              </div>
              {s.host ? (
                <div className="row">
                  <button className="btn primary" onClick={() => send({ t: 'rematch' })}>
                    <RotateCcw size={18} />
                    Rematch
                  </button>
                  <button className="btn" onClick={() => send({ t: 'close' })}>
                    Library
                  </button>
                </div>
              ) : (
                <small>Waiting for the host</small>
              )}
            </section>
          )}
          {s.handoff ? (
            <section className="handoff panel pad center">
              <UsersRound size={38} />
              <h1>Pass to {s.seats[s.you].name}</h1>
              <p>Only the next player should look at the screen.</p>
              <button className="btn primary" onClick={() => send({ t: 'reveal', seat: s.you })}>
                {s.id === 'seabattle' ? 'Show my fleet' : 'Reveal hand'}
              </button>
            </section>
          ) : s.id === 'hearts' ? (
            <Hearts s={s} act={turn} />
          ) : s.id === 'spite' ? (
            <Spite s={s} act={turn} />
          ) : s.id === 'chess' || s.id === 'checkers' ? (
            <ChessGame s={s as ChessProps['s']} act={turn} />
          ) : s.id === 'seabattle' ? (
            <SeaBattle s={s as SeaProps['s']} act={turn} />
          ) : (
            <Harbor s={s as PortProps['s']} act={turn} />
          )}
        </main>
      )}
      {s && finished && !boardGame && (
        <main className="handoff panel pad center">
          <Trophy size={44} />
          <h1>{s.result!.title}</h1>
          {s.result!.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          {s.host ? (
            <>
              <button className="btn primary" onClick={() => send({ t: 'rematch' })}>
                <RotateCcw size={18} />
                Rematch
              </button>
              <button className="row back" onClick={() => send({ t: 'close' })}>
                <ArrowLeft size={18} />
                Game library
              </button>
            </>
          ) : (
            <p>Waiting for the host</p>
          )}
        </main>
      )}
      {popup?.kind === 'rules' && (
        <Modal title={popup.meta.name} close={close}>
          <Rules id={popup.meta.id} />
        </Modal>
      )}
      {popup?.kind === 'invite' && s && (
        <Modal title="Local multiplayer" close={close}>
          <h3>Share a screen</h3>
          <p>
            Choose a game, then add a player or switch a CPU to Local. Pass the screen when prompted.
          </p>
          <h3>Use phones or separate windows</h3>
          <Invite s={s} send={send} />
        </Modal>
      )}
      {popup?.kind === 'player' && (
        <Modal title="Player name" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const n = String(new FormData(e.currentTarget).get('name')).trim()
              if (n) {
                rename(n)
                sessionStorage.setItem('name', n)
                close()
              }
            }}
          >
            <input aria-label="Player name" name="name" required maxLength={18} defaultValue={name} />
            <button className="btn primary">Save name</button>
          </form>
        </Modal>
      )}
      {popup?.kind === 'replace' && (
        <Modal title="Start a new game?" close={close}>
          <p>Starting a new match will replace your saved {popup.meta.name} game.</p>
          <button
            className="btn primary"
            onClick={() => {
              open(popup.meta.id, popup.coach, true)
              close()
            }}
          >
            Set up new game
          </button>
        </Modal>
      )}
      {popup?.kind === 'exit' && (
        <Modal title="Save and leave the table?" close={close}>
          <p>Everyone will return to the library. Resume this game later from its tile.</p>
          <button
            className="btn primary"
            onClick={() => {
              close()
              send({ t: 'close' })
            }}
          >
            Save &amp; exit
          </button>
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
