<!-- release-documentation:historical -->
> **Documento storico:** il testo descrive la propria release/data e gli esiti di allora; non va usato come istruzione operativa o di pubblicazione corrente.
> Per lo stato attuale e i riferimenti validi vedere [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md) e [DOCUMENTAZIONE_RELEASE.md](DOCUMENTAZIONE_RELEASE.md): nel quadro 1.3.13 il backend Counts è già attivo; sospensioni e 404 citati sotto si riferiscono al momento storico descritto.

# Configuratore Vivai Obice 1.0.3

## Fix

- Rimossa la tendina di scelta progetto da Progetti su desktop e mobile. I comandi Stampa/PDF e Preventivo usano il progetto aperto; le card continuano ad aprire i progetti archiviati.
- Le icone nelle sezioni Progetti e Campi sono allineate a destra, anche su schermi stretti.
- Ridisegnata l'icona Aggiorna per evitare sovrapposizioni.
- Il calcolatore rapido passa dalla superficie alle viti e viceversa. Da un numero intero di viti e dalle due distanze del sesto calcola la superficie netta teorica in m². Il calcolo senza perimetro non include capezzagne, passaggi o aree escluse.

La versione non modifica la logica di sincronizzazione, preventivi e PDF. Dopo la pubblicazione, verificare l'impaginazione e la visualizzazione delle icone su dispositivi reali.
