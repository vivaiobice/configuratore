<!-- release-documentation:historical -->
> **Documento storico:** il testo descrive la propria release/data e gli esiti di allora; non va usato come istruzione operativa o di pubblicazione corrente.
> Per lo stato attuale e i riferimenti validi vedere [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md) e [DOCUMENTAZIONE_RELEASE.md](DOCUMENTAZIONE_RELEASE.md): nel quadro 1.3.13 il backend Counts è già attivo; sospensioni e 404 citati sotto si riferiscono al momento storico descritto.

# Vivai Obice — versione 1.3.12

Pacchetto completo da caricare nella stessa radice della piattaforma. Conserva Configuratore, Conteggi, Media, PDF e amministrazione.

## Righello temporaneo

L'icona del righello si trova sulla mappa, sotto il tasto 3D, su desktop e mobile; è presente anche nelle mappe di riepilogo e modifica del campo.

1. Premi il righello.
2. Tocca o clicca il punto A e poi il punto B: compaiono il segmento e la distanza in metri (o chilometri per le distanze maggiori).
3. Premi nuovamente la stessa icona: segmento, punti e distanza scompaiono e lo strumento si chiude.

La misura rimane temporanea: non viene salvata nel campo, nel progetto, nei documenti o nel profilo e non cambia filari, superfici, quantità o conteggi. È una distanza sulla mappa in pianta; non attiva il calcolo altimetrico.

Un disegno già iniziato resta intatto durante la misurazione. Trascinamento e gesti di zoom spostano la mappa senza aggiungere punti. Cambiare campo, sezione o avviare un altro comando di modifica chiude il righello.

## Caricamento

Estrarre lo ZIP e caricare tutto il contenuto nella radice del repository, senza aggiungere una cartella contenitore; conservare `CNAME` e le impostazioni Pages. Verificare **1.3.12 · LIVE**. Nessuna nuova migrazione server è necessaria per il righello.

La logica di Adatta al terreno conserva il comportamento e i limiti della 1.3.11. Verifiche in `QA_RELEASE_1.3.12.md` e nel manifest della release.
