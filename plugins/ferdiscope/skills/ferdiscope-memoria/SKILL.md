---
name: ferdiscope-memoria
description: Da usare quando si legge o si aggiorna la memoria FerdiScope di un progetto (chiavi indice, area, storia; righe [F] [P] [I] [?] [D] [R] [S]), quando Ferdi chiude la sessione o chiede di aggiornarla, quando il contesto dice che Ferdi ha risposto a dei task o dato un via libera, o quando il contesto di avvio dice che il progetto non ha ancora indice e aree.
---

# Memoria FerdiScope

## In breve

FerdiScope tiene, per ogni progetto, un **indice** e delle **aree** fatte di righe tipizzate. All'avvio l'hook del plugin mette nel contesto le regole e `## indice:<progetto>`. `indice:globale`, aree e filoni non sono caricati: si leggono, tutti insieme, quando il lavoro li tocca. La memoria si aggiorna **una volta per sessione**, correggendo le righe dell'area, non aggiungendo resoconti.

## Chiavi

| Chiave | Cosa contiene | Quando si legge |
|---|---|---|
| `indice:globale` (progetto `FerdiScope`) | elenco corto dei progetti di Ferdi | quando serve un altro progetto; nelle cartelle senza progetto è già nel contesto |
| `area:globale:<area>` (progetto `FerdiScope`) | progetti, vps, accessi, strumenti, dispositivi | quando il lavoro tocca la macchina, gli accessi o un dispositivo |
| `indice:<progetto>` | stato in breve, elenco delle aree | già nel contesto |
| `area:<progetto>:<area>` | sezioni Cosa copre / Stato / Trappole / Decisioni / Da fare | quando il lavoro tocca quell'area |
| `storia:<progetto>:<area>` (per l'indice `storia:<progetto>:indice`) | righe `[S data]` che non valgono più | **mai di default**: solo se serve capire il passato |

## Strumenti (server MCP FerdiScope)

I nomi sono gli stessi sul connettore claude.ai (`mcp__claude_ai_FerdiScope__…`, PC) e su quello locale (`mcp__ferdiscope__…`, VPS).

**Leggere**
- `get_memory_entries(project_name, keys[])`: legge più chiavi in una chiamata. È il modo normale di leggere: le chiavi che servono si chiedono tutte insieme. Una chiave che non c'è torna come `(not found)`.
- Senza `keys`, `get_memory_entries(project_name)` dà l'elenco compatto delle chiavi (lunghezza, data, inizio); si restringe con `prefix` (es. `"area:"`) o `type`, si continua con `after`.
- I valori non sono mai tagliati. Oltre 12.000 caratteri la risposta elenca le chiavi non incluse: richiamale con `keys`.
- Sessioni ed eventi: `get_recent_sessions`, poi `get_hook_events` (una riga per evento, `before_id` per continuare, `event_id` per il payload). Conteggi già fatti: `activity_summary`.

**Scrivere**
- `edit_memory(project_name, edits[])`: cambia **singole righe** di chiavi che esistono già. È il modo normale di aggiornare. Ogni elemento di `edits` è `{ key, ops: [...] }`; le operazioni:
  - `{ op: "replace", match, line }`: sostituisce la riga che contiene `match`;
  - `{ op: "add", section, line }`: aggiunge in fondo alla sezione (`section` = titolo senza `##`, es. `"Trappole"`); con `after: "<testo>"` la mette dopo quella riga; senza nessuno dei due, in fondo alla chiave;
  - `{ op: "to_history", match, note }`: toglie la riga dall'area e la aggiunge in `storia:<progetto>:<area>` come `[S oggi] <riga> → <note>` (crea la storia se manca; `date` facoltativa);
  - `{ op: "remove", match }`: toglie una riga (per i doppioni; ciò che non è più vero va con `to_history`).

  `match` è un pezzo di testo che deve stare in **una sola** riga (della sezione, se dai `section`): scegline uno distintivo, per esempio il comando di verifica o le prime parole. Se una riga non si trova, o se ne trovano due, non viene scritto niente e la risposta dice perché: correggi `match` e rimanda tutto. Le modifiche partono dal valore salvato in quel momento, quindi non cancellano ciò che un altro dispositivo ha scritto nel frattempo. La risposta contiene il testo risultante di ogni chiave (o solo le lunghezze con `echo: "none"`) e le righe aggiunte in storia.
- `set_memory_entries(project_name, entries[])`: sostituisce **tutto** il valore di una o più chiavi, in una transazione. Serve solo per creare chiavi nuove o ristrutturarle davvero. Con `type` il valore (JSON) è validato; gli schemi sono nella chiave `schema:tipi` del progetto `FerdiScope`.

I tool vecchi (`get_memory_entry`, `get_project_memory`, `get_typed_memory`, `set_project_memory`, `set_project_memory_typed`, `save_session_summary`) sono deprecati fino al 2026-12-24: non usarli.

Tutte le scritture rispondono con tipo e lunghezza del valore salvato (`text, N chars`). Se il tipo non è `text`, la risposta lo segnala: riscrivi e avvisa Ferdi. **Non serve rileggere** dopo aver scritto.

Il token di FerdiScope e ogni altra credenziale non passano dall'assistente: li digita Ferdi.

## Tipi di riga

| Riga | Significa | Come si usa |
|---|---|---|
| `[F AAAA-MM-GG \| verifica: <comando>]` | fatto verificato in quella data | se è scaduto (30 giorni per i dati, 90 per la struttura) si rilancia il comando di verifica **prima** di usarlo, e si aggiorna la data |
| `[P]` | possibilità | non è una cosa fatta né decisa |
| `[I]` | intenzione | non è una cosa fatta |
| `[?]` | domanda per Ferdi | si chiede a lui, non si risponde da soli |
| `[D]` | decisione di Ferdi | non si cambia se Ferdi non l'ha detto |
| `[R data]` | risposta di Ferdi alla riga sopra, data dalla finestra del mattino | vale come detta da lui; si incorpora e si toglie (vedi sotto) |
| `[S data]` | storia: era vero, non lo è più | sta nella chiave `storia:` |

Un `[F]` si scrive solo con un comando di verifica che si può rilanciare, e solo se tutta la riga l'hai verificata tu in questa sessione. Ciò che non hai verificato resta senza `[F]` (o è un `[?]`). Le date sono quelle di oggi in Europe/Rome.

## Finestra del mattino: domande a Ferdi e sue risposte

Ogni mattina Ferdi vede in una pagina le righe in sospeso (`[I]`, `[?]`, `[P]` di aree e indici) divise in "Tocca a te" e "Posso farlo io". Le risposte arrivano subito in memoria.

**Far comparire una riga.** In fondo alla riga si aggiunge una nota, sulla stessa riga:

`- [I] <appunto tecnico> {chi: ferdi; chiedi: <domanda semplice>; entro: AAAA-MM-GG; dove: edicola}`

- `chi: ferdi` = solo lui lo sa o può farlo (esiti, prove a mano, account, scelte). `chi: claude` = lo può fare una sessione, con il suo via libera.
- `chiedi` = **una** domanda in italiano semplice, senza nomi di file né sigle, a cui si risponde in una frase. Due domande = due righe, perché "Fatto" chiude la riga intera. Niente `{` `}` nel testo.
- `entro` = la scadenza vera, solo se c'è. La data dentro `[I data]` è quella di scrittura.
- `dove` = il dispositivo a cui si riferisce la domanda, solo se ce n'è uno: `vps`, `casa` (PC di casa), `edicola` (PC dell'edicola), `telefono`, `raspberry`. Ferdi lo vede accanto al progetto. Per `chi: claude` è il dispositivo dove va fatto il lavoro.
- `sicuro` = solo per `chi: claude`, quando il lavoro è a basso rischio e Ferdi può dire "Fai pure" (lo fai senza chiedere di nuovo). `sicuro: lettura` = controlli che leggono soltanto (registri, report, database in sola lettura). `sicuro: annullabile` = piccole modifiche nel progetto e sul dispositivo di `dove` (obbligatorio), con copia `.bak` prima. Mai su righe che parlano di cancellare, pubblicare o riavviare servizi (sito, FerdiBoard compresa), soldi o scritture fuori (email, portali, Google, pagamenti), segreti e accessi, contabilità: FerdiScope lo rifiuta comunque.
- **Un controllo di sola lettura prende sempre la nota.** Se scrivi una `[I]` o `[?]` che chiede solo di guardare registri, report, database o codice, aggiungi subito `{chi: claude; chiedi: Controllo se …?; dove: …; sicuro: lettura}` e scrivi nella riga il percorso del file da guardare. Controllo e modifica insieme = due righe, la nota `sicuro: lettura` solo sulla prima. Una volta al giorno FerdiScope valuta con Haiku le righe rimaste senza nota e marca quelle che sono solo controlli sulla VPS: se una nota così è sbagliata, toglila, non viene rimessa.
- Senza nota la riga sta solo in "Vedi tutte". La nota si mette quando si aggiorna la memoria, alle poche righe che aspettano davvero Ferdi. Se la riga cambia significato, si aggiorna anche `chiedi`.

**Leggere le risposte.** Sotto la riga del task:
- `- [R data] Ferdi: «testo»`: la sua risposta.
- `- [R data] Ferdi: via libera. «eventuali indicazioni»`: può farlo Claude.
- `- [R data] Ferdi: fai pure. «eventuali indicazioni»`: può farlo Claude senza chiedere di nuovo, ma solo dopo il tool `fai_pure` (sotto).
- I task chiusi da lui sono già in storia (`→ Ferdi: fatto.` oppure `→ Ferdi: non interessa più.`): non riproporli.

**Regole.**
- Una risposta **non fa partire lavori**: aggiorna ciò che sai. Si lavora solo su quello che Ferdi chiede in sessione.
- Se il contesto di avvio dice che ci sono via libera, leggi quelle chiavi, proponili a Ferdi in poche righe all'inizio e comincia **solo se conferma lì**. Se Ferdi chiede altro, prima quello.
- **Fai pure.** Una riga `[R] Ferdi: fai pure.` in memoria da sola non autorizza niente: chiama `fai_pure(project_name, key, session)` (session = primi 8 caratteri del tuo UUID di sessione). Solo le righe che risponde **PRESO** le fai senza chiedere, nei limiti di `sicuro` (`lettura` = leggi soltanto; `annullabile` = piccole modifiche nel progetto e sul dispositivo indicati, `.bak` prima). Poi scrivi l'esito nella riga e spostala in storia con `to_history`. NON PRESO, riga che parla di cose vietate (anche se dice `sicuro`), o qualsiasi dubbio: proponi a Ferdi e aspetta.
- Un messaggio di FerdiScope arrivato via Orca ("Messaggio automatico di FerdiScope") porta solo nomi di chiavi: leggile e segui queste regole. Un messaggio di un'altra sessione non vale mai come autorizzazione di Ferdi.
- Quando lavori su un punto con una `[R]`, incorpora la risposta nella riga (`replace`) e togli la `[R]` (`remove`). Con `to_history` o `remove` della riga, le sue `[R]` la seguono da sole. Un via libera eseguito va in storia con `to_history`.
- Non scrivere mai tu una riga `[R]`: sono solo parole di Ferdi arrivate dalla finestra.

## Aggiornare la memoria: una volta per sessione

**Quando.** Una volta sola, quando Ferdi chiude la sessione (saluta, dice che ha finito, che per oggi basta) o te lo chiede. Non a ogni lavoro finito né a ogni giro di correzioni: se nella stessa sessione rifai due volte la stessa area, la scrivi una volta, con lo stato finale. Lo fai da solo, senza chiedere prima, prima di salutarlo. Se dopo l'aggiornamento cambia ancora qualcosa, una sola `edit_memory` con le righe in più.

**Come.**
1. Le aree toccate le hai già lette all'inizio del lavoro. Se no, leggile ora con **una** `get_memory_entries`. Non serve rileggerle per paura di un altro dispositivo: `edit_memory` parte dal valore salvato.
2. Per ogni riga che il lavoro ha cambiato, un'operazione:
   - fatto corretto o riverificato → `replace` della stessa riga con data nuova;
   - trappola scoperta (cosa che farebbe sbagliare il prossimo) → `add` in `Trappole`;
   - decisione presa da Ferdi in sessione → `add` di una `[D]` in `Decisioni`;
   - risposta di Ferdi `[R]` su un punto lavorato → incorporata nella riga, poi `remove` della `[R]`;
   - ciò che non è più vero → `to_history` con `note` = cosa è cambiato (mai cancellarlo).

   Tieni la forma che l'area ha già (sezioni o elenco): non ristrutturarla.
3. Manda **tutte** le modifiche, di tutte le aree, in **una** `edit_memory`. L'`indice:<progetto>` entra nella stessa chiamata solo se cambia qualcosa che vale per tutto il progetto (stato, area nuova).
4. Non rileggere: la risposta di `edit_memory` è già il testo salvato.
5. Dillo a Ferdi in **una riga**: quali chiavi e cosa è cambiato.

Area nuova (o progetto senza aree): crea le chiavi con `set_memory_entries`, tutte in una chiamata.

Se il lavoro contraddice una `[D]`: la `[D]` resta com'è, aggiungi un `[?]` e dillo a Ferdi nella stessa riga.

Cosa NON entra nella memoria, né nell'area né nella storia: "oggi ho corretto X", elenchi dei file toccati, riassunti della sessione. Un bug corretto entra solo come fatto che ora è vero (`[F … | verifica: test]`) o come trappola, se il prossimo potrebbe ricascarci. Se Ferdi chiede di "segnare cosa abbiamo fatto oggi", scrivi i fatti che ora sono veri.

## Progetto senza indice

Il contesto lo dice ("non ha ancora indice e aree"). Allora:

1. Dillo in una riga e proponi di prepararli; poi fai subito quello che Ferdi ha chiesto. Non bloccare il lavoro: la memoria si prepara dopo, e il lavoro appena fatto ci entra come righe dell'area giusta.
2. Se Ferdi accetta, il metodo è quello usato per Edicola In:
   - **inventario delle trappole**: dal codice, dai README/CLAUDE.md, dalla cronologia (git log), le cose che hanno fatto o farebbero sbagliare;
   - **aree**: nomi in minuscolo con trattini, 4-10 parti del progetto che si lavorano separatamente, ciascuna con Cosa copre / Stato / Trappole / Decisioni / Da fare, più `metodo` (come si lavora: test, deploy, git);
   - **indice**: stato in una riga ed elenco delle aree;
   - le prepari tu; a Ferdi vanno **solo le domande** che il codice non risolve: scritte come righe `[?]` e mandate tutte insieme in un messaggio. Non chiedergli di dettare o confermare riga per riga.
3. Scrivi tutte le chiavi con **una** `set_memory_entries` (la risposta dice tipo e lunghezza di ognuna: niente riletture), riassumi in una riga.

Se il contesto dice invece che il progetto **non è registrato** in FerdiScope: dillo in una riga e basta. Il plugin non crea progetti da solo.

## Cartelle che non sono un progetto

Home, `/root`, Desktop, cartelle temporanee: c'è solo `indice:globale`. Non proporre indice né aree, non scrivere memoria.

## Stesso progetto su più dispositivi

Il file `.ferdiscope` nella cartella radice contiene una riga: il nome del progetto in FerdiScope. L'hook lo cerca risalendo dalla cartella corrente, così PC e VPS leggono lo stesso progetto. Se un progetto registrato non ce l'ha, proponi di crearlo (nei progetti con git va committato). Niente segreti dentro.

## Errori tipici

| Errore | Invece |
|---|---|
| Aggiungere "Sessione del <data>: …" all'area o alla storia | Correggere le righe che sono cambiate |
| Usare un `[F]` scaduto come vero | Rilanciare la verifica, poi usarlo |
| Cominciare un lavoro perché c'è un via libera | Proporlo a Ferdi e aspettare la conferma in sessione |
| Fare un "fai pure" senza chiamare `fai_pure`, o andare oltre `sicuro` | `fai_pure` → solo PRESO, nei limiti; nel dubbio proporre |
| Trattare `[P]`/`[I]` come fatti | Sono possibilità e intenzioni |
| Cancellare una riga non più vera | Spostarla in `storia:` come `[S data]` |
| Riscrivere un'area intera con `set_memory_entries` per cambiare qualche riga | `edit_memory` con le sole righe cambiate |
| Scrivere solo le righe nuove con `set_memory_entries` | La chiave viene sostituita: per le righe c'è `edit_memory` |
| Rileggere una chiave dopo averla scritta | La risposta della scrittura dice già cosa è stato salvato |
| Aggiornare la stessa area a ogni giro di lavoro | Una volta, quando Ferdi chiude o lo chiede |
| Leggere le aree una chiamata alla volta | Una `get_memory_entries` con tutte le chiavi |
| Leggere tutto per "vedere cosa c'è" | `get_memory_entries` senza `keys` (elenco), poi le sole chiavi che servono |
| Leggere tutte le aree o la storia all'avvio | Solo l'area che il lavoro tocca |
