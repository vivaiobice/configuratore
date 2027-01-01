<!-- release-documentation:current -->
# Verifica 1.3.18 — 1 gennaio 2027

## Esito
- Suite di regressione mirata (interfaccia, mappa, mobile, Conteggi, Media, Suolo, cronologia e integrazioni): 689 prove, 683 superate, 5 non superate già riprodotte sulla base 1.3.17 con le stesse asserzioni e 1 saltata.
- Nuovi test: colonna alternata barra/popup, riepilogo esterno allo scroll, richiamo da margine e linguetta con mouse/touch, commutazione popup, struttura dei comandi e allineamento dei cinque pulsanti; prova dell'app reale in emulazione DOM con un campo fittizio, aggiunta punto, chiusura popup, persistenza del punto e riapertura con modifica disattivata. Tutti superati.
- 240 file JS/MJS verificati sintatticamente, nessun errore; 49 risorse offline Conteggi ricostruite.
- Verificato che tutti i file applicativi della 1.3.17 diversi da index.html, i due fogli CSS di Affina, src/app.js e src/refinement-windows.js sono invariati a meno della stringa coordinata di release.

## Limiti
I cinque test storici non allineati già sulla base sono: fullscreen mobile legacy; ordine delle sezioni desktop (V36); otto schede Affina (V39); intestazioni desktop (V40); collocazione Aree escluse (V1.0.4). Il test profilo mobile è saltato. Non è stato eseguito il collaudo visivo in un browser reale: il binario Chromium non è installato. Le verifiche DOM e CSS non certificano la resa grafica sui dispositivi reali. Provare layout e posizioni su desktop e touch dopo il caricamento, oltre a zoom, catasto e righello.

Il calcolo geometrico, i servizi cloud e le migrazioni non sono stati modificati. La suite geometrica completa e i limiti residui della [QA 1.3.14](QA_RELEASE_1.3.14.md) non sono ricollaudati integralmente. Nessuna pubblicazione remota.
