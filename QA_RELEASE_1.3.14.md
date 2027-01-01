> Inventario originale: [manifest storico 1.3.14](docs/releases/manifest-1.3.14.json).

> Documento storico della 1.3.14. Per le modifiche UI correnti vedere la [1.3.15](README_RELEASE_1.3.15.md).

<!-- release-documentation:historical -->
# Verifica 1.3.14 — Adatta al terreno

Base: pacchetto completo 1.3.13. Collaudo del 6 novembre 2026. **La suite non è interamente verde:** resta una verifica del precedente produttore di fasce geografiche.

## Esiti finali

2116 prove: **2113 superate, 1 fallita, 2 opzionali saltate, 0 annullate**. Comando: `TZ=Europe/Rome node --test --test-concurrency=1 tests/*.test.mjs`. Sintassi (`npm run check`), whitespace, versione e build offline verificati. Ricevuta tecnica: [Verifica_1.3.14.json](docs/terreno/Verifica_1.3.14.json); inventario e hash in `manifest-piattaforma.json`.

| Verifica | Esito |
|---|---|
| Worker → anteprima → Applica → salvataggio → riapertura con nuovo budget | Superata: 51 filari, 102 pali di testa, una sola scrittura |
| Copertura, distanza a terra e quota nel modello | Soglia originale di copertura >5.855 m² conservata; entrambe le porzioni complete; interfila 2,8–3,2 m; errore di quota rispetto al modello ≤0,001 m |
| Prima di Applica e dopo l’adattamento iniziale rifiutato | Stato salvato identico; zero scritture |
| Aree native, sorgenti reali, buchi, porzioni, connessione e manomissioni | Superate le verifiche della misura nativa, del replay e delle prove private |
| Tracciamento sorgenti | Nodi, estremi e coordinate byte per byte identici al vecchio produttore; livelli critici/curve chiuse/casi storici mantengono il precedente percorso |
| Passaggi: sostituzione, ripristino, larghezza e porzioni estranee | Le regressioni applicative originarie ora passano |
| Campo piano 100 m | 34 filari e due candidati, 156.500 nodi |
| Modello nativo 65×65 | Trasporto e rilettura con contatore cumulativo originale: 118.488 nodi |
| Verifica residua | `actual canonical cut child finite closed physical caps certify A and B on regular plane boundary`: fallita nel vecchio `traceSurfaceBand()` |

I modelli di prova sono sintetici, compreso quello nativo di 5 m. **Non sono dati del Chardonnay reale** e la coerenza millimetrica sul modello non certifica tale accuratezza del rilievo a terra. Non è una prova browser su dispositivi fisici.

## Implementazione e invarianti


Il tracciamento dei livelli regolari passa direttamente fra facce native adiacenti, evitando il grafo intermedio duplicato. Conserva byte per byte i nodi ordinati, gli estremi finiti e le coordinate geografiche del tracciamento precedente; livelli critici, curve chiuse e percorsi storici mantengono il metodo precedente.

La modalità compatta per le prove riuscite visita gli stessi intervalli aperti e gli stessi punti di separazione, con le stesse soglie esatte. Evita soltanto le coordinate diagnostiche transitorie dei successi; errori e casi inconclusivi conservano i testimoni geometrici completi. Il limite inferiore analitico per il piano si applica soltanto a sorgenti finite autentiche su un piano nativo interamente verificato e conserva i riepiloghi numerici del normale flusso.

La copertura è misurata direttamente come sottoinsieme conservativo sul modello nativo, dopo aver verificato sorgenti, connessione del percorso e domini correnti/originali. La ricostruzione riusa l’area fisica già derivata dagli stessi proprietari privati nel medesimo contesto; unicità degli identificativi, esclusioni e area prima del passaggio restano verificati. Nessuna prova salvata o chiave pubblica sostituisce questi controlli.

Il flusso completo verifica due porzioni con famiglie complete di filari, distanza a terra nel sesto ±0,20 m, quote coerenti, copertura superiore alla soglia originaria del test e due pali di testa per frammento. Prima di «Applica», lo stato salvato è risultato identico; un fallimento non scrive il progetto. La rilettura parte da JSON e da un nuovo budget.


## Politica delle risorse

| Fase | Limite |
|---|---|
| Calcolo/ricerca nel worker | 500.000 nodi; 30 s per adattamento, 60 s per passaggio |
| Verifica indipendente dell’anteprima di un passaggio | Conteggio del worker conservato + massimo 200.000 nodi; soltanto il tempo residuo dei 60 s totali |
| Applica e rilettura indipendente | Normali 500.000 nodi per operazione |

Il precedente tetto cumulativo di 500.000 nodi è stato rivisto esplicitamente per la sola verifica dell’anteprima: massimo complessivo 700.000, senza aumentare la scadenza temporale. Nella prova finale il worker ha usato 355.453 nodi; l’anteprima ha concluso a 530.896 cumulativi, di cui 175.443 per la verifica. Applica e rilettura hanno usato 175.443 nodi ciascuno. Non sono aumentati i limiti del worker, delle altre operazioni o le tolleranze geometriche.

Test mirati: 15 controlli budget e 14 worker/trasporto superati anche in revisione indipendente. L’ottimizzazione elimina allocazioni effettive e non omette le verifiche.

## Riesame dei controlli preesistenti

Il primo controllo completo ha individuato, oltre al fallimento noto, una riserva eccessiva per i campi piani ordinari: corretta mantenendo due candidati. Due aspettative di test sono state aggiornate con verifiche equivalenti o più forti: il modello grande ora conclude realmente la ricerca finita; la fixture positiva dello storico ora usa una proposta certificata con capezzagna di 1 m. Il vecchio oggetto che dichiarava quota 3 su terreno a 1,5 m e facce/intervalli inventati resta come caso negativo. Le verifiche geometriche, le quantità, il trasporto e i confronti completi del ripristino sono conservati. La suite sopra è stata ripetuta sul codice congelato dopo questi interventi.

## Problemi noti e confini del collaudo


- **Chardonnay 775P, Cascina Elena: non verificato con il DEM reale.** Le richieste ai servizi ufficiali Piemonte e al visualizzatore, eseguite da questo ambiente, hanno restituito 503/timeout. Nessun DEM è stato recuperato dai salvataggi del campo, dalle revisioni o dagli altri campi dello stesso progetto. La ricerca è stata di sola lettura.
- **Vecchia fascia geografica:** il test `actual canonical cut child finite closed physical caps certify A and B on regular plane boundary` resta invariato. Il nuovo produttore nativo della copertura non dimostra che il vecchio `traceSurfaceBand()` sia corretto. È riportato sopra come unico test fallito.
- **Modello rumoroso Float32:** la preselezione può offrire candidati non certificati, ma la costruzione del passaggio può ancora fallire per `algebraic-degree-cap`. I tentativi non producono una modifica applicabile e conservano i dati iniziali. Non dichiarare questo caso risolto.
- **Limiti temporali e di lavoro:** applicare la politica distinta descritta sopra. Il worker e le operazioni ordinarie non ricevono 700.000 nodi; la riserva aggiuntiva riguarda soltanto la verifica dell’anteprima, entro il tempo complessivo residuo.

## Backend e pubblicazione

Questo intervento non esegue nuove migrazioni, distribuzioni di funzioni, scritture sui progetti cloud o invii reali. Restano validi come evidenza datata i riscontri dell’attivazione Conteggi 1.3.13: [procedura e stato](docs/conteggi/Attivazione_1.3.13.md), [ricevuta HTTP](docs/conteggi/Verifica_HTTP_1.3.13.json). Non sono una nuova verifica remota del 6 novembre.

Il frontend non è stato pubblicato da questo lavoro e la sua versione online non è stata nuovamente certificata. Backend Media già attivo; nessuna nuova attivazione. Prove con JWT registrato/Admin via HTTP, email reale e Safari/iPhone fisici restano distinte e non dichiarate concluse da questa revisione.

