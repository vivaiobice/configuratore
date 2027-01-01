<!-- release-documentation:current -->
> Documento corrente della 1.3.13. Stato operativo: [STATO_PIATTAFORMA.md](../../STATO_PIATTAFORMA.md). Archivio e criteri di lettura: [indice delle release](../../DOCUMENTAZIONE_RELEASE.md).

# Attivazione Conteggi 1.3.13

Questo documento è lo stato corrente e sostituisce, per l'attivazione Conteggi, le istruzioni storiche. Progetto esistente: `lnclwslcjufwdbmsxljf`, configuratore-vivai-obice. Non creare un secondo backend o un altro sistema di accesso.

## Stato verificato al 5 novembre 2026

Le quattro migrazioni Conteggi sono state applicate atomicamente tramite l'editor SQL del progetto esistente, dopo i precedenti tentativi del collegamento terminati con conferma scaduta. La cronologia contiene le quattro versioni e i rispettivi nomi esatti. Sono presenti `counts_lists`, `counts_entries`, `counts_operations`, `counts_notice_receipts`, `counts_submissions`, `counts_deliveries`; RLS è attivo su tutte e sei. Non è concessa SELECT ad `anon` né DML diretto ai client.

Le funzioni risultano ACTIVE: `counts-api` versione 2, `counts-admin` versione 2 e `submit-counts` versione 3, tutte con verifica JWT attiva. Il sorgente remoto di ciascuna corrisponde esattamente al bundle normale verificato. Il collaudo HTTP reale ha superato 14 controlli; la configurazione normale di `submit-counts` è ripristinata. Nessuna pubblicazione del sito statico è stata eseguita.

## Schema applicato

Queste quattro migrazioni additive risultano installate, in questo ordine. **Non rieseguirle** e non eliminare tabelle per installarle di nuovo:

1. `supabase/migrations/20261002025102_counts_v1.sql`
2. `supabase/migrations/20261002084108_counts_verified_guest_transfer.sql`
3. `supabase/migrations/20261002220000_counts_reading_moves.sql`
4. `supabase/migrations/20261105193016_counts_admin_owner_kind.sql`

Le prime tre conservano il codice precedentemente consegnato. La quarta risolve il permesso necessario alla consultazione Admin senza concedere SELECT generale su Auth. Le tabelle restano protette da RLS; le mutazioni CAS/idempotenti sono riservate al servizio. Il lettore Admin completo rimane SECURITY INVOKER, con il solo piccolo lookup di classificazione in schema privato e riservato al servizio.

`scripts/verify-counts-activation.sql` è stato eseguito sul database LIVE dopo le quattro migrazioni: esito PASS con ROLLBACK finale. Il controllo ha timeout di 12 secondi e usa un'identità permanente esistente soltanto per soddisfare i vincoli; non modifica Auth, profili o progetti e non chiama il provider email. Questo collaudo SQL è distinto dal collaudo HTTP con token reali.

## Funzioni e impostazioni

Le funzioni sono state distribuite dal grafo di import di questi entrypoint:

- `supabase/functions/counts-api/index.ts`
- `supabase/functions/counts-admin/index.ts`
- `supabase/functions/submit-counts/index.ts`

Il bundle include gli helper `_shared/counts-*`, `quote-request.js`, `lot-lookup.js`, `production-lots-2026.js` e i moduli `conteggi/model.js`, `conteggi/submission.js` richiesti. La parità dei bundle con il sorgente è verificata da 48 controlli offline e 16 test. Ogni richiesta verifica il token con Auth e ricava proprietario/ruolo corrente dal risultato del server; nessun flag del browser concede permessi.

I default coordinati sono sync/Admin/submit abilitati, ambiente LIVE, avviso `counts-v1-2026-10-09`, origine `https://progettaimpianto.vivaiobice.com`. I flag server espliciti `COUNTS_SYNC_ENABLED`, `COUNTS_ADMIN_ENABLED`, `COUNTS_SUBMIT_ENABLED`, `COUNTS_EMAIL_ENABLED` prevalgono sui default. I secret già usati per i preventivi forniscono mittente/provider; non modificarli né inserirli nel frontend. `submit-quote` rimane invariato.

## Collaudo HTTP reale e configurazione finale

Il collaudo reale ha superato 14 controlli con due sessioni Supabase Auth anonime e richieste HTTP effettive degli stessi moduli client/gateway del pacchetto. Copre autenticazione obbligatoria, CORS, avviso ospite corrente, richieste malformate/ambiente errato, salvataggio senza campo, isolamento tra proprietari, diniego Admin, CAS/idempotenza e rilettura con un nuovo gateway. L'invio è volontario: il ritentativo con lo stesso ID non duplica la richiesta, un payload diverso è rifiutato e il riepilogo accettato resta immutabile dopo modifiche successive.

La verifica indipendente del database ha trovato esattamente una richiesta e una consegna `pending`, con `attempts = 0` e tutti i campi provider/tentativo nulli. Per questa prova `submit-counts` aveva l'email temporaneamente disattivata; non è stato chiamato il provider. Sono state rimosse soltanto le fixture Conteggi identificate dalla prova, con zero righe residue. Le due identità Auth anonime restano visitatori ordinari senza privilegi; nessun amministratore è stato creato.

Il bundle normale di `submit-counts` è stato ripristinato e confrontato esattamente con il sorgente remoto, insieme alle altre due funzioni. Le capacità finali riportano `sync: true`, `submit: true`, `emailReady: true`, `noticeVersion: counts-v1-2026-10-09`, `environment: LIVE`. Questo conferma disponibilità e configurazione del servizio; non certifica una consegna email reale, che non è stata eseguita.

Il probe HTTP usa un adattatore locale in memoria; le richieste server sono reali. Il ramo di salvataggio nel profilo è esercitato con una sessione anonima e una ricevuta reale dell'avviso, non con il JWT di un account registrato. Classificazione dei proprietari registrati, accesso Admin autorizzato e revoca del ruolo sono coperti da SQL, test dei gestori e browser con fixture; non sono dichiarati come collaudo HTTP con JWT registrato/Admin. Le prove browser separate verificano IndexedDB nativo. Ricevuta HTTP e bundle finali sono indicizzati nel manifest del pacchetto.

## Pubblicazione del sito statico

Il codice pubblico 1.3.12 ha già sincronizzazione e invio abilitati: l'installazione server rende disponibili i servizi senza richiedere una nuova pubblicazione per quei due flag. Per pubblicare anche le correzioni Admin della 1.3.13, caricare manualmente l'intero ZIP nella radice del repository esistente, conservando `CNAME` e impostazioni Pages. Questa consegna non pubblica il sito statico; dopo il caricamento verificare **1.3.13 · LIVE** in entrambi gli strumenti.

Non cancellare IndexedDB/localStorage o le code esistenti. Per sospendere il servizio usare i flag server, conservando tutti i dati. Un'eventuale email reale di prova richiede una scelta esplicita concordata; i test locali usano un provider simulato.
