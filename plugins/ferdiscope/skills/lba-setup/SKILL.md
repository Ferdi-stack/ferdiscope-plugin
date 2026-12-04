---
name: lba-setup
description: Imposta la Living Book Architecture (LBA v2.0) in un progetto, cioè raw/ e wiki/ con index.md, concepts/, stack/, decisions/ e WIKI-SCHEMA.md. Da usare solo dopo che Ferdi ha detto sì alla proposta del contesto di avvio ("Progetto senza wiki LBA") o quando lo chiede lui ("imposta la LBA", "crea la wiki del progetto"). Contiene anche cosa fare se Ferdi dice no.
---

# Impostare la wiki LBA in un progetto

La LBA tiene la conoscenza **compilata** del progetto in `wiki/`, mentre i materiali grezzi (appunti, documenti, export) stanno in `raw/`. Claude parte da `wiki/index.md` invece di esplorare il codice ogni volta. FerdiScope resta la fonte di **stato, trappole e cose da fare**: la wiki spiega *com'è fatto* il progetto, la memoria FerdiScope dice *a che punto è*.

## Quando

- All'avvio l'hook del plugin aggiunge una riga "Progetto senza wiki LBA": fai a Ferdi **una domanda breve** ("Il progetto non ha la wiki LBA: la imposto?") e non toccare niente finché non risponde.
- **Se dice no**: salva con `set_memory_entries` la chiave `lba:<progetto>:no` nel progetto FerdiScope indicato nella riga, con valore una riga `[D AAAA-MM-GG] Ferdi non vuole la wiki LBA in questo progetto: <motivo, se l'ha detto>.` Da quel momento l'hook non la ripropone, su nessun dispositivo. Per riproporla basta cancellare la chiave (`delete_memory`).
- **Se dice sì**: segui la procedura qui sotto.
- Se nel contesto c'è invece "Wiki LBA del progetto: …", la wiki esiste già: leggi `wiki/index.md` prima di esplorare il codice.

## Procedura (dopo il sì)

Lavora nella radice del progetto (la cartella col segnaposto `.ferdiscope` o con `.git`; la riga di avvio la nomina).

1. **Prima di scrivere, controlla:**
   - se `wiki/` o `raw/` esistono già in parte: non sovrascrivere niente, completa solo quello che manca e dillo;
   - se sei in un **worktree** (`git rev-parse --git-dir` diverso da `--git-common-dir`, oppure `.git` è un file): annotalo per il riepilogo finale.
2. **Raccogli il materiale**, senza riempire il contesto (skill `contesto-snello`):
   - struttura: `git ls-files | head -200` (o `rg --files`), `wc -l` sui file principali, `grep -n` su funzioni ed export;
   - `CLAUDE.md` e `README` del progetto;
   - memoria FerdiScope: `indice:<progetto>` (già nel contesto) e tutte le `area:<progetto>:*` in **una** chiamata `get_memory_entries`.
3. **Crea le cartelle e i file:**

   ```
   raw/README.md
   wiki/index.md
   wiki/WIKI-SCHEMA.md
   wiki/concepts/<concetto>.md
   wiki/stack/<tecnologia>.md
   wiki/decisions/<slug>.md
   ```

   - `raw/README.md`: due righe, "Qui vanno i materiali grezzi (appunti, documenti, export). Non si leggono direttamente: si compilano in `wiki/` con l'operazione INGEST di `wiki/WIKI-SCHEMA.md`."
   - `wiki/WIKI-SCHEMA.md`: il modello qui sotto, così com'è.
   - `wiki/index.md`: una **riga per ogni file o modulo importante**, con cosa fa e dove sta, divisa in sezioni (Stack, Concetti, Decisioni, Codice). **Ogni percorso va controllato** che esista (`ls` o `test -e` su tutti, in un comando solo) prima di scriverlo. In testa: nome del progetto, una frase su cosa fa e la data.
   - `wiki/concepts/`: una pagina per ogni area FerdiScope del progetto (`area:<progetto>:<area>`), con quello che l'area **copre** e come funziona quella parte. **Stato, trappole e da-fare non si copiano**: in fondo alla pagina metti `Stato, trappole e da fare: memoria FerdiScope, chiave area:<progetto>:<area>.` Se il progetto non ha aree, ricava i concetti dal codice (pochi, quelli veri).
   - `wiki/stack/`: una pagina per ogni tecnologia che conta (runtime, framework, servizi esterni, deploy), con versione e dove è configurata.
   - `wiki/decisions/`: una pagina per ogni ADR o decisione `[D]` importante già scritta in `CLAUDE.md` o nelle aree, con un link alla fonte. Non inventare decisioni.
   - Pagine corte, in italiano semplice, con link relativi tra loro (`[testo](../stack/x.md)`); niente segreti, token, password o contenuto di `.env`.
4. **CLAUDE.md**: chiedi a Ferdi se aggiungere questa riga (e aggiungila solo dopo il sì):

   > Prima di esplorare il codice leggi `wiki/index.md`; segui `wiki/WIKI-SCHEMA.md`; a fine sessione aggiorna le pagine toccate.

5. **Niente commit né push** se Ferdi non lo chiede.
6. **Riepilogo** in poche righe: cartelle e quante pagine create, percorsi controllati, cosa non è stato compilato (lacune), se CLAUDE.md è stato cambiato. **Se sei in un worktree, dillo chiaramente**: la wiki arriva sulle altre copie del progetto solo con commit e merge su `main`.

Se la memoria FerdiScope del progetto va aggiornata (per esempio una riga nell'indice che dice che c'è la wiki), fallo una volta sola a fine sessione con la skill `ferdiscope-memoria`.

## Modello di `wiki/WIKI-SCHEMA.md`

```markdown
# Wiki Schema — Regole di gestione

Regole che l'agente segue per mantenere questa wiki. Fonte: Living Book Architecture v2.0.
Stato, trappole e cose da fare del progetto non stanno qui: stanno nella memoria FerdiScope (chiavi `indice:` e `area:`).

---

## Operazione: INGEST
Quando viene aggiunto un file in `raw/`:
1. Leggi il file sorgente.
2. Crea o aggiorna la pagina `wiki/` corrispondente.
3. Aggiorna `wiki/index.md` con il nuovo nodo.
4. Aggiungi i link alle pagine correlate.
5. Segnala le contraddizioni con il contenuto esistente.

## Operazione: QUERY
Per rispondere a una domanda sul progetto:
1. Leggi `wiki/index.md`.
2. Vai alle pagine rilevanti.
3. Rispondi dal compilato, non dai `raw/`.
4. Se la risposta non è nella wiki, cercala nel codice o in `raw/`, poi compilala nella pagina giusta.

## Operazione: LINT (ogni tanto, o quando Ferdi lo chiede)
1. Pagine `wiki/` senza link in entrata (orfane).
2. Concetti citati ma senza pagina propria.
3. Contraddizioni tra pagine.
4. ADR o decisioni senza pagina in `wiki/decisions/`.
5. Percorsi in `wiki/index.md` che non esistono più.
6. Report in `wiki/lint-report.md`.

## Fine sessione
Aggiorna le pagine toccate dal lavoro della sessione (e `wiki/index.md` se sono cambiati file o moduli importanti). Lo stato va nella memoria FerdiScope, non qui.

## Tipi di pagina

| Cartella | Contenuto |
|---|---|
| `concepts/<nome>.md` | Un concetto tecnico o di dominio (di solito un'area FerdiScope) |
| `stack/<tecnologia>.md` | Una tecnologia del progetto |
| `decisions/<slug>.md` | Sintesi di un ADR o di una decisione |
| `index.md` | Mappa di navigazione, sempre aggiornata |
```
