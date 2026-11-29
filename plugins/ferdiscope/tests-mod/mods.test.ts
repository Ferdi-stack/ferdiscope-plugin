import { expect, mock, test } from 'claude-code/testing'

import { bashVietato, decidi, leggiArgomenti, leggiQuota, scritturaVietata, toolVietato, type StatoNotte } from '../hooks/mods/notte-logica'
import { leggiGiudizio, ordinaDestinazioni, prefiltro } from '../hooks/mods/reflect-logica'

const stato = (x: Partial<StatoNotte> = {}): StatoNotte => ({
  attiva: true,
  piano: { obiettivo: 'o', finito: 'f', vieta: [], tettoSettimana: 1, tettoFinestra: 80 },
  cartella: '/root/prova',
  settPartenza: 47,
  settLimite: 48,
  stato: 'lavora',
  giri: 0,
  erroriDiFila: 0,
  iniziata: 0,
  file: [],
  test: [],
  ...x,
})
const turno = { risposta: 'a metà', interrotto: false, errore: false }

test('notte: argomenti', async () => {
  const r = leggiArgomenti('obiettivo: test di costo; finito: node --test passa; vieta: .env, src/db.js; settimana: 3%; finestra: 80')
  expect(r.piano).toEqual({ obiettivo: 'test di costo', finito: 'node --test passa', vieta: ['.env', 'src/db.js'], tettoSettimana: 3, tettoFinestra: 80 })
  expect(leggiArgomenti('settimana: 200').errore).toBeDefined()
  expect(leggiArgomenti('boh: x').errore).toBeDefined()
})

test('notte: quota e decisioni', async () => {
  const q = leggiQuota([{ kind: 'seven_day', percentUsed: 47.5 }, { kind: 'five_hour', percentUsed: 30, resetsAt: '2026-11-30T03:00:00Z' }])
  expect(q).toEqual({ settimana: 47.5, finestra: 30, resetFinestra: '2026-11-30T03:00:00Z' })
  const ora = Date.parse('2026-11-30T01:00:00Z')
  expect(decidi(stato(), turno, q, ora).tipo).toBe('continua')
  expect(decidi(stato(), turno, { ...q, settimana: 48 }, ora)).toEqual({ tipo: 'fine', esito: 'fermato per tetto settimanale' })
  expect(decidi(stato(), turno, { ...q, finestra: 80 }, ora)).toEqual({ tipo: 'pausa', finoA: Date.parse('2026-11-30T03:02:00Z') })
  expect(decidi(stato(), { ...turno, risposta: 'tutto ok\nNOTTE-FINITO' }, q, ora)).toEqual({ tipo: 'fine', esito: 'finito' })
  expect(decidi(stato(), { ...turno, risposta: 'NOTTE-BLOCCATO: serve la password' }, q, ora).tipo).toBe('fine')
  expect(decidi(stato(), turno, {}, ora)).toEqual({ tipo: 'fine', esito: 'fermato: quota non più leggibile' })
  expect(decidi(stato(), { ...turno, interrotto: true }, q, ora).tipo).toBe('fine')
  expect(decidi(stato(), { ...turno, errore: true }, q, ora).tipo).toBe('riprova')
  expect(decidi(stato({ erroriDiFila: 3 }), { ...turno, errore: true }, q, ora).tipo).toBe('fine')
})

test('notte: divieti', async () => {
  const c = '/root/prova'
  expect(bashVietato('git push origin main', c, [])).toBe('git push')
  expect(bashVietato('cd x && git -C y push', c, [])).toBe('git push')
  expect(bashVietato('pm2 restart ferdiscope', c, [])).toBe('pm2')
  expect(bashVietato('rm -rf /root/altro', c, [])).toBeDefined()
  expect(bashVietato('rm -rf ../x', c, [])).toBeDefined()
  expect(bashVietato('rm -f /root/prova/tmp.txt', c, [])).toBeUndefined()
  expect(bashVietato('node --test tests/', c, [])).toBeUndefined()
  expect(bashVietato('git status && git log', c, [])).toBeUndefined()
  expect(bashVietato('cat src/db.js', c, ['src/db.js'])).toBeDefined()
  expect(scritturaVietata('/root/prova/src/a.js', c, [])).toBeUndefined()
  expect(scritturaVietata('/root/altro/a.js', c, [])).toBeDefined()
  expect(scritturaVietata('/root/prova2/a.js', c, [])).toBeDefined()
  expect(toolVietato('mcp__claude_ai_Gmail__send_message')).toBeDefined()
  expect(toolVietato('mcp__ferdiscope__set_memory_entries')).toBeUndefined()
  expect(toolVietato('Agent')).toBeUndefined()
})

test('reflect: prefiltro e giudizio', async () => {
  expect(prefiltro("d'ora in poi i commit li scrivi in italiano")).toBe(true)
  expect(prefiltro('per i post LinkedIn voglio un tono asciutto')).toBe(true)
  expect(prefiltro('ricordati che sulla VPS non si usa sudo')).toBe(true)
  expect(prefiltro('aggiungi un test per costo.js')).toBe(false)
  expect(prefiltro('ok')).toBe(false)
  expect(leggiGiudizio('{"regola":true,"testo":"Scrivi i commit in italiano","tipo":"generale"}')).toEqual({ regola: true, testo: 'Scrivi i commit in italiano', tipo: 'generale' })
  expect(leggiGiudizio('{"regola":false,"testo":"","tipo":"progetto"}')?.regola).toBe(false)
  expect(leggiGiudizio('boh')).toBeUndefined()
  expect(ordinaDestinazioni('tecnica')[0]).toBe('CLAUDE.md')
  expect(ordinaDestinazioni('generale')[0]).toBe('FerdiScope globale')
})

test('notte non parte senza lettura della quota', async ($, on) => {
  mock.store(on)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 's1' }))
  on('session.root', () => ({ value: '/root/prova' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: {}, rateLimits: [] } as never }))
  await $.session.start({ cwd: '/root/prova', surface: 'terminal', isInteractive: true })
  const r = await $.command.run({ command: 'notte', args: 'obiettivo: x; finito: y; settimana: 1; finestra: 80' } as never)
  expect(JSON.stringify(r)).toContain('non parte')
})
