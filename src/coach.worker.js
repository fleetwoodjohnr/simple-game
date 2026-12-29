import { advise } from './coach.js'
onmessage = ({ data }) => postMessage(advise(data))
