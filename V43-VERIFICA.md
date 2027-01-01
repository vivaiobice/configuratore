<!-- release-documentation:historical -->
> **Documento storico:** il testo descrive la propria release/data e gli esiti di allora; non va usato come istruzione operativa o di pubblicazione corrente.
> Per lo stato attuale e i riferimenti validi vedere [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md) e [DOCUMENTAZIONE_RELEASE.md](DOCUMENTAZIONE_RELEASE.md): nel quadro 1.3.13 il backend Counts è già attivo; sospensioni e 404 citati sotto si riferiscono al momento storico descritto.

# V43 — verifica release TEST

Data: 24 settembre 2026. Nessuna modifica all’ambiente LIVE.

## Cosa verificare dopo il caricamento

1. Da un progetto salvato, aprire **Stampa / PDF**, generare di nuovo l’anteprima e confrontare
   la posizione di perimetro e filari con la foto satellitare sia nell’anteprima sia nel PDF
   salvato. I PDF precedenti non vengono aggiornati.
2. Verificare che la foto resti visibile attraverso il campo, che le pagine dell’anteprima
   non si sovrappongano e che il nome proposto dal browser sia
   `Progetto_VO1234567_NomeCognome.pdf` (può variare secondo browser e impostazioni).
3. Cercare con **Carica progetto** il codice di un progetto salvato, anche se creato prima
   dell’emissione di un documento. Provare Guest in sola lettura e proprietario/Admin.
4. Disegnare un campo a S stretto: con equidistanza attiva i filari non devono incrociarsi.
   Controllare visivamente spaziatura, numero di filari e comportamento disattivando l’opzione.
5. Verificare elenco alfabetico di vitigni, cloni e portainnesti; **Altro** deve essere ultimo.
6. Selezionare 40 e 60 cm in **Materiale vegetale** su desktop e mobile; salvare e riaprire
   il campo. Controllare anche intestazione destinatario e temi Chiaro/Scuro/Automatico.

La sovrapposizione cartografica e l’impaginazione PDF devono essere approvate mediante
un confronto visivo nel browser reale: i test automatici non sostituiscono questo controllo.
