> Inventario originale: [manifest storico 1.3.14](docs/releases/manifest-1.3.14.json).

> Documento storico della 1.3.14. Per le modifiche UI correnti vedere la [1.3.15](README_RELEASE_1.3.15.md).

<!-- release-documentation:historical -->
# Vivai Obice — revisione terreno 1.3.14

Pacchetto completo basato sulla 1.3.13. La revisione riguarda «Adatta al terreno»; configuratore, disegno manuale, vista 3D, Conteggi, Media, righello e documenti restano compresi nello stesso archivio. Questa consegna non pubblica il sito e non modifica backend o progetti cloud.

## Intervento

- Calcolo della copertura direttamente sul modello altimetrico nativo: misura conservativa della superficie effettivamente servita dai filari, senza dipendere dalla conversione geografica di una fascia grafica.
- Ricostruzione dei dati salvati con verifica di sorgenti, porzioni, confini e riepiloghi; un marcatore o un hash ricalcolato non sostituisce la verifica geometrica.
- Tracciamento dei livelli regolari mediante adiacenza delle facce native, con gli stessi punti, estremi e coordinate del metodo precedente; percorso precedente conservato per livelli critici, curve chiuse e casi storici.
- Riduzione delle allocazioni delle prove riuscite: tutti gli intervalli e i punti critici restano verificati; i testimoni degli errori restano completi. Verifica esatta più compatta sui piani interamente coperti dal modello nativo, senza cambiare i riepiloghi numerici.
- Riuso dell’area fisica già derivata e verificata nella stessa rilettura, con controllo degli identificativi e delle esclusioni. Il contenuto salvato viene comunque ricostruito e autenticato.
- Budget di verifica dell’anteprima distinto dalla ricerca: il worker conserva il limite di 500.000 nodi; il processo principale può usare fino a 200.000 nodi aggiuntivi per verificarne l’esito. Il lavoro complessivo resta al massimo 700.000 nodi; per il passaggio rimangono 60 secondi totali, contando anche il tempo del worker. Applicazione e rilettura indipendente mantengono i normali 500.000 nodi.
- Preselezione limitata di possibili passaggi anche in alcuni casi altimetrici più irregolari. Ogni suggerimento deve superare il verificatore completo prima di poter essere applicato.

La nuova misura nativa affronta i falsi rifiuti applicativi causati dalle vecchie fasce geografiche; non rende corretto il vecchio produttore di quelle fasce. Il disegno salvato deve restare intatto in caso di errore, proposta non verificabile o semplice anteprima. Il conteggio dei pali di testa si riferisce ai frammenti effettivi dei filari.

## Stato del collaudo

Flusso completo verificato: **51 filari, 102 pali di testa, un solo salvataggio e rilettura indipendente coerente**. Prima di «Applica» e dopo un tentativo fallito il disegno salvato rimane intatto. Suite completa: 2116 prove, **2113 superate, 1 fallita, 2 opzionali saltate, 0 annullate**. Il fallimento residuo riguarda il precedente produttore della fascia geografica, non la nuova misura nativa; la suite non è dichiarata interamente verde. Dettagli e limiti in [QA_RELEASE_1.3.14.md](QA_RELEASE_1.3.14.md).

Il collaudo reale sul **Chardonnay 775P di Cascina Elena non è concluso**: la geometria è disponibile, ma le richieste da questo ambiente al servizio ufficiale Piemonte hanno restituito errore 503/timeout e non è stato recuperato un modello altimetrico salvato. Il modello sintetico a maglia di 5 m usato nei test non rappresenta questo campo.

Restano aperti e sono dichiarati nella QA il test del vecchio produttore di fasce geografiche e il caso altimetrico rumoroso che può ancora essere rifiutato per limite algebrico. Un rifiuto conserva il disegno precedente.

Stato operativo: [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md). Verifiche: [QA_RELEASE_1.3.14.md](QA_RELEASE_1.3.14.md). Caricamento: [LEGGIMI_CARICAMENTO_UNICO.md](LEGGIMI_CARICAMENTO_UNICO.md).
