// Mod Notte: /notte lavora da solo fino alla condizione di fine o al tetto di quota.
import type { EngineInterface } from 'claude-code'

import {
  bashVietato,
  decidi,
  istruzioniIniziali,
  istruzioniRiassunto,
  istruzioniRipresa,
  leggiArgomenti,
  leggiQuota,
  quotaCompleta,
  riga,
  scritturaVietata,
  sembraTest,
  toolVietato,
  DIVIETI_FISSI,
  type Piano,
  type Quota,
  type StatoNotte,
} from './notte-logica'

const USO =
  'Uso: /notte obiettivo: <cosa fare>; finito: <condizione verificabile>; vieta: <file o azioni, separati da virgola>; ' +
  'settimana: <% della quota settimanale>; finestra: <% massima di ogni finestra di 5 ore>\n' +
  'Esempio: /notte obiettivo: aggiungi i test a src/costo.js; finito: node --test tests/costo.test.js passa; settimana: 3; finestra: 80\n' +
  '/notte stop interrompe, /notte stato mostra a che punto è. Sempre vietati: ' + DIVIETI_FISSI + '.'

const chiave = (id: string) => `notte:${id}`

async function carica($: EngineInterface): Promise<StatoNotte | undefined> {
  return ((await $.store.get(chiave(await $.session.id()))) as StatoNotte | undefined) ?? undefined
}
async function salva($: EngineInterface, s: StatoNotte) {
  await $.store.set(chiave(await $.session.id()), s)
}
async function quota($: EngineInterface): Promise<Quota> {
  return leggiQuota((await $.session.usage()).rateLimits)
}

// timer e turno vivono nel modulo: dopo un ricaricamento la pausa si riaggancia da session.start
let timer: { cancel: () => void } | undefined
let turnoPrincipale: string | undefined

// Il prompt parte fuori dall'hook che lo decide (dentro un comando andrebbe perso).
function invia($: EngineInterface, testo: string) {
  $.clock.after(500, () => {
    $.prompt.submit({ text: testo }).catch((err: unknown) => $.ui.toast(`Notte: prompt non inviato (${String(err).slice(0, 120)})`))
  })
}

function prossimoGiro($: EngineInterface, ms: number) {
  timer?.cancel()
  timer = $.clock.after(Math.max(1000, ms), () => {
    timer = undefined
    void riprendi($)
  })
}

async function riprendi($: EngineInterface) {
  const s = await carica($)
  if (!s?.attiva) return
  const q = await quota($)
  if (s.stato === 'pausa') {
    // dopo il reset: ricontrolla i tetti prima di ripartire
    if (quotaCompleta(q) && s.piano.tettoFinestra !== undefined && (q.finestra as number) >= s.piano.tettoFinestra) {
      s.pausaFino = (await $.clock.now()) + 15 * 60_000
      await salva($, s)
      $.ui.status(riga(s, q))
      prossimoGiro($, 15 * 60_000)
      return
    }
    s.stato = 'lavora'
    s.pausaFino = undefined
  }
  s.ultimaQuota = q
  await salva($, s)
  $.ui.status(riga(s, q))
  invia($, istruzioniRipresa(s, q))
}

async function chiudi($: EngineInterface, s: StatoNotte, esito: string, chiediRiassunto: boolean) {
  timer?.cancel()
  timer = undefined
  const q = await quota($)
  s.attiva = false
  s.stato = 'finita'
  s.esito = esito
  s.ultimaQuota = q
  await salva($, s)
  await $.store.set(`notte:ultima:${s.cartella}`, { esito, quando: await $.clock.now(), obiettivo: s.piano.obiettivo, visto: false })
  $.ui.status(riga(s, q))
  if (chiediRiassunto) invia($, istruzioniRiassunto(s, q))
}

async function chiedi($: EngineInterface, domanda: string, opzioni: string[]): Promise<number | undefined> {
  try {
    const r = await $.ui.ask(domanda, { header: 'Notte', options: opzioni })
    const n = parseFloat(r)
    return Number.isFinite(n) && n > 0 && n <= 100 ? n : undefined
  } catch {
    return undefined
  }
}

async function avvia($: EngineInterface, args: string): Promise<string> {
  const vecchio = await carica($)
  if (vecchio?.attiva) return 'Notte è già attiva: /notte stato per vederla, /notte stop per fermarla.'
  const { piano, errore } = leggiArgomenti(args)
  if (errore || !piano) return `Notte non parte: ${errore}.\n${USO}`
  if (!piano.obiettivo || !piano.finito) return `Notte non parte: servono almeno obiettivo e finito.\n${USO}`

  const q = await quota($)
  if (!quotaCompleta(q))
    return (
      'Notte non parte: Claude Code non ha ancora una lettura della quota (settimanale e finestra di 5 ore). ' +
      'Arriva con la prima risposta del modello e solo con un abbonamento: manda un messaggio qualsiasi e riprova.'
    )

  if (piano.tettoSettimana === undefined)
    piano.tettoSettimana = await chiedi($, `Quanta quota settimanale al massimo stanotte? Ora sei al ${q.settimana}%.`, ['1%', '3%', '5%', '10%'])
  if (piano.tettoSettimana === undefined) return 'Notte non parte: manca il tetto settimanale.'
  if (piano.tettoFinestra === undefined)
    piano.tettoFinestra = await chiedi($, `Tetto di ogni finestra di 5 ore? Ora la finestra è al ${q.finestra}%.`, ['50%', '80%', '90%'])
  if (piano.tettoFinestra === undefined) return 'Notte non parte: manca il tetto della finestra di 5 ore.'

  const completo: Piano = { obiettivo: piano.obiettivo, finito: piano.finito, vieta: piano.vieta ?? [], tettoSettimana: piano.tettoSettimana, tettoFinestra: piano.tettoFinestra }
  const settLimite = Math.round(((q.settimana as number) + completo.tettoSettimana!) * 10) / 10
  if (settLimite > 100) return 'Notte non parte: il tetto settimanale supera la quota rimasta.'

  let conferma = 'Parti'
  try {
    conferma = await $.ui.ask(
      `Parto? Obiettivo: ${completo.obiettivo}. Finito quando: ${completo.finito}. ` +
        `Settimana ${q.settimana}% → al massimo ${settLimite}%, finestra 5h al massimo ${completo.tettoFinestra}%.`,
      { header: 'Notte', options: ['Parti', 'Annulla'] },
    )
  } catch {
    conferma = 'Annulla'
  }
  if (conferma !== 'Parti') return 'Notte annullata.'

  const s: StatoNotte = {
    attiva: true,
    piano: completo,
    cartella: await $.session.root(),
    settPartenza: q.settimana as number,
    settLimite,
    stato: 'lavora',
    giri: 0,
    erroriDiFila: 0,
    iniziata: await $.clock.now(),
    ultimaQuota: q,
    file: [],
    test: [],
  }
  await salva($, s)
  $.ui.status(riga(s, q))
  if ((q.finestra as number) >= completo.tettoFinestra!) {
    // la finestra è già oltre il tetto: si parte dopo il reset
    const m = decidi(s, { risposta: '', interrotto: false, errore: false }, q, await $.clock.now())
    if (m.tipo === 'pausa') {
      s.stato = 'pausa'
      s.pausaFino = m.finoA
      await salva($, s)
      $.ui.status(riga(s, q))
      prossimoGiro($, m.finoA - (await $.clock.now()))
      return `Notte pronta: la finestra di 5 ore è già al ${q.finestra}%, parto dopo il reset.`
    }
  }
  invia($, istruzioniIniziali(s))
  return 'Notte partita. /notte stop per fermarla.'
}

// ---- funzioni chiamate dagli hook registrati in index.ts ----

export async function notteAvvio($: EngineInterface) {
  await $.command.register({
    name: 'notte',
    description: 'Lavoro notturno in autonomia fino alla fine o al tetto di quota',
    argumentHint: 'obiettivo: …; finito: …; settimana: 3; finestra: 80 | stop | stato',
    immediate: true,
    isTerminalOnly: true,
  })
  const s = await carica($)
  if (s?.attiva) {
    $.ui.status(riga(s, s.ultimaQuota))
    if (s.stato === 'pausa' && s.pausaFino) prossimoGiro($, s.pausaFino - (await $.clock.now()))
    return
  }
  const k = `notte:ultima:${await $.session.root()}`
  const ultima = (await $.store.get(k)) as { esito: string; obiettivo: string; visto: boolean; quando: number } | undefined
  if (ultima && !ultima.visto) {
    $.ui.toast(`Notte di stanotte: ${ultima.esito} («${ultima.obiettivo.slice(0, 60)}»). Riassunto su FerdiScope.`, { timeoutMs: 12000 })
    await $.store.set(k, { ...ultima, visto: true })
  }
}

export async function notteComando($: EngineInterface, args: string): Promise<string> {
  const a = args.trim()
  if (a === 'stop') {
    const s = await carica($)
    if (!s?.attiva) return 'Notte non è attiva.'
    if (turnoPrincipale) await $.turn.abort({ turnId: turnoPrincipale }).catch(() => undefined)
    await chiudi($, s, 'fermata a mano', false)
    return 'Notte fermata.'
  }
  if (a === 'stato') {
    const s = await carica($)
    if (!s) return 'Nessuna notte in questa sessione.'
    return riga(s, await quota($)) + ` · giri ${s.giri} · file ${s.file.length}`
  }
  if (!a) return USO
  return avvia($, a)
}

export function notteTurnoIniziato(turnId: string, agentId: string | undefined) {
  if (agentId === undefined) turnoPrincipale = turnId
}

export async function notteTurnoFinito(
  $: EngineInterface,
  t: { agentId?: string; answer: string; isAborted: boolean; reason: string },
) {
  if (t.agentId !== undefined) return
  const s = await carica($)
  if (!s?.attiva || s.stato !== 'lavora') return
  const q = await quota($)
  const ora = await $.clock.now()
  const m = decidi(s, { risposta: t.answer, interrotto: t.isAborted, errore: t.reason === 'error' }, q, ora)
  s.ultimaQuota = q
  if (m.tipo === 'fine') {
    // interrotta a mano: Ferdi è lì, niente turno di riassunto in automatico
    await chiudi($, s, m.esito, m.esito !== 'interrotta a mano')
    return
  }
  if (m.tipo === 'riprova') {
    s.erroriDiFila += 1
    await salva($, s)
    prossimoGiro($, m.traMs)
    return
  }
  s.erroriDiFila = 0
  s.giri += 1
  if (m.tipo === 'pausa') {
    s.stato = 'pausa'
    s.pausaFino = m.finoA
    await salva($, s)
    $.ui.status(riga(s, q))
    prossimoGiro($, m.finoA - ora)
    return
  }
  await salva($, s)
  $.ui.status(riga(s, q))
  prossimoGiro($, 1000)
}

export type ChiamataTool = { tool: string; command?: unknown; file_path?: unknown; notebook_path?: unknown }

// Motivo del divieto (la chiamata va rifiutata) o undefined.
export async function notteControllaTool($: EngineInterface, x: ChiamataTool): Promise<string | undefined> {
  const s = await carica($)
  if (!s?.attiva) return undefined
  let motivo = toolVietato(x.tool)
  if (!motivo && x.tool === 'Bash' && typeof x.command === 'string') motivo = bashVietato(x.command, s.cartella, s.piano.vieta)
  const percorso = x.file_path ?? x.notebook_path
  if (!motivo && (x.tool === 'Write' || x.tool === 'Edit' || x.tool === 'NotebookEdit') && typeof percorso === 'string')
    motivo = scritturaVietata(percorso, s.cartella, s.piano.vieta)
  return motivo && `Notte: vietato stanotte (${motivo}). Lascialo a Ferdi e annotalo nel riassunto.`
}

// Dopo una chiamata riuscita: annota file scritti e test lanciati.
export async function notteAnnotaTool($: EngineInterface, x: ChiamataTool) {
  const s = await carica($)
  if (!s?.attiva) return
  const percorso = x.file_path ?? x.notebook_path
  let cambiato = false
  if (typeof percorso === 'string' && (x.tool === 'Write' || x.tool === 'Edit' || x.tool === 'NotebookEdit') && !s.file.includes(percorso)) {
    s.file.push(percorso)
    cambiato = true
  }
  if (x.tool === 'Bash' && typeof x.command === 'string' && sembraTest(x.command)) {
    s.test = [...s.test, x.command.slice(0, 120)].slice(-30)
    cambiato = true
  }
  if (cambiato) await salva($, s)
}
