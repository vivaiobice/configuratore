<!-- release-documentation:historical -->
> **Documento storico:** il testo descrive la propria release/data e gli esiti di allora; non va usato come istruzione operativa o di pubblicazione corrente.
> Per lo stato attuale e i riferimenti validi vedere [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md) e [DOCUMENTAZIONE_RELEASE.md](DOCUMENTAZIONE_RELEASE.md): nel quadro 1.3.13 il backend Counts è già attivo; sospensioni e 404 citati sotto si riferiscono al momento storico descritto.

# V40 — verifica correzioni visuali

Data: 23 settembre 2026  
Ambiente: TEST

## Modifiche verificate

- GPS mobile nuovamente centrato nel pulsante circolare, con icona e sigla disposte verticalmente.
- Vai al campo mobile mostrato come comando circolare a sola icona, senza testo spezzato.
- Perimetro del campo desktop chiaro e sottile sopra la mappa satellitare.
- Badge numerici 01 e 02 rimossi dalla barra laterale desktop.
- Quantità commerciale in evidenza nel riepilogo desktop.
- Barbatelle calcolate mostrate come informazione secondaria.
- Identica gerarchia quantità nelle schede riepilogative mobile.

## Vincoli rispettati

- Formula delle barbatelle invariata.
- Arrotondamento commerciale al multiplo di 25 invariato.
- Geometrie, filari, pali e aree escluse invariati.
- Persistenza, sincronizzazione e database invariati.
- Nessun intervento su Supabase LIVE.

## Gate automatici

- Test specifici V40: **6/6 PASS**.
- Suite completa: **411/411 PASS**.
- `npm run check`: **PASS**.

## Collaudo manuale consigliato

1. Su iPhone verificare che GPS e Vai al campo siano entrambi circolari e senza testo troncato.
2. Aprire un campo e controllare che la quantità commerciale sia grande e quella calcolata piccola.
3. Su desktop verificare il perimetro chiaro sopra una zona satellitare sia chiara sia scura.
4. Controllare che i filari restino più evidenti del perimetro.
