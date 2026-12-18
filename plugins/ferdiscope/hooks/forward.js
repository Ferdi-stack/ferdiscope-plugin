// Hook di inoltro del plugin FerdiScope (UserPromptSubmit, PreToolUse, PostToolUse, Stop):
// manda l'evento a <FERDISCOPE_URL>/hooks aggiungendo `ferdiscope_project`
// quando la cartella sta sotto un segnaposto `.ferdiscope`. Prima dell'invio
// lib.inoltraEvento maschera i segreti e taglia i campi oltre FERDISCOPE_MAX_CAMPO
// (default 20000 caratteri); verso URL non locali parte solo con token e in https.
// Stampa solo l'eventuale avviso del server e le risposte della finestra del mattino, esce sempre con 0 e termina entro ~3,5 s
// (gli hook async non hanno il timeout imposto da Claude Code).
'use strict';

function esci() {
  process.exit(0);
}

setTimeout(esci, 3500).unref();

async function main() {
  const lib = require('./lib.js');
  const cfg = lib.config(process.env);
  if (!cfg.url) return;
  const evento = lib.analizzaInput(await lib.leggiStdin());
  if (!evento) return;
  const segnaposto = lib.trovaSegnaposto(typeof evento.cwd === 'string' ? evento.cwd : '');
  if (segnaposto) evento.ferdiscope_project = segnaposto.nome;
  // 0.1.13: dice al server che questo plugin sa passare a Claude il campo `risposte`.
  if (evento.hook_event_name === 'UserPromptSubmit') evento.ferdiscope_risposte = 1;
  // 0.1.14: computer e terminale Orca, per il recapito delle risposte alla sessione giusta.
  if (evento.hook_event_name === 'UserPromptSubmit' || evento.hook_event_name === 'Stop') {
    const d = lib.dove(process.env);
    if (d) evento.ferdiscope_dove = d;
  }
  const r = await lib.inoltraEvento(cfg, evento, 3000, lib.maxCampo(process.env));
  // 0.1.7: avviso di costo del server. Da un hook async arriva a Claude al turno dopo (Ferdi non lo vede): lo riferisce Claude.
  const messaggi = [];
  if (r && r.avviso) messaggi.push(`${r.avviso} Riferiscilo a Ferdi in una riga, poi continua normalmente.`);
  if (r && r.risposte) messaggi.push(lib.testoRisposte(r.risposte));
  if (messaggi.length) process.stdout.write(JSON.stringify({ systemMessage: messaggi.join('\n\n') }));
}

main().then(esci, esci);
