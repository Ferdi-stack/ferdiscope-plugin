# ferdiscope-plugin

Marketplace `ferdi-stack` con il plugin `ferdiscope`: porta la memoria di FerdiScope in ogni sessione di Claude Code (PC, portatile, VPS).

Versione 0.1.13 (finestra del mattino: avviso delle risposte di Ferdi e righe `[R]`; vedi CHANGELOG). Dalla 0.1.12 la skill `chi-sei`. Dalla 0.1.11 la wiki LBA: promemoria o proposta all'avvio, skill `lba-setup`. Dalla 0.1.10 le mod `/notte` e Reflect, in `hooks/mods/`. Dalla 0.1.9 le skill `contesto-snello` e `agenti-limitati`. Dalla 0.1.8 la skill di memoria è allineata ai tool compatti del server. Dalla 0.1.7 passa a Claude l'avviso del server, per esempio quello di costo. Dalla 0.1.6 il contesto di avvio sta entro 1900 byte. Dalla 0.1.5:

- `hooks/session-start.js` (SessionStart): chiede `GET <FERDISCOPE_URL>/api/context` e passa a Claude le regole, `indice:globale` e `indice:<progetto>`; all'avvio vero (non su resume/compact) anche le ultime 5 sessioni del progetto con descrizione, filone, età e dimensione, e i filoni con la chiave del loro riassunto, così Claude può chiedere se riprendere un filone. Se FerdiScope non risponde entro 3 s, o manca il token verso un URL non locale, passa una riga "memoria FerdiScope non disponibile".
- Wiki LBA (0.1.11): `session-start.js` cerca `wiki/index.md` nella radice del progetto (segnaposto `.ferdiscope`, altrimenti la cartella con `.git`). Se c'è, aggiunge il promemoria "leggi `wiki/index.md` prima di esplorare il codice". Se manca, all'avvio vero propone a Ferdi di impostarla (skill `lba-setup`), ma solo in un progetto registrato in FerdiScope e se non esiste la chiave `lba:<progetto>:no` (il server la segnala come `lba_no` in `/api/context`). Mai nella home, nella radice del disco, nelle cartelle temporanee o di scratch.
- `hooks/forward.js` (UserPromptSubmit, PreToolUse, PostToolUse, Stop, in background): inoltra l'evento a `POST <FERDISCOPE_URL>/hooks`, aggiungendo `ferdiscope_project` quando la cartella sta sotto un segnaposto `.ferdiscope`. Prima dell'invio maschera i segreti (`hooks/maschera.js`) e taglia i campi di testo oltre `FERDISCOPE_MAX_CAMPO` caratteri (default 20000); verso URL non locali parte solo con token e in https.
- Segnaposto `.ferdiscope`: un file di una riga con il nome del progetto in FerdiScope, nella cartella radice del progetto (niente segreti).

Test: `node --test plugins/ferdiscope/tests/*.test.js` (hook) e `claude plugin test plugins/ferdiscope` (mod).

## Installazione

```
claude plugin marketplace add Ferdi-stack/ferdiscope-plugin
claude plugin install ferdiscope@ferdi-stack
```

## Variabili d'ambiente

Da impostare a mano su ogni dispositivo, **mai nel repository**:

- `FERDISCOPE_URL`: sul VPS `http://localhost:3010`, altrove `https://www.edicolain.it/ferdiscope`
- `FERDISCOPE_TOKEN`: lo digita Ferdi (`setx` su Windows, `~/.bashrc` o `/etc/environment` sul VPS)

### File di riserva `~/.ferdiscope.json`

Se le variabili mancano (per esempio in un terminale aperto prima di `setx`), gli hook leggono
`~/.ferdiscope.json` (oppure il percorso in `FERDISCOPE_CONFIG`):

```json
{ "url": "https://www.edicolain.it/ferdiscope", "token": "..." }
```

Le variabili vincono sul file, campo per campo. Il file sta solo nella home del dispositivo, **mai nel repository**.
