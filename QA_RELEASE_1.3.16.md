<!-- release-documentation:historical -->
# Verifica 1.3.16

221 test mirati superati, zero falliti e zero saltati; 238 file JavaScript/MJS verificati sintatticamente senza errori.

Le prove coprono registrazione con attesa del profilo, errore mantenuto visibile e rifiuto di una sessione ancora anonima; tagli su un campo a L con quantità/geometria effettive, salvataggio/ricaricamento e ripristino delle curvature indipendenti; gruppi di passaggi atomici; mancato recupero di disegni incompatibili; replay di un terreno certificato dopo riattivazione esatta e serializzazione cloud; cronologia isolata per proprietario/progetto/campo; cestino fuori dal menu Modifica; attribuzione raccolta nel controllo informativo. Passano anche i controlli preesistenti di editor, porzioni, mobile, Media, Suolo, autenticazione Conteggi, offline e versioni.

La registrazione è verificata con sessioni e risposte simulate, senza creare account o inviare e-mail reali. Verifica backend di sola lettura: servizio ACTIVE_HEALTHY; nessuna modifica a utenti, sicurezza, schema o Edge Functions. Il caso reale segnalato non è dichiarato riprodotto su un nuovo account di produzione.

Il browser headless dell'ambiente non è disponibile. Nessun controllo DOM è dichiarato una prova visiva su browser o dispositivo fisico. Dopo il caricamento restano da provare registrazione reale, trasparenza/margini della mappa, proporzioni dei controlli e popup su desktop e telefono.

Il solver terreno non è cambiato: i limiti geometrici e il collaudo reale Chardonnay ancora aperti nella [QA 1.3.14](QA_RELEASE_1.3.14.md) restano tali. La suite geometrica completa non è stata rieseguita. La modifica del perimetro/sesto rende incompatibile il recupero di una variante precedente; il programma non certifica dati obsoleti. La cronologia Annulla/Ripristina conserva 30 modifiche nella sessione e si svuota al cambio di contesto o caricamento progetto. Le varianti dei tagli sono invece persistenti nel campo e rientrano nei normali limiti di salvataggio.

Versione centrale e risorse offline aggiornate alla 1.3.16; 49 risorse Conteggi. Nessuna pubblicazione remota. [Ricevuta](docs/ui/Verifica_1.3.16.json). L'inventario nel manifest contiene dimensioni e SHA-256 di tutti gli altri file dell'archivio.
