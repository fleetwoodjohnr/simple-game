import { advise, judge } from './coach.js'
import { advise as checkers } from './checkersCoach.js'
import { replay } from '../server/checkers.js'
// With `grade`, grades that move, then every `step`th one after it.
onmessage = ({ data: { history, steps, free, grade, step = Infinity } }) => {
  if (grade === undefined) postMessage(steps ? checkers(replay(steps, free)) : advise(history))
  else for (let ply = grade; ply < history.length; ply += step) postMessage(judge(history, ply))
}
