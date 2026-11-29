// Logica pura della mod Reflect.

// Prefiltro gratuito: frasi tipiche di una regola che vale anche dopo. Niente match → nessuna chiamata.
const SEGNALI = [
  /d['’]ora in (poi|avanti)/i,
  /da (ora|adesso|oggi) in poi/i,
  /\bd['’]ora\b/i,
  /\b(sempre|mai)\b/i,
  /\bricorda(ti)?\b|\btieni (a mente|presente)\b|\bnon dimenticare/i,
  /\bla prossima volta\b|\bper il futuro\b|\bin futuro\b/i,
  /\bogni volta che\b|\btutte le volte\b/i,
  /\bnon (devi|voglio|fare) più/i,
  /\b(preferisco|voglio che)\b/i,
  /\bper (i|le|il|la|gli|lo|l['’]) ?[^.,;!?]{1,40}\b(voglio|usa|scrivi|serve)\b/i,
  /\b(regola|convenzione|di default|come standard)\b/i,
  /\b(from now on|always|never|remember|going forward)\b/i,
]

export const TESTO_MAX = 2000

export function prefiltro(testo: string): boolean {
  const t = testo.slice(0, TESTO_MAX)
  if (t.trim().length < 12) return false
  return SEGNALI.some(re => re.test(t))
}

export const SISTEMA_HAIKU =
  'Leggi il messaggio che Ferdi ha scritto a un assistente di programmazione. Decidi se contiene una REGOLA DURATURA: ' +
  'una preferenza o un vincolo che vale anche per le sessioni future (modo di lavorare, stile, strumenti, tono per un ' +
  'cliente o un tipo di testo). NON è una regola un\'istruzione che vale solo per il compito di adesso ("sempre" e "mai" ' +
  'riferiti solo a questo lavoro non contano), né una domanda.\n' +
  'Rispondi solo con JSON su una riga: {"regola":true|false,"testo":"la regola riscritta in una riga, in italiano, ' +
  'all\'imperativo, senza dati personali né segreti","tipo":"tecnica"|"progetto"|"generale"}. ' +
  '"tecnica" = riguarda il codice di questo repository; "progetto" = vale per questo progetto; "generale" = vale per tutti i progetti. ' +
  'Con "regola":false lascia "testo" vuoto.'

export type Giudizio = { regola: boolean; testo: string; tipo: 'tecnica' | 'progetto' | 'generale' }

export function leggiGiudizio(risposta: string): Giudizio | undefined {
  const m = /\{[\s\S]*\}/.exec(risposta)
  if (!m) return undefined
  try {
    const j = JSON.parse(m[0]) as Partial<Giudizio>
    if (typeof j.regola !== 'boolean') return undefined
    const testo = typeof j.testo === 'string' ? j.testo.replace(/\s+/g, ' ').trim().slice(0, 300) : ''
    const tipo = j.tipo === 'tecnica' || j.tipo === 'progetto' || j.tipo === 'generale' ? j.tipo : 'progetto'
    if (j.regola && !testo) return undefined
    return { regola: j.regola, testo, tipo }
  } catch {
    return undefined
  }
}

export const DESTINAZIONI = ['FerdiScope progetto', 'FerdiScope globale', 'CLAUDE.md', 'Non salvare'] as const
export type Destinazione = (typeof DESTINAZIONI)[number]

// La destinazione suggerita va per prima.
export function ordinaDestinazioni(tipo: Giudizio['tipo']): Destinazione[] {
  const primo: Destinazione = tipo === 'tecnica' ? 'CLAUDE.md' : tipo === 'generale' ? 'FerdiScope globale' : 'FerdiScope progetto'
  return [primo, ...DESTINAZIONI.filter(d => d !== primo)]
}

export function istruzioniSalvataggio(regola: string, dest: Destinazione, data: string, cartella: string): string | undefined {
  const rigaRegola = `[S ${data}] ${regola}`
  const comune =
    'Prima controlla se c\'è già una regola uguale o molto simile: se c\'è, non duplicarla e chiedi a Ferdi se aggiornarla. ' +
    'Non salvare segreti. Poi rispondi in una riga dove l\'hai scritta e torna a quello che stavi facendo.'
  if (dest === 'FerdiScope progetto')
    return (
      `[Reflect] Ferdi ha confermato di salvare questa regola: «${regola}». Destinazione: memoria FerdiScope del progetto di questa cartella. ` +
      `Leggi l'indice del progetto, scegli l'area giusta (area:<progetto>:<area>) e aggiungi con edit_memory la riga «${rigaRegola}» ` +
      `nella sezione delle regole o trappole. ${comune}`
    )
  if (dest === 'FerdiScope globale')
    return (
      `[Reflect] Ferdi ha confermato di salvare questa regola valida per tutti i progetti: «${regola}». ` +
      `Destinazione: progetto FerdiScope, chiave area:globale:strumenti. Aggiungi con edit_memory la riga «${rigaRegola}». ${comune}`
    )
  if (dest === 'CLAUDE.md')
    return (
      `[Reflect] Ferdi ha confermato di salvare questa regola tecnica: «${regola}». Destinazione: ${cartella}/CLAUDE.md ` +
      `(nella sezione che le si addice, di solito "Trappole del codice"; se il file non c'è chiedi prima di crearlo). ` +
      `Scrivi la regola come riga di elenco, senza il prefisso [S data]. ${comune}`
    )
  return undefined
}
