import { advise } from './coach.js'
import { advise as checkers } from './checkersCoach.js'
import { replay } from '../server/checkers.js'
onmessage = ({ data: { history, steps, free } }) =>
  postMessage(steps ? checkers(replay(steps, free)) : advise(history))
