// Modulo delle mod del plugin FerdiScope (gli hook a comando restano in hooks.json).
import type { Register } from 'claude-code'

import {
  notteAnnotaTool,
  notteAvvio,
  notteComando,
  notteControllaTool,
  notteTurnoFinito,
  notteTurnoIniziato,
} from './notte'
import { reflectAvvio, reflectComando, reflectPrompt } from './reflect'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await notteAvvio($).catch(() => undefined)
    await reflectAvvio($).catch(() => undefined)
    return r
  })

  on('command.run', { command: 'notte' }, async ($, e) => ({ text: await notteComando($, e.args) }))
  on('command.run', { command: 'reflect' }, async ($, e) => ({ text: await reflectComando($, e.args) }))

  on('turn.start', ($, e, next) => {
    notteTurnoIniziato(e.turnId, e.agentId)
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    await notteTurnoFinito($, e)
    return r
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    const deny = await notteControllaTool($, e)
    if (deny) return { deny }
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError !== true) await notteAnnotaTool($, e)
    return ran
  }).catch(($, e, next) => (next.called ? next(e) : { deny: 'Notte: il controllo dei divieti è fallito, chiamata fermata.' }))

  on('prompt.submit', async ($, e, next) => {
    const r = await next(e)
    await reflectPrompt($, e)
    return r
  }).catch(($, e, next) => next(e))
}
