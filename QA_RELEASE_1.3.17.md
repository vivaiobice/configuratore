<!-- release-documentation:historical -->
# Verifica 1.3.17

292 test mirati superati, zero falliti e zero saltati. Ulteriore controllo finale dei nuovi flussi: 14/14 superati. Verifica sintattica di 240 file JavaScript/MJS senza errori.

Le prove coprono finestre singole con conservazione dei controlli reali, selezione evidenziata e chiusura; menu e pannelli mobile; Suolo automatico con selezioni successive, cache, nessun valore inventato e rifiuto di risposte relative ad altri proprietari/campi/perimetri; conservazione dei temi già letti e dei dati di laboratorio; attribuzione nella cella del riepilogo; cronologia a 50 passaggi, raggruppamento della digitazione, recupero di creazione/rimozione e cambio dei campi nello stesso progetto; replay delle righe terreno certificate dopo ripristino compatto. Restano verdi le verifiche di porzioni, curvature indipendenti, esclusioni disattivabili, Media, Conteggi, autenticazione, cache offline, versione, gesti, righello e visibilità.

Sono stati avviati i moduli reali dell'applicazione in un emulatore DOM, sia desktop sia mobile, esercitando i pulsanti effettivi di Annulla/Ripristina, creazione campo e apertura di Curvatura/Suolo. Il renderer MapLibre e il servizio cloud sono esclusi da queste prove; non sono dichiarate prove di rendering satellitare né registrazioni reali.

Il controllo visivo in un browser reale non è stato eseguito: il binario browser non è disponibile nell'ambiente. Dopo il caricamento vanno provati posizione di finestre e comandi, tastiera mobile, leggibilità del riepilogo e footer Suolo. Le risposte del servizio Piemonte sono simulate nei test; un servizio indisponibile o un campo fuori copertura deve dare un messaggio, non valori sostitutivi.

I file del solver/geometria elencati nella ricevuta sono confrontati con la 1.3.16 e differiscono soltanto nelle stringhe coordinate della release. La suite geometrica completa non è stata rieseguita: la verifica residua e il collaudo reale Chardonnay aperti nella [QA 1.3.14](QA_RELEASE_1.3.14.md) restano aperti. Il problema della registrazione della 1.3.16 non è stato riprovato con un account reale e il relativo flusso non è modificato da questa revisione.

La cronologia conserva 50 passaggi nella sessione e si azzera al caricamento di un progetto, alla ricarica, al cambio di proprietario o all'annullamento della transazione mobile. Comprende le modifiche locali al progetto, non invii/email o operazioni irreversibili già eseguite su archivi server. Le varianti dei tagli restano invece salvate nel campo.

Release e query delle risorse coordinate alla 1.3.17; Conteggi dispone ancora di 49 risorse offline. Nessuna pubblicazione, migrazione, creazione account, invio o modifica remota. [Ricevuta](docs/ui/Verifica_1.3.17.json). Il manifest contiene dimensioni e SHA-256 di tutti gli altri file dello ZIP.
