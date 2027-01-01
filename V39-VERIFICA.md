<!-- release-documentation:historical -->
> **Documento storico:** il testo descrive la propria release/data e gli esiti di allora; non va usato come istruzione operativa o di pubblicazione corrente.
> Per lo stato attuale e i riferimenti validi vedere [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md) e [DOCUMENTAZIONE_RELEASE.md](DOCUMENTAZIONE_RELEASE.md): nel quadro 1.3.13 il backend Counts è già attivo; sospensioni e 404 citati sotto si riferiscono al momento storico descritto.

# V39 — verifica rifinitura visuale desktop

Data: 23 settembre 2026  
Ambiente: TEST

## Modifiche verificate

- Toolbar laterale a sole icone nello stato compatto.
- Etichetta completa con animazione slide su hover e focus del singolo comando.
- Etichette dinamiche aggiornate senza perdere icona e struttura interna.
- Ricerca località isolata in alto a destra.
- Selettore campo centrale senza titolo aggiuntivo.
- Tre card dedicate sotto Affina il progetto.
- Anno, inquadramento e note riuniti nella card Informazioni.
- Dimensioni uniformi per Vitigno, Clone/selezione e Portainnesto.
- Testo Vendemmia meccanica prevista coerente con la tipografia laterale.

## Vincoli rispettati

- Nessuna modifica a formule, conteggi o geometrie.
- Nessuna modifica a persistenza, schema database o Supabase LIVE.
- Nessuna modifica funzionale alla versione mobile.
- Tipo di mappa, rotazioni, zoom e bussola invariati.

## Gate automatici

- Test specifici V39: **8/8 PASS**.
- Suite completa: **405/405 PASS**.
- `npm run check`: **PASS**.
