<!-- release-documentation:historical -->
> Documento storico della 1.3.13. Versioni, risultati e stato della pubblicazione descrivono quella consegna. Per lo stato corrente usare [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md). L’attivazione Conteggi documentata nella 1.3.13 non deve essere ripetuta.
> Inventario ed esiti originali: [manifest storico 1.3.13](docs/releases/manifest-1.3.13.json).

# Vivai Obice — versione 1.3.13, backend Conteggi installato LIVE

Pacchetto completo basato sulla 1.3.12. Conserva Configuratore, Conteggi locali, Media, PDF, 3D e righello. Nessun progetto o archivio personale viene cancellato.

## Modifiche della release

- Consultazione Admin abilitata nell'interfaccia, con ingresso dal pannello amministrativo esistente e verifica del ruolo sul server.
- Accesso diretto alla pagina Admin negato ai profili non autorizzati; filtri e risultati conservati durante la sincronizzazione in background.
- Migrazione additiva per la classificazione guest/utente del proprietario: il servizio Admin non riceve accesso generale a `auth.users`.
- Verifica SQL transazionale, test d'integrazione e collaudo browser di sincronizzazione senza campo, offline, conflitti, invio volontario e Admin.

La sincronizzazione conserva le letture nel profilo e non trasmette richieste. La trasmissione a Vivai Obice richiede riepilogo e conferma esplicita. Le richieste e i tentativi mantengono identificativi e contenuti per evitare duplicati.

## Stato reale al 5 novembre 2026

Nel progetto esistente `lnclwslcjufwdbmsxljf` sono state applicate in un'unica transazione le quattro migrazioni Conteggi originali, registrate con versione e nome esatti. Le sei tabelle hanno RLS attivo, nessuna lettura concessa ad `anon` e nessuna mutazione diretta concessa ai client. Il verificatore SQL LIVE è passato con ROLLBACK finale, senza modificare Auth o progetti e senza chiamare il provider email.

Le tre funzioni sono ACTIVE e verificano i JWT: `counts-api` versione 2, `counts-admin` versione 2, `submit-counts` versione 3. I sorgenti remoti corrispondono esattamente ai bundle normali verificati; la parità offline è coperta da 48 controlli e 16 test. Il collaudo HTTP reale ha superato 14 controlli con due sessioni Supabase Auth anonime: avviso ospite, richieste malformate/ambiente errato, salvataggio senza campo, isolamento, CAS/idempotenza, rilettura con un nuovo gateway e invio volontario senza duplicati, con riepilogo immutabile dopo una modifica.

La prova di invio ha creato una sola richiesta e una sola consegna `pending`, con zero tentativi e campi provider nulli; nessuna email reale è stata inviata. Le fixture Conteggi sono state rimosse e restano zero righe di prova; le due identità Auth anonime rimangono visitatori ordinari senza privilegi. È ripristinato il bundle normale di `submit-counts`. Le capacità finali riportano `sync: true`, `submit: true`, `emailReady: true`, avviso `counts-v1-2026-10-09` e ambiente `LIVE`. `emailReady` conferma la configurazione disponibile, non una consegna email collaudata. I limiti delle prove con JWT anonimi e dei test Admin sono esplicitati nella QA.

**Backend LIVE e pubblicazione statica sono operazioni distinte.** Il codice pubblico 1.3.12 ha già sincronizzazione e invio abilitati e può utilizzare il backend ora installato. Lo ZIP completo 1.3.13 deve essere caricato manualmente per pubblicare anche le correzioni dell'interfaccia Admin. Questa consegna non pubblica il sito statico. Il backend Media già attivo non è modificato.

Stato e procedura in `docs/conteggi/Attivazione_1.3.13.md`; verifiche e limiti in `QA_RELEASE_1.3.13.md`. Adatta al terreno conserva i cinque problemi geometrici già documentati nella 1.3.12.
