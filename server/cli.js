import { serve } from './index.js'
import os from 'node:os'
import path from 'node:path'
const server = await serve(
  path.join(os.homedir(), '.simple-games', 'saves'),
  Number(process.env.PORT || 4173)
)
console.log('Simple Games running at ' + server.url)
