<!-- release-documentation:historical -->
> **Documento storico:** il testo descrive la propria release/data e gli esiti di allora; non va usato come istruzione operativa o di pubblicazione corrente.
> Per lo stato attuale e i riferimenti validi vedere [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md) e [DOCUMENTAZIONE_RELEASE.md](DOCUMENTAZIONE_RELEASE.md): nel quadro 1.3.13 il backend Counts è già attivo; sospensioni e 404 citati sotto si riferiscono al momento storico descritto.

# V54 TEST — controlli manuali

1. Apri un campo, inserisci Comune, Foglio e Particella; aggiungi un secondo mappale. Salva, ricarica e verifica che i riferimenti siano rimasti nel campo corretto. Ripeti con due campi dello stesso progetto.
2. Disegna o cancella il perimetro: i riferimenti catastali del campo devono rimanere disponibili.
3. Apri Admin → Campi: la seconda colonna deve mostrare il nome del campo; l'azione di uscita deve chiamarsi «Logout».
4. Sulla mappa Admin verifica etichette, confini gialli, zone escluse rosse e filari bianchi anche nei dettagli del singolo campo. Prova rotazione e bussola.
5. Attiva Catasto in MainMap e in due dettagli campo aperti insieme. A zoom 16 o superiore ferma il puntatore su una particella per tre secondi e verifica Foglio/Particella in basso a sinistra. Controlla che ogni mappa conservi il proprio stato.

Il catasto è una consultazione orientativa tramite la funzione proxy già presente. La visibilità è fissa al 60%; nessuna modifica a schema, permessi o Edge Function è inclusa.
