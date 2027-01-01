<!-- release-documentation:historical -->
# Vivai Obice — 1.3.16

- Registrazione: la verifica della sessione e il caricamento del profilo precedono il ricaricamento. Gli errori non provocano un ricaricamento silenzioso e la sincronizzazione sospesa viene ripristinata se l'identità resta invariata.
- Barra laterale trasparente sopra la mappa, con inquadratura e strumenti desktop spostati nell'area libera. Rimosso il blocco introduttivo ingombrante.
- Suolo: rimossa dal selettore la voce Carta dei suoli, senza rimuovere l'unità pedologica dai risultati. Fonte e avvertenza in caratteri più piccoli.
- Informazioni: anno e selettori uniformati a 42 px, compresi i controlli adattati su mobile.
- Aree escluse: modifica, attiva/disattiva ed elimina a icona. Un passaggio suddiviso in parti si disattiva interamente. Le aree inattive sono salvate separatamente e non entrano in geometria, quantità, pali o prove terreno.
- Varianti: disattivare un taglio conserva il disegno precedente; riattivarlo recupera le curvature indipendenti e il terreno certificato solo quando gli input geometrici e il sesto coincidono. I dati seguono il campo anche nel salvataggio cloud. Una variazione incompatibile del perimetro/sesto non recupera una prova terreno obsoleta. Il salvataggio viene verificato prima di applicare il cambio.
- Annulla/Ripristina: ultimi 30 cambi della sessione, isolati per proprietario/progetto/campo. Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z e Ctrl+Y; gli input mantengono il proprio annullamento nativo. Durante il disegno, Cmd/Ctrl+Z toglie l'ultimo punto. Le bozze annullate non attraversano il caricamento di un progetto.
- Riepilogo mappa: attribuzione raccolta nel comando ⓘ. Media rimane nel riepilogo Campi. Cestino Campi accessibile direttamente accanto a Modifica; conferma di eliminazione conservata.

La 1.3.16 include l'intera piattaforma 1.3.15. Nessuna pubblicazione o modifica server. I limiti già noti di Adatta al terreno restano aperti. [Verifiche](QA_RELEASE_1.3.16.md).
