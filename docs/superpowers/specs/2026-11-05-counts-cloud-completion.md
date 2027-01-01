# Conteggi — completamento dei servizi

Richiesta approvata: chiudere salvataggio delle letture nel profilo anche senza campo, trasmissione volontaria a Vivai Obice e consultazione degli amministratori autorizzati.

La piattaforma 1.3.12 contiene già client, archivio locale e contratti server. La verifica del 5 novembre trova assenti tutte le tabelle e le tre funzioni Conteggi nel progetto LIVE. Si attiva il backend già progettato, con modifiche minime e additive; non si crea un secondo archivio né si modifica la logica del vigneto.

La sincronizzazione conserva gli appunti e non invia richieste. L'invio richiede riepilogo e conferma esplicita, con stesso ID/payload nei retry. Admin legge gli appunti sincronizzati e le richieste come insiemi distinti; il ruolo è verificato sul server con Auth corrente. Archivi locali e code restano separati per account/ambiente. Gli utenti senza campo sono supportati.

Le prove usano dati sintetici, senza email a persone reali. Il collaudo LIVE verifica token reali, isolamento, idempotenza, lettura da una seconda sessione e revoca del ruolo. I dati di prova vengono rimossi. Si consegna un unico ZIP completo 1.3.13; la pubblicazione statica segue il percorso di caricamento già usato dall'utente.
