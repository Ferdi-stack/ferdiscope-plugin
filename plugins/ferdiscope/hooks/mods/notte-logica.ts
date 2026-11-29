// Logica pura della mod Notte: niente `$`, così i test la provano da sola.

export type Quota = { settimana?: number; finestra?: number; resetFinestra?: string }

export type Piano = {
  obiettivo: string
  finito: string
  vieta: string[]
  tettoSettimana?: number // punti percentuali della quota settimanale per stanotte
  tettoFinestra?: number // % massima di ogni finestra di 5 ore
}

export type StatoNotte = {
  attiva: boolean
  piano: Piano
  cartella: string
  settPartenza: number
  settLimite: number
  stato: 'lavora' | 'pausa' | 'finita'
  pausaFino?: number
  giri: number
  erroriDiFila: number
  iniziata: number
  ultimaQuota?: Quota
  file: string[]
  test: string[]
  esito?: string
}

export const DIVIETI_FISSI =
  'deploy, git push, pm2 (restart/reload/stop/delete/start), riavvio di servizi, ' +
  'cancellazioni o scritture fuori dalla cartella del progetto, invio di email o messaggi'

export const GIRI_MAX = 300

const CAMPI: Record<string, keyof Piano> = {
  obiettivo: 'obiettivo',
  finito: 'finito',
  'finito quando': 'finito',
  vieta: 'vieta',
  'non toccare': 'vieta',
  settimana: 'tettoSettimana',
  finestra: 'tettoFinestra',
}

function percento(v: string): number | undefined {
  const n = Number(v.replace('%', '').replace(',', '.').trim())
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : undefined
}

// "obiettivo: ...; finito: ...; vieta: a, b; settimana: 5; finestra: 80"
export function leggiArgomenti(args: string): { piano?: Partial<Piano>; errore?: string } {
  const piano: Partial<Piano> = {}
  for (const pezzo of args.split(';')) {
    const i = pezzo.indexOf(':')
    if (i < 0) {
      if (pezzo.trim()) return { errore: `non capisco «${pezzo.trim()}»: ogni campo è «nome: valore»` }
      continue
    }
    const nome = pezzo.slice(0, i).trim().toLowerCase()
    const valore = pezzo.slice(i + 1).trim()
    const campo = CAMPI[nome]
    if (!campo) return { errore: `campo sconosciuto «${nome}»` }
    if (campo === 'vieta') piano.vieta = valore.split(',').map(s => s.trim()).filter(Boolean)
    else if (campo === 'tettoSettimana' || campo === 'tettoFinestra') {
      const n = percento(valore)
      if (n === undefined) return { errore: `${nome}: serve una percentuale tra 0 e 100` }
      piano[campo] = n
    } else piano[campo] = valore
  }
  return { piano }
}

export function leggiQuota(rateLimits: readonly { kind: string; percentUsed: number; resetsAt?: string }[]): Quota {
  const q: Quota = {}
  for (const r of rateLimits) {
    if (r.kind === 'seven_day') q.settimana = r.percentUsed
    if (r.kind === 'five_hour') {
      q.finestra = r.percentUsed
      q.resetFinestra = r.resetsAt
    }
  }
  return q
}

export const quotaCompleta = (q: Quota) => q.settimana !== undefined && q.finestra !== undefined

export type Mossa =
  | { tipo: 'continua' }
  | { tipo: 'pausa'; finoA: number }
  | { tipo: 'riprova'; traMs: number }
  | { tipo: 'fine'; esito: string }

// Cosa fare a fine turno. `risposta` = testo finale di Claude.
export function decidi(
  s: StatoNotte,
  t: { risposta: string; interrotto: boolean; errore: boolean },
  q: Quota,
  ora: number,
): Mossa {
  if (t.interrotto) return { tipo: 'fine', esito: 'interrotta a mano' }
  const finito = /NOTTE-FINITO/.exec(t.risposta)
  if (finito) return { tipo: 'fine', esito: 'finito' }
  const bloccato = /NOTTE-BLOCCATO:?\s*(.*)/.exec(t.risposta)
  if (bloccato) return { tipo: 'fine', esito: `bloccato: ${(bloccato[1] ?? "").trim().slice(0, 300) || 'motivo non detto'}` }
  if (t.errore) {
    if (s.erroriDiFila >= 3) return { tipo: 'fine', esito: 'bloccato: tre errori di fila dell\'API' }
    return { tipo: 'riprova', traMs: 2 * 60_000 }
  }
  if (!quotaCompleta(q)) return { tipo: 'fine', esito: 'fermato: quota non più leggibile' }
  if ((q.settimana as number) >= s.settLimite) return { tipo: 'fine', esito: 'fermato per tetto settimanale' }
  if (s.giri >= GIRI_MAX) return { tipo: 'fine', esito: `fermato: ${GIRI_MAX} giri senza finire` }
  if (s.piano.tettoFinestra !== undefined && (q.finestra as number) >= s.piano.tettoFinestra) {
    const reset = q.resetFinestra ? Date.parse(q.resetFinestra) : NaN
    const finoA = Number.isFinite(reset) && reset > ora ? reset + 2 * 60_000 : ora + 30 * 60_000
    return { tipo: 'pausa', finoA }
  }
  return { tipo: 'continua' }
}

const fuori = (percorso: string, cartella: string) => {
  if (!percorso.startsWith('/') && !/^[A-Za-z]:[\\/]/.test(percorso)) return false
  const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
  const c = norm(cartella)
  const p = norm(percorso)
  return !(p === c || p.startsWith(c + '/'))
}

const BASH_VIETATI: [RegExp, string][] = [
  [/\bgit\b[^;&|]*\bpush\b/, 'git push'],
  [/\bpm2\s+(restart|reload|stop|delete|start|kill|scale)\b/, 'pm2'],
  [/\b(systemctl|service)\s+\S*\s*(restart|stop|reload|start)\b|\bsystemctl\s+(restart|stop|reload|start)\b/, 'riavvio di servizi'],
  [/\bnginx\s+-s\b/, 'nginx'],
  [/\bdeploy\w*|\bvercel\b|\bnetlify\b|\bfly\s+deploy\b|\brsync\b[^;&|]*@/, 'deploy'],
  [/\b(sendmail|mailx?|mutt|msmtp)\b/, 'invio di email'],
  [/\bcrontab\s+(-r|-e|\S+\.\w+)/, 'crontab'],
  [/\bshutdown\b|\breboot\b/, 'spegnimento'],
]

// Motivo del divieto, o undefined se il comando può passare.
export function bashVietato(comando: string, cartella: string, vieta: string[]): string | undefined {
  for (const [re, nome] of BASH_VIETATI) if (re.test(comando)) return nome
  for (const m of comando.matchAll(/\brm\s+((?:-\S+\s+)*)(\S+)/g)) {
    const arg = m[2] ?? ""
    if (fuori(arg.replace(/^["']|["']$/g, ""), cartella) || arg.includes("..")) return "cancellazione fuori dalla cartella"
  }
  for (const v of vieta) if (v && comando.includes(v)) return `«${v}» (non toccare)`
  return undefined
}

export function scritturaVietata(percorso: string, cartella: string, vieta: string[]): string | undefined {
  if (fuori(percorso, cartella)) return 'scrittura fuori dalla cartella del progetto'
  for (const v of vieta) if (v && percorso.includes(v)) return `«${v}» (non toccare)`
  return undefined
}

const TOOL_VIETATI = /send|reply|forward|draft|post_?message|publish|notify|RemoteTrigger|Cron(Create|Delete)|PushNotification|SendToProject|deploy/i

export function toolVietato(nome: string): string | undefined {
  if (nome === 'SendMessage' || nome === 'Agent' || nome === 'Task') return undefined
  return TOOL_VIETATI.test(nome) ? `strumento ${nome}` : undefined
}

export const sembraTest = (c: string) =>
  /\b(node\s+--test|npm\s+(run\s+)?test|npx\s+(jest|vitest|mocha)|jest|vitest|pytest|go\s+test|cargo\s+test|claude\s+plugin\s+test)\b/.test(c)

export function istruzioniIniziali(s: StatoNotte): string {
  const p = s.piano
  return [
    '[Notte] Lavoro notturno in autonomia: Ferdi dorme, non fare domande e non aspettare risposte.',
    `Obiettivo: ${p.obiettivo}`,
    `Finito quando: ${p.finito}`,
    `Vietato sempre: ${DIVIETI_FISSI}.` + (p.vieta.length ? ` Non toccare inoltre: ${p.vieta.join(', ')}.` : ''),
    'Lavora solo dentro questa cartella. Sotto-agenti: al massimo 3 in parallelo, Sonnet per implementare (skill agenti-limitati).',
    'Quando hai verificato davvero la condizione di fine (eseguendo i controlli, non a occhio), scrivi su una riga sola NOTTE-FINITO.',
    'Se resti bloccato su qualcosa che richiede Ferdi, scrivi NOTTE-BLOCCATO: <motivo in una riga>.',
    'Altrimenti a fine turno scrivi in una riga a che punto sei: la mod ti farà ripartire.',
  ].join('\n')
}

export function istruzioniRipresa(s: StatoNotte, q: Quota): string {
  return (
    `[Notte] Continua il lavoro (giro ${s.giri + 1}). Obiettivo: ${s.piano.obiettivo}. Finito quando: ${s.piano.finito}. ` +
    `Quota settimanale ${q.settimana}% (limite di stanotte ${s.settLimite}%). ` +
    'Ricorda: NOTTE-FINITO solo dopo aver verificato, NOTTE-BLOCCATO: <motivo> se serve Ferdi.'
  )
}

export function istruzioniRiassunto(s: StatoNotte, q: Quota): string {
  const usata = q.settimana !== undefined ? `${(q.settimana - s.settPartenza).toFixed(1)} punti (${s.settPartenza}% → ${q.settimana}%)` : 'non leggibile'
  return [
    `[Notte] Notte chiusa. Esito: ${s.esito}. Quota settimanale dell'account usata stanotte: ${usata} (comprende le altre sessioni aperte). Giri: ${s.giri}.`,
    `File scritti con Write/Edit: ${s.file.length ? s.file.slice(0, 40).join(', ') : 'nessuno'}. ` +
      'Quelli creati o cambiati da comandi Bash la mod non li vede: controllali tu (git status, se la cartella è un repository).',
    `Comandi di test visti dalla mod: ${s.test.length ? s.test.slice(-10).join(' | ') : 'nessuno'} (aggiungi i controlli che hai fatto tu).`,
    'Ultimo compito della notte: salva su FerdiScope, nel progetto di questa cartella, una entry session_summary ' +
      '(set_memory_entries, tipo session_summary) con obiettivo, esito, quota usata, file modificati, test eseguiti ' +
      'e, in next_focus, cosa Ferdi deve rivedere prima di fare deploy. Niente segreti. Poi fermati con una riga di riepilogo.',
  ].join('\n')
}

export function riga(s: StatoNotte, q?: Quota, ora?: number): string {
  const sett = q?.settimana !== undefined ? `sett ${s.settPartenza}→${q.settimana}/${s.settLimite}%` : ''
  const fin = q?.finestra !== undefined ? `5h ${q.finestra}/${s.piano.tettoFinestra}%` : ''
  let stato: string = s.stato
  if (s.stato === 'pausa' && s.pausaFino) {
    const d = new Date(s.pausaFino)
    stato = `in pausa fino alle ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  if (s.stato === 'finita') stato = s.esito ?? 'finita'
  const ob = s.piano.obiettivo.length > 40 ? s.piano.obiettivo.slice(0, 39) + '…' : s.piano.obiettivo
  return ['Notte', ob, sett, fin, stato].filter(Boolean).join(' · ')
}
