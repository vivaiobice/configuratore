<!-- release-documentation:historical -->
> **Documento storico:** il testo descrive la propria release/data e gli esiti di allora; non va usato come istruzione operativa o di pubblicazione corrente.
> Per lo stato attuale e i riferimenti validi vedere [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md) e [DOCUMENTAZIONE_RELEASE.md](DOCUMENTAZIONE_RELEASE.md): nel quadro 1.3.13 il backend Counts è già attivo; sospensioni e 404 citati sotto si riferiscono al momento storico descritto.

# V32 — Rapporto di verifica hotfix profilo

Data: 22 settembre 2026  
Ambiente: TEST  
LIVE: non modificato

## Difetto riprodotto

La V31 caricava `app.js?v=31`, ma questo importava `project-sync.js` senza cache bust. Un browser che
aveva già visitato la V30 poteva riutilizzare il vecchio modulo, nel quale `suspend()` non esisteva.
Il hook eseguito prima di registrazione e login terminava quindi con:

`projectSync?.suspend is not a function`

## Correzione

- Import aggiornato a `project-sync.js?v=32`.
- Entry point, shell mobile, manifest e badge aggiornati a V32.
- Aggiunto test automatico specifico per impedire la regressione.
- Nessuna modifica a schema Supabase, Edge Function, editor, calcoli o `styles.css` desktop.

## Gate

- Test mirati autenticazione/sincronizzazione/release: 48/48.
- Suite completa: 354/354.
- Controllo sintassi JavaScript: superato.
- Test di regressione osservato prima in RED e poi in GREEN.
