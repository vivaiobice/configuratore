<!-- release-documentation:historical -->
> **Documento storico:** il testo descrive la propria release/data e gli esiti di allora; non va usato come istruzione operativa o di pubblicazione corrente.
> Per lo stato attuale e i riferimenti validi vedere [STATO_PIATTAFORMA.md](STATO_PIATTAFORMA.md) e [DOCUMENTAZIONE_RELEASE.md](DOCUMENTAZIONE_RELEASE.md): nel quadro 1.3.13 il backend Counts è già attivo; sospensioni e 404 citati sotto si riferiscono al momento storico descritto.

# Verifica 1.3.12 — righello

Base: piattaforma completa 1.3.11, 790 file, SHA256 `9f7b33bc0994b45fa8c2af3629926495cc5dba58da79f6f82d0b31da7a80ea66`. Configurazione, mappa, app, controller mobile e CSS mobile della base sono stati confrontati con i file pubblicati nel repository: identici.

## Prove

- Test prima dell'implementazione per i due punti, pulizia completa dopo zero/uno/due punti, coordinamento della camera, coordinate invalide, ricostruzione dello stile, sorgenti ancora in caricamento e rimozione della mappa.
- Test di isolamento dalla consultazione del suolo: un clic di misura non avvia richieste pedologiche.
- Browser con app autentica, MapLibre 4.7.1 e Draw 1.5.0; mappe e servizi cloud simulati, dati sintetici, mouse e tocchi nativi.
- Verifiche su mappa principale, riepilogo campo, anteprima parametri ed editor mobile. Controllo di metri/chilometri, segmento e lettere A/B, chiusura e navigazione, drag/pinch, cambio base e ricostruzione completa dello stile.
- Confronto di progetto, filari, quantità, disegno manuale, Draw, workspace, localStorage e chiamate di scrittura SDK prima e dopo le misure. L'autosalvataggio iniziale preesistente viene atteso prima del confronto.
- Disegno con tre vertici: doppio clic e Invio durante la misura non chiudono il perimetro; Esc chiude solo il righello. Le azioni esplicite di fine disegno/fine modifica ripristinano pan, zoom e cursore.
- Revisione indipendente del codice. Non sono state modificate la logica del terreno o le strutture dei salvataggi.

La suite completa è confrontata con i cinque fallimenti geometrici già documentati nella 1.3.11. Questi non vengono ignorati né corretti in questa release. I test della fotocamera e dei servizi Media non fanno parte del nuovo righello; il loro codice rimane invariato, salvo le query di versione.

Gli esiti conclusivi, i limiti del collaudo e l'inventario sono registrati nel manifest. Il collaudo con viewport mobile in Chromium non sostituisce una prova su Safari/iPhone fisico.

## Esiti conclusivi

- Browser: **23 gruppi di verifiche superati**, senza errori runtime, a 1440×900, 369×800, 360×640 e 844×390. Controllate anche le mappe di riepilogo, parametri ed editor.
- Righello: **9 test Node superati**, compresa l'attivazione mentre le immagini della mappa sono ancora in caricamento.
- Suite completa: **2.055 prove**, 2.048 superate, 6 fallite, 1 saltata. Cinque fallimenti coincidono con la base 1.3.11:
  - native nonsplit replacement keeps original width and restores the complete previous split group
  - actual canonical cut child finite closed physical caps certify A and B on regular plane boundary
  - current V2 replacement preserves owner width and cached foreign result while retiring all old split children coherently
  - scoped cut candidate seam certifies a real complete single level when heterogeneous progressions fail
  - actual native five-metre crease cut certifies the constructive filled families and fixed-reference gain
- Il sesto controllo, `unapplied report retains approved 1.2.6 metrics and released 1.3.8 HTML`, dipende dal fuso orario della macchina: il riferimento HTML contiene una data formattata. Ripetuto con **TZ=Europe/Rome**, passa mantenendo lo stesso hash atteso e senza cambiare report, modello o test. Non è una regressione del righello.
- Il test browser opzionale del profilo viene saltato dalla suite Node generale; non riguarda il nuovo strumento. Le mappe mobile sono verificate dai 23 gruppi browser indicati sopra.

Per ottenere un report leggero, senza espandere grandi payload degli errori geometrici:

```sh
TZ=Europe/Rome node --test --test-concurrency=1 --test-reporter=./scripts/test-compact-reporter.mjs tests/*.test.mjs
```

La suite complessiva non è dichiarata interamente verde: i cinque problemi geometrici precedenti restano aperti. Il codice geometrico e altimetrico è identico alla base, salvo gli URL di versione degli import.
