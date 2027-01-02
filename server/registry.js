import * as hearts from './cards/hearts.js'
import * as spite from './cards/spite.js'
import * as harbor from './harbor.js'
import * as chess from './chess.js'
import * as checkers from './checkers.js'
import * as seabattle from './seabattle.js'

export const modules = [hearts, spite, harbor, chess, checkers, seabattle]
export const byId = (id) => modules.find((m) => m.meta.id === id)
export const levels = ['easy', 'standard', 'hard']
