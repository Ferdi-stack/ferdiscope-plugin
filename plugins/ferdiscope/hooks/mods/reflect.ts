// Mod Reflect: si accorge delle regole durature nei prompt e chiede dove salvarle.
import type { EngineInterface } from 'claude-code'

import {
  istruzioniSalvataggio,
  leggiGiudizio,
  ordinaDestinazioni,
  prefiltro,
  SISTEMA_HAIKU,
  TESTO_MAX,
  type Destinazione,
} from './reflect-logica'

async function spenta($: EngineInterface) {
  return (await $.store.get(`reflect:off:${await $.session.id()}`)) === true
}

async function valuta($: EngineInterface, testo: string) {
  // mascherato prima di uscire verso il modello
  const pulito = await $.session.redact(testo.slice(0, TESTO_MAX))
  const r = await $.model.complete({ model: 'haiku', system: SISTEMA_HAIKU, prompt: pulito, maxTokens: 300, timeoutMs: 30_000 })
  if (!r.isAnswered) return
  const g = leggiGiudizio(r.text)
  if (!g?.regola) return
  const regola = await $.session.redact(g.testo)
  if (/\[REDACTED\]/i.test(regola)) return // mai una regola con un segreto dentro

  const opzioni = ordinaDestinazioni(g.tipo)
  let scelta: string
  try {
    scelta = await $.ui.ask(`Regola da ricordare: «${regola}». Dove la salvo?`, { header: 'Reflect', options: opzioni })
  } catch {
    return // chiusa senza scegliere: niente
  }
  if (!(opzioni as string[]).includes(scelta) || scelta === 'Non salvare') {
    $.ui.toast('Reflect: regola non salvata.')
    return
  }
  const data = new Date(await $.clock.now()).toISOString().slice(0, 10)
  const istruzioni = istruzioniSalvataggio(regola, scelta as Destinazione, data, await $.session.root())
  if (istruzioni)
    $.clock.after(500, () => {
      $.prompt.submit({ text: istruzioni }).catch(() => $.ui.toast('Reflect: richiesta di salvataggio non inviata.'))
    })
}

export async function reflectAvvio($: EngineInterface) {
  await $.command.register({
    name: 'reflect',
    description: 'Reflect: propone di salvare le regole durature che scrivi (on, off, stato)',
    argumentHint: 'on | off | stato',
    immediate: true,
  })
}

export async function reflectComando($: EngineInterface, args: string): Promise<string> {
  const k = `reflect:off:${await $.session.id()}`
  const a = args.trim().toLowerCase()
  if (a === 'off') {
    await $.store.set(k, true)
    return 'Reflect spenta per questa sessione.'
  }
  if (a === 'on') {
    await $.store.delete(k)
    return 'Reflect accesa.'
  }
  return (await spenta($)) ? 'Reflect è spenta in questa sessione (/reflect on per riaccenderla).' : 'Reflect è accesa (/reflect off per spegnerla).'
}

// Dopo l'invio del prompt: se il prefiltro scatta, valuta in parallelo (il prompt non aspetta).
export async function reflectPrompt(
  $: EngineInterface,
  p: { text: string; origin: { kind: string }; command?: unknown; isMeta?: true },
) {
  try {
    const daFerdi = p.origin.kind === 'composer' || p.origin.kind === 'bridge'
    if (!daFerdi || p.command || p.isMeta || !prefiltro(p.text)) return
    if (await spenta($)) return
    const n = (await $.store.get(`notte:${await $.session.id()}`)) as { attiva?: boolean } | undefined
    if (n?.attiva) return
    void valuta($, p.text).catch(() => undefined)
  } catch {
    // Reflect non deve mai disturbare il prompt
  }
}
