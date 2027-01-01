<!-- release-documentation:current -->
# Vivai Obice — 1.3.18

Revisione grafica e funzionale di Progetta Impianti, sul pacchetto 1.3.17.

- Margine sinistro e superiore della barra laterale; bande separate per selezione campo, basi cartografiche, ricerca e cronologia.
- Quando si apre una sezione di Affina o Gestione aree escluse, la parte scorrevole della barra si ritrae. La finestra prende il suo posto. Il margine sinistro e la linguetta permettono di richiamare temporaneamente il menu; la linguetta è anche selezionabile con click/touch/tastiera. Il popup non viene distrutto quando si richiama il menu.
- Il riepilogo resta ancorato nella parte inferiore della colonna e non viene ritratto con il menu.
- Affina il progetto è una card unica. I comandi 3D, righello e visibilità sono indipendenti dalla colonna; la rotazione si trova sopra la mappa, distinta dai controlli nativi di navigazione. Stato e azioni del fondo mappa occupano una zona dedicata.
- Undo/Redo con icone originali sono raggruppati sulla barra comandi della mappa.
- Curvatura: descrizione su una riga desktop, + Punto al centro, Manuale/Adatta al terreno affiancati e Modifica sulla mappa/Raddrizza filari espliciti. Tutti cinque hanno altezza 44 px. Su schermi molto stretti la descrizione può andare a capo per mantenere la leggibilità.
- Chiudere la finestra Curvatura equivale a Fine modifica: i punti salvati restano nella geometria e gli indicatori di modifica si disattivano. Passare ad altra sezione termina a sua volta la modifica.
- Rimangono presenti le schermate mobile originali, e tutti i controlli reali vengono spostati senza duplicarli.

Il solver geometrico e le funzioni cloud non sono modificati, a parte i riferimenti di versione per la cache. Nessuna pubblicazione o migrazione. [QA](QA_RELEASE_1.3.18.md).
