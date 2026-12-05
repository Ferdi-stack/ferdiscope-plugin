---
name: chi-sei
description: Risponde con l'ID Orca e il nome breve di questa sessione, pronti da copiare e passare a un altro agente. Trigger: "/chi-sei", "chi sei", "dammi il tuo ID Orca e il tuo nome breve".
---

# /chi-sei

Ferdi vuole i due dati che servono a un altro agente per trovare questa sessione e scriverle. Non fare altro.

## Passi (in parallelo)

1. **ID Orca**: leggi la variabile d'ambiente `ORCA_AGENT_SESSION_ID`.
   - Windows/PowerShell: `$env:ORCA_AGENT_SESSION_ID`
   - Linux/macOS/bash: `echo "$ORCA_AGENT_SESSION_ID"`
2. **Nome breve**: chiama lo strumento `ListAgents` (se è differito, caricalo prima con ToolSearch `select:ListAgents`). La prima riga dice "This session is <nome> [<ref>]": il nome breve è `<nome>`.

## Risposta

Solo questo blocco, niente altro testo:

```
ID Orca:    orca_session_id:<valore>
Nome breve: <nome>
```

Se uno dei due manca (variabile vuota perché la sessione non è aperta da Orca, oppure ListAgents non disponibile), scrivi al suo posto `non disponibile` e aggiungi sotto una sola riga con il motivo.
