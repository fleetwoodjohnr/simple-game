import * as hearts from './cards/hearts.js'
import * as spite from './cards/spite.js'
import * as harbor from './harbor.js'
import * as chess from './chess.js'

export const modules = [hearts, spite, harbor, chess]
export const byId = (id) => modules.find((m) => m.meta.id === id)
export const levels = ['easy', 'standard', 'hard']
