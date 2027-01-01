<!-- release-documentation:historical -->
> Documento storico della 1.3.13. Versioni, risultati e stato della pubblicazione descrivono quella consegna. Per lo stato corrente usare [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md). L’attivazione Conteggi documentata nella 1.3.13 non deve essere ripetuta.
> Inventario ed esiti originali: [manifest storico 1.3.13](docs/releases/manifest-1.3.13.json).

# Verifica 1.3.13 — Conteggi e Admin

Base: ZIP completo 1.3.12, 797 file, SHA256 `cecd9b830c18fb8723eb0582ec9f46d994df9f78af23a42984a274d5352c6a4f`. Configurazione pubblicata Conteggi e versione centrale confrontate con il repository corrente.

## Difetti riprodotti e corretti

- Pagina Admin raggiunta direttamente da un profilo ordinario: controlli nascosti e azioni negate.
- Sincronizzazione/refresh che cancellava filtri e risultati Admin: conservati per il profilo autorizzato.
- Revoca del ruolo con stesso owner: il runtime aggiorna Auth dopo il callback SDK e dopo eventuali handoff, senza azzerare archivio o lettura aperta. Due regressioni sul runtime Auth del browser, con SDK cloud simulato, verificano il token aggiornato e il cambio owner in corso.
- Permesso mancante del servizio su `auth.users`: riprodotto come service_role, poi risolto con lookup privato limitato guest/user. Il lettore Admin completo resta INVOKER; nessun accesso generale ad Auth concesso.

## Prove locali

**212 verifiche mirate superate**: tutti i test Conteggi, Auth e integrazione Auth/sync. Test scritti e osservati fallire prima dei fix; revisione indipendente finale con 33 verifiche superate. Le tre migrazioni precedenti restano identiche; il nuovo SQL è stato generato con CLI e verificato con PGlite sotto service_role privo di SELECT su Auth.

Il verificatore SQL locale controlla RLS, ACL, salvataggio senza campo, CAS/idempotenza, riepilogo immutabile, lease di consegna e lettore Admin; conclude con ROLLBACK. La stessa verifica è stata poi eseguita anche sul database LIVE, con esito PASS e ROLLBACK finale, come descritto sotto.

Il browser usa boot/moduli e Auth della piattaforma, IndexedDB nativo e interazioni desktop/mobile. SDK cloud ed email sono fixture locali: nessun account reale, scrittura remota o messaggio a terzi. Coperti salvataggio senza campo, seconda sessione, offline, conflitto conservato, risposta persa e ritentativo, conferma volontaria, cambio account e accesso Admin distinto per appunti/richieste. Il report dichiara esplicitamente `liveBackendVerified:false`, `realEmailSent:false`. I risultati conclusivi sono nel manifest.

## Stato LIVE e collaudo con token reali

Il 5 novembre 2026 le quattro migrazioni originali sono state applicate atomicamente nel progetto `lnclwslcjufwdbmsxljf`, mediante l'editor SQL del progetto esistente. Versione e nome delle quattro migrazioni sono registrati nella cronologia. Il controllo reale conferma sei tabelle Conteggi con RLS attivo, nessuna SELECT per `anon` e nessun DML diretto per i client. I precedenti tentativi tramite collegamento, conclusi con conferma scaduta, non rappresentano più lo stato corrente.

`scripts/verify-counts-activation.sql` è passato sul database LIVE con ROLLBACK finale: verifica RLS/ACL, salvataggio senza campo, CAS/idempotenza, riepilogo immutabile, lease di consegna e lettore Admin. Usa un'identità permanente esistente soltanto per i vincoli; non modifica Auth, profili o progetti e non chiama il provider email.

Le funzioni sono ACTIVE: `counts-api` versione 2, `counts-admin` versione 2, `submit-counts` versione 3; tutte hanno verifica JWT attiva. I tre sorgenti remoti corrispondono esattamente ai bundle esbuild normali verificati; 48 controlli di parità offline e 16 test sono passati.

Il collaudo HTTP reale ha superato **14 controlli** con due sessioni Supabase Auth anonime e i moduli client/gateway autentici. Verificati autenticazione obbligatoria, CORS, avviso corrente, richieste malformate/ambiente errato, salvataggio senza campo, isolamento tra proprietari e diniego Admin, CAS/idempotenza, rilettura con un nuovo gateway, invio volontario, deduplicazione e immutabilità del riepilogo accettato dopo una modifica. Il probe usa un adattatore locale in memoria; le richieste al server sono reali. Il ramo di salvataggio nel profilo è esercitato con JWT anonimo e ricevuta reale dell'avviso.

Il controllo indipendente del database ha confermato una sola richiesta e una sola consegna `pending`, `attempts = 0`, campi provider e tentativo tutti nulli. Durante la prova `submit-counts` aveva l'email disattivata; nessuna chiamata al provider né email reale. Le fixture Conteggi sono state rimosse tramite i soli ID della prova: zero righe residue. Le due identità Auth anonime restano visitatori ordinari senza privilegi; nessun amministratore creato.

Ripristinato il bundle normale di `submit-counts`, con corrispondenza esatta al sorgente remoto. Le capacità finali riportano `sync: true`, `submit: true`, `emailReady: true`, avviso `counts-v1-2026-10-09` e ambiente `LIVE`. `emailReady` indica configurazione disponibile, senza certificare una consegna email reale.

Limiti espliciti: nessun JWT di utente registrato o Admin è stato usato nel probe HTTP. Classificazione registrati, autorizzazione Admin e revoca ruolo sono coperte da verifiche SQL, test dei gestori e browser con SDK cloud simulato. Il browser con fixture e IndexedDB nativo descritto sopra resta distinto dalle prove remote. Ricevuta HTTP e bundle finali sono indicizzati nel manifest.

Il backend è installato LIVE; lo ZIP statico 1.3.13 resta da caricare manualmente. Il codice pubblico 1.3.12 ha già sync/invio abilitati; il caricamento 1.3.13 pubblica anche le correzioni dell'interfaccia Admin. Non è stata eseguita alcuna pubblicazione statica remota.

## Conservazione e regressioni

Tutti i 797 file della base sono conservati. I moduli geometrici, altimetrici, mappe, documenti e Media cambiano soltanto negli URL di versione. I cinque problemi geometrici già noti di Adatta al terreno restano aperti e non vengono ignorati. La suite completa e gli eventuali riesami dei test sensibili al carico sono registrati nel manifest; non si dichiara una suite complessivamente verde.

Sintassi, whitespace e build offline verificati; 49 risorse Conteggi. Nessuna prova su iPhone/Safari fisico o email reale è dichiarata.

## Esito conclusivo

- Browser finale: 18 verifiche in due viewport (1365×960 e 390×844), più revoca del ruolo Admin in entrambe; zero errori o risorse mancanti; 35 hash dei moduli verificati. Cloud/provider simulati, IndexedDB e Auth/UI autentici.
- Suite completa congelata: 2063 prove, 2056 superate, 5 fallite, 2 saltate, zero annullate, con TZ=Europe/Rome.
- Fallimenti:
  - native nonsplit replacement keeps original width and restores the complete previous split group
  - actual canonical cut child finite closed physical caps certify A and B on regular plane boundary
  - current V2 replacement preserves owner width and cached foreign result while retiring all old split children coherently
  - scoped cut candidate seam certifies a real complete single level when heterogeneous progressions fail
  - actual native five-metre crease cut certifies the constructive filled families and fixed-reference gain
- Le due prove browser opzionali nella suite Node sono saltate; il collaudo Conteggi sopra è eseguito esplicitamente e non saltato. LIVE: verificatore SQL con ROLLBACK passato, 14 controlli HTTP anonimi passati, dati sintetici Conteggi rimossi, bundle normali ripristinati e capacità finali verificate. Limiti su JWT registrati/Admin, email reale e dispositivi fisici descritti sopra.
