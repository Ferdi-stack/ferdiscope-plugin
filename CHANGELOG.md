# Changelog

## 0.1.16 — 2026-12-21
- skill ferdiscope-memoria: chi scrive un controllo di sola lettura mette sempre la nota con `sicuro: lettura` e il percorso del file, così compare "Fai pure"; descritto il valutatore giornaliero di FerdiScope. Hook invariati.

## 0.1.15 — 2026-12-19
- skill ferdiscope-memoria: campo `sicuro` (`lettura` | `annullabile`, quest'ultimo con `dove`) nella nota delle righe di Claude, riga `[R] Ferdi: fai pure.`, tool `fai_pure` da chiamare prima di lavorare senza chiedere (solo PRESO, nei limiti di `sicuro`), messaggi di FerdiScope via Orca. Hook invariati. Richiede il server FerdiScope del 2026-12-19.

## 0.1.14 — 2026-12-18
- hooks: su `UserPromptSubmit` e `Stop` `forward.js` manda `ferdiscope_dove: { host, orca_terminal? }` (nome del computer e `ORCA_TERMINAL_HANDLE` se la sessione gira in un terminale Orca; nessun'altra variabile di Orca). Serve al recapito delle risposte della finestra del mattino alla sessione giusta (proposta FerdiScope del 2026-12-18). Un server vecchio lo ignora.
- skill ferdiscope-memoria: campo `dove` nella nota delle righe in sospeso (`vps`, `casa`, `edicola`, `telefono`, `raspberry`), mostrato nella finestra accanto al progetto. Richiede il server FerdiScope del 2026-12-18.

## 0.1.13 — 2026-12-15
- hooks: su `UserPromptSubmit` `forward.js` manda `ferdiscope_risposte: 1`; se il server risponde con `risposte` (`{ numero, via?, chiavi }`, mai il testo), lo passa a Claude come `systemMessage`. Così una sessione già aperta sa che Ferdi ha risposto dalla finestra del mattino. L'hook è async: può arrivare con un messaggio di ritardo. Con un server vecchio non cambia niente.
- skill ferdiscope-memoria: righe `[R]`, via libera, nota `{chi; chiedi; entro}` in fondo alle righe in sospeso, `to_history` anche per `indice:`. Richiede il server FerdiScope del 2026-12-15.

## 0.1.12 — 2026-12-05
- skill `chi-sei` nel plugin (prima era solo personale sulla VPS): risponde con l'ID Orca e il nome breve della sessione, per farla trovare a un altro agente. Così arriva su tutti i PC con ferdi-sync. Hook invariati.

## 0.1.11 — 2026-12-04
- wiki LBA: all'avvio `session-start.js` cerca `wiki/index.md` nella radice del progetto (segnaposto `.ferdiscope`, altrimenti `.git`, anche nei worktree). Se c'è aggiunge il promemoria di leggerla prima di esplorare il codice (anche su resume/compact). Se manca, all'avvio vero aggiunge la proposta di impostarla: solo in un progetto registrato, se il server dice `lba_no: false` (chiave `lba:<progetto>:no` assente), mai nella home, nella radice del disco, nelle cartelle temporanee o di scratch. Con un server senza `lba_no` non propone niente.
- skill nuova `lba-setup`: domanda breve, il "no" salvato in `lba:<progetto>:no`, procedura per raw/ e wiki/ (index.md con percorsi controllati, concepts/ dalle aree FerdiScope con link alla chiave, stack/, decisions/, WIKI-SCHEMA.md con INGEST/QUERY/LINT e fine sessione), riga di CLAUDE.md solo dopo l'ok, niente commit, avviso se si è in un worktree.
- Richiede il server FerdiScope del 2026-12-04 per la proposta (il promemoria funziona con qualsiasi server).

## 0.1.10 — 2026-11-29
- mod nuove (`hooks/mods/`, caricate da `hooks.json` → `modules`; servono Claude Code con le mod, provato su 2.1.332). Gli hook a comando sono invariati.
- `/notte`: lavoro notturno in autonomia. `/notte obiettivo: …; finito: …; vieta: …; settimana: <punti %>; finestra: <% 5 ore>` (i tetti mancanti li chiede, poi conferma). La quota viene da `$.session.usage().rateLimits` (`seven_day`, `five_hour`, quelli della status line): senza lettura Notte non parte. A fine turno riparte finché Claude non scrive `NOTTE-FINITO` (dopo aver verificato) o `NOTTE-BLOCCATO: …`; ferma al tetto settimanale (relativo alla partenza), va in pausa al tetto della finestra di 5 ore fino al reset. Vieta sempre git push, pm2, riavvii, deploy, email/messaggi, scritture e `rm` fuori dalla cartella, più i `vieta:`. Riga di stato con quota e stato; `/notte stop`, `/notte stato`. Alla fine Claude salva un `session_summary` su FerdiScope; alla sessione dopo nella stessa cartella compare un avviso. La quota è dell'account: conta anche le altre sessioni aperte.
- Reflect: su un prompt di Ferdi con frasi da regola ("d'ora in poi", "sempre", "ricordati"…) chiede a Haiku se è una regola duratura (testo mascherato con `$.session.redact`; nessuna chiamata se il prefiltro non scatta, il prompt non aspetta). Se lo è, chiede dove salvarla (FerdiScope progetto, FerdiScope globale `area:globale:strumenti`, CLAUDE.md, non salvare) e solo dopo la scelta manda a Claude l'istruzione di scriverla con `edit_memory` (riga `[S data]`, niente doppioni). `/reflect off|on|stato`. Spenta mentre Notte lavora.
- Test delle mod: `claude plugin test plugins/ferdiscope`.

## 0.1.9 — 2026-11-25
- skill nuove: `contesto-snello` (leggere file, cercare e lanciare comandi senza riempire il contesto) e `agenti-limitati` (massimo 3 sotto-agenti in parallelo, Sonnet per implementare, Opus per revisione e coordinamento). Hook e skill ferdiscope-memoria invariati.

## 0.1.8 — 2026-11-24
- skill ferdiscope-memoria: `get_memory_entries` anche come elenco (senza `keys`), tetto di 12.000 caratteri senza tagliare i valori, `set_memory_entries` con `type`, `activity_summary`; `indice:globale` corto e aree `area:globale:*` su richiesta. I tool vecchi sono deprecati fino al 2026-12-24. Hook invariati. Richiede il server FerdiScope del 2026-11-24.

## 0.1.7 — 2026-11-24
- hooks: se la risposta di `POST /hooks` contiene `avviso`, `forward.js` lo stampa come `systemMessage`. Essendo un hook async, l'avviso arriva a Claude al turno successivo e Claude lo riferisce a Ferdi (oggi: avviso di costo a 200k token di contesto, solo sessioni sulla VPS). Con un server vecchio non cambia niente.

## 0.1.6 — 2026-11-22
- SessionStart: se FerdiScope manda `testo` in `/api/context` (già composto, al massimo 1900 byte: regole essenziali, indice del progetto, ultime sessioni), il plugin passa quello così com'è; `indice:globale`, aree e filoni si leggono su richiesta. Prima il contesto superava i 15 KB e Claude Code ne mostrava solo l'inizio. Su resume/compact chiede `avvio=0` (niente sessioni). Con un server vecchio il testo resta quello di 0.1.5.
- hooks: `hooks/maschera.js` maschera anche il valore esatto di `FERDISCOPE_TOKEN`, ovunque compaia (di nuovo copia identica di `src/maschera.js` del server).

## 0.1.5 — 2026-11-21
- SessionStart: all'avvio vero (`source` startup o clear, non resume/compact) aggiunge le ultime 5 sessioni del progetto (età, filone, dimensione, id, cosa è stato fatto e dove si è fermata) e i filoni con la chiave del riassunto; Claude chiede se riprendere un filone, e per sessioni oltre 2 MB o più vecchie di 7 giorni consiglia una sessione nuova dal riassunto. Richiede FerdiScope con `sessioni`/`filoni` in `/api/context`; con un server vecchio il testo resta quello di prima.
- hooks: inoltra anche `UserPromptSubmit` (stesso mascheramento dei segreti), così le descrizioni automatiche delle sessioni del PC vedono le richieste di Ferdi.

## 0.1.4 — 2026-11-21
- hooks: prima di inoltrare un evento `forward.js`/`lib.inoltraEvento` maschera i segreti (`sk-ant-…`, token Telegram e GitHub, chiavi Google `AIza…`, blocchi `PRIVATE KEY`, `Bearer …`, valori di `PASSWORD/SECRET/TOKEN/API_KEY=…` e dei campi JSON con quei nomi) con `[MASCHERATO:<tipo>]`, e taglia ogni campo di testo oltre `FERDISCOPE_MAX_CAMPO` caratteri (default 20000). Regole in `hooks/maschera.js`, copia identica di `src/maschera.js` del server.
- hooks: `inoltraEvento` e `chiediContesto` verso URL non locali partono solo con token **e** in https (prima `inoltraEvento` non controllava niente).

## 0.1.2 — 2026-11-20
- hooks: `"onFailure": "continue"` su tutti gli hook (SessionStart, PreToolUse, PostToolUse, Stop), così in Code Mode un hook che fallisce o va in timeout non blocca la chiamata.
