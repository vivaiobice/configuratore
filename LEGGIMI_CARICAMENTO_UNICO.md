<!-- release-documentation:current -->
# Caricamento completo 1.3.18

1. Conservare il pacchetto precedente e i dati locali del browser.
2. Estrarre lo ZIP e caricare tutto il contenuto nella radice del repository esistente: index.html, src/, conteggi/, admin/, assets/ e CNAME allo stesso livello, senza cartella contenitore.
3. Conservare CNAME e impostazioni Pages. Non servono node_modules o SQL.
4. Verificare 1.3.18 · LIVE. Riaprire Conteggi online per aggiornare la cache senza cancellare i dati locali.
5. Sul desktop verificare che la barra sia distanziata da sinistra, il riepilogo rimanga fermo anche con la barra in scorrimento e che le sei voci Affina aprano una sola finestra al posto della barra.
6. Aprire Curvatura, avvicinare il puntatore a sinistra, spostarsi nel menu e poi sulla mappa: il popup deve ricomparire. Su touch o da tastiera usare la linguetta. Chiudendo il popup torna la barra.
7. Aggiungere più punti e chiudere con ×: riaprendo Curvatura, i punti devono essere mantenuti e il pulsante deve leggere Modifica sulla mappa. Controllare Altezza uniforme dei cinque pulsanti e descrizione su una sola riga desktop.
8. Provare visualizzazione satellitare/stradale, opacity Catasto, ricerca, campo, Undo/Redo nella barra sulla mappa, 3D, righello, visibilità, rotazione e zoom. Controllare il fondo della mappa senza sovrapposizioni.
9. Controllare a diverse larghezze e altezze, in tema scuro e su tablet/telefono. Sul telefono si mantiene la disposizione mobile a finestre inferiori.

[Note](README_RELEASE_1.3.18.md) · [QA](QA_RELEASE_1.3.18.md).

<details>
<summary>Documentazione precedente, fino alla 1.3.17</summary>

<!-- release-documentation:historical -->
# Caricamento completo 1.3.17

1. Conservare il pacchetto precedente e i dati locali del browser.
2. Estrarre lo ZIP e caricare tutto il contenuto nella radice del repository esistente: index.html, src/, conteggi/, admin/, assets/ e CNAME allo stesso livello, senza cartella contenitore.
3. Conservare CNAME e impostazioni Pages. Non servono node_modules o SQL.
4. Verificare 1.3.17 · LIVE. Riaprire Conteggi online per aggiornare la cache senza cancellare i dati locali.
5. Provare le sei voci Affina: Orientamento/Porzioni, Curvatura, Materiale vegetale, Catasto, Suolo, Informazioni. Ogni selezione evidenzia la voce e apre una sola finestra; × chiude. Su mobile il pannello si apre in basso.
6. Verificare capezzagna e distanza pali in Sesto d'impianto, più Gestione aree escluse accanto a Escludi zona e Passaggio 1,50 m sulla mappa.
7. Aprire Suolo su un campo: Tessitura parte subito, cambiare tema avvia l'analisi. Fonte e avvertenza rimangono nel fondo del pannello. Campi fuori copertura o servizio indisponibile devono mostrare un messaggio, senza inventare valori.
8. Provare Annulla/Ripristina in alto: parametri, curve, tagli, creazione/rimozione e modifiche tra campi del medesimo progetto. La cronologia conserva 50 passaggi nella sessione. Nei testi resta l'annullamento nativo.
9. Verificare che 3D, righello e occhio non coprano la barra; controllare icone cestino/penna e ⓘ nella cella libera del riepilogo. La riga divisoria è rimossa.

[Note](README_RELEASE_1.3.17.md) · [QA](QA_RELEASE_1.3.17.md).

<details>
<summary>Documentazione precedente, fino alla 1.3.16</summary>

<!-- release-documentation:historical -->
# Caricamento completo 1.3.16

1. Conservare il pacchetto precedente e i dati locali del browser.
2. Estrarre lo ZIP e caricare tutto nella radice del repository esistente, senza cartella contenitore: index.html, src/, conteggi/, admin/, assets/ e CNAME allo stesso livello.
3. Conservare CNAME e impostazioni Pages. Non servono node_modules o nuove operazioni SQL.
4. Verificare 1.3.16 · LIVE. Chiudere e riaprire online Conteggi per aggiornare la cache senza cancellare i dati del sito.
5. Provare la registrazione: il ritorno al configuratore deve avvenire con il profilo caricato; un errore deve restare leggibile.
6. Nel campo con taglio e due curvature diverse: disattivare il taglio con l'occhio, riattivarlo, verificare curve e conteggi. Provare Annulla/Ripristina nella scheda Aree escluse e Cmd/Ctrl+Z fuori dai campi di testo.
7. Controllare su desktop e telefono: fondo laterale trasparente, Informazioni uniforme, fonte nel pulsante ⓘ, Media nel riepilogo Campi e cestino separato da Modifica.

[Note](README_RELEASE_1.3.16.md) · [Verifiche e limiti](QA_RELEASE_1.3.16.md).

<details>
<summary>Documentazione precedente, fino alla 1.3.15</summary>

<!-- release-documentation:historical -->
# Caricamento completo 1.3.15

1. Conservare il pacchetto precedente e i dati locali del browser.
2. Estrarre lo ZIP e caricare tutto il contenuto nella radice del repository esistente, senza cartella contenitore: index.html, src/, conteggi/, admin/, assets/ e CNAME allo stesso livello.
3. Conservare CNAME e impostazioni Pages. Non servono node_modules o nuove operazioni SQL.
4. Dopo la pubblicazione verificare 1.3.15 · LIVE. Chiudere e riaprire online Conteggi per aggiornare la cache senza cancellare i dati del sito.
5. Nel campo provare una sola porzione, una divisione in due e il ritorno a una: titolo e selettore devono aggiornarsi. Verificare + Punto e i piccoli selettori Manuale/Adatta, anche con tema scuro.

Questa consegna non pubblica il sito. [Note](README_RELEASE_1.3.15.md) · [Verifiche e limiti](QA_RELEASE_1.3.15.md).

<details>
<summary>Documentazione precedente, fino alla 1.3.14</summary>

<!-- release-documentation:historical -->
# Caricare la piattaforma completa 1.3.14

Archivio completo della revisione 1.3.14. Verifiche concluse e limiti residui sono descritti nella [QA](QA_RELEASE_1.3.14.md). Il caricamento rimane manuale.

Il backend Conteggi è già installato e non va attivato di nuovo. Questo caricamento aggiorna il frontend; non richiede nuove operazioni sul server.

1. Conservare il pacchetto precedente e gli archivi personali del browser.
2. Estrarre lo ZIP completo e caricare **tutto il contenuto nella radice** del repository esistente, senza cartella contenitore. `index.html`, `CNAME`, `src/`, `conteggi/`, `admin/` e `assets/` rimangono allo stesso livello.
3. Conservare dominio, ramo e impostazioni Pages. I file `node_modules` non sono necessari sull’hosting.
4. Dopo la pubblicazione controllare **1.3.14 · LIVE** nel Configuratore e in Conteggi. Questo lavoro non attesta la versione già online.
5. Chiudere le vecchie schede Conteggi e riaprire online prima della prova offline. **Non cancellare IndexedDB, localStorage o i dati del sito.**

Non rieseguire le migrazioni Conteggi o Media e non eliminare tabelle per reinstallarle. Sincronizzazione e invio volontario restano separati.

Per la prova terreno, usare prima una copia del progetto. Controllare anteprima, salvataggio, riapertura e annullamento. Sul Chardonnay 775P il collaudo con il modello ufficiale resta aperto: consultare i limiti nella [QA](QA_RELEASE_1.3.14.md). Un calcolo non verificabile deve conservare il disegno precedente.

Riferimenti: [stato](STATO_PIATTAFORMA.md), [note 1.3.14](README_RELEASE_1.3.14.md), [pubblicazione](PUBBLICAZIONE.md), [indice](DOCUMENTAZIONE_RELEASE.md).

<details>
<summary>Stato e istruzioni della 1.3.13, conservati come evidenza storica</summary>

# Caricare la piattaforma completa 1.3.13

**Il backend Conteggi è già installato e attivo. Non occorre attivarlo di nuovo.** Il caricamento di questo ZIP aggiorna il frontend e pubblica anche le correzioni Admin della 1.3.13.

1. Conservare una copia del pacchetto attualmente pubblicato e gli archivi personali del browser.
2. Estrarre lo ZIP completo. Caricare **tutto il contenuto nella radice** del repository esistente, senza una cartella contenitore: `index.html`, `CNAME`, `src/`, `conteggi/`, `admin/`, `assets/` devono restare allo stesso livello.
3. Conservare `CNAME`, ramo e impostazioni GitHub Pages già utilizzati. I file `node_modules` non sono inclusi né necessari sull'hosting.
4. Dopo la pubblicazione verificare **1.3.13 · LIVE** nel Configuratore e in Conteggi. Il repository controllato il 5 novembre risultava ancora alla 1.3.12.
5. Chiudere le vecchie schede Conteggi e riaprire online per aggiornare il Service Worker; poi provare l'apertura offline. **Non cancellare IndexedDB/localStorage o i dati del sito.**

Le quattro migrazioni Conteggi sono già registrate: non rieseguirle e non eliminare tabelle per reinstallarle. Anche il backend Media era già attivo. Nessuna operazione sul server è richiesta per questa revisione della documentazione.

Per la prova funzionale: concludere una lettura, verificarne la sincronizzazione nel profilo e aprire Conteggi utenti con un amministratore autorizzato. La trasmissione commerciale rimane una scelta distinta dal salvataggio.

Riferimenti correnti: [stato della piattaforma](STATO_PIATTAFORMA.md), [note 1.3.13](README_RELEASE_1.3.13.md), [verifiche e limiti](QA_RELEASE_1.3.13.md), [indice delle release](DOCUMENTAZIONE_RELEASE.md).

</details>

## Archivio delle note precedenti

<!-- release-documentation:history-start -->
<details>
<summary>Note storiche: non descrivono lo stato attuale né la procedura da eseguire oggi</summary>

## Documentazione precedente (storica)

# Caricamento completo 1.3.12

Estrarre lo ZIP e caricare **tutto il contenuto** nella radice del repository, senza una cartella contenitore. Conservare CNAME e impostazioni Pages. Controllare **1.3.12 · LIVE** nel Configuratore e in Conteggi. Per il righello non occorrono interventi server. Non cancellare i dati locali. Dettagli in README_RELEASE_1.3.12.md e QA_RELEASE_1.3.12.md.

## Istruzioni precedenti

# Configuratore + Conteggi — caricamento unico 1.3.11

Consultare [README_RELEASE_1.3.11.md](README_RELEASE_1.3.11.md) e [QA_RELEASE_1.3.11.md](QA_RELEASE_1.3.11.md).

1. Conservare lo ZIP e il sito precedenti. Estrarre il nuovo archivio in una cartella separata.
2. Caricare **tutto il contenuto estratto** nella radice del repository `vivaiobice/configuratore`, senza una cartella contenitore. `index.html` e `conteggi/` devono restare allo stesso livello. Conservare `CNAME` e le impostazioni Pages.
3. Dopo la pubblicazione controllare **1.3.11 · LIVE**. Su mobile la versione è sotto la navigazione. Provare il ritorno dal contatore, il profilo, i pannelli Affina progetto e Media in un campo, anche da desktop.
4. Chiudere le vecchie schede Conteggi e riaprire online prima della prova offline. Non cancellare i dati del sito: gli appunti ospite e i Media ospite sono conservati sul dispositivo.

Il backend Media è già attivato. Non occorre eseguire di nuovo la migrazione inclusa. Lo ZIP aggiorna il sito statico; questa consegna non pubblica il sito. Il solver Adatta al terreno conserva i limiti precedenti.

<details>
<summary>Istruzioni storiche conservate della consegna 1.2.5</summary>

# Configuratore + Conteggi: caricamento unico

Questo archivio contiene il sito completo, con `index.html` e la cartella `conteggi/` allo stesso livello. Sostituisce i due ZIP separati consegnati in precedenza.

1. Estrarre lo ZIP sul computer. Caricare **il contenuto estratto** nella radice del repository GitHub `vivaiobice/configuratore`, sul branch da cui parte il sito pubblicato. Non caricare il file ZIP come file del repository e non inserire una cartella contenitore aggiuntiva.
2. Assicurarsi che nel repository siano presenti sia `index.html` sia `conteggi/index.html`, oltre a `src/counts-client.js`, `src/counts-desktop-gateway.js`, `src/config.js` e i restanti file dell'archivio. Quando GitHub propone il commit, includere tutti i file nuovi e aggiornati.
3. Dopo la pubblicazione, aprire `https://progettaimpianto.vivaiobice.com/conteggi/` direttamente, quindi aggiornare il Configuratore. Il menu del logo, gli accessi dal Profilo e dai Campi devono mostrare Conteggi; verificare un'andata e ritorno dall'editor con una bozza non confermata.

Se `/conteggi/` mostra 404, la cartella non si trova nella radice del branch pubblicato o la pubblicazione non è ancora conclusa. Se la pagina esiste ma i tasti non compaiono, controllare che `src/config.js` contenga `countsEnabled: true` e ricaricare la pagina; gli HTML di questo pacchetto usano un URL nuovo per gli script.

Conteggi salva in locale sul dispositivo. Sincronizzazione cloud, invio a Vivai Obice e consultazione amministrativa richiedono una distinta attivazione del backend e restano disattivati.

Release 1.2.5: dopo il caricamento chiudere le vecchie schede Conteggi e riaprire online prima della prova offline. Non cancellare i dati locali del sito. La versione visibile attesa è `1.2.5 · LIVE`.

</details>

</details>
<!-- release-documentation:history-end -->

</details>

</details>

</details>

</details>
