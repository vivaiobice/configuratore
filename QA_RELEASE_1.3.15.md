<!-- release-documentation:historical -->
# Verifica 1.3.15

139 test mirati superati, zero falliti e zero saltati: titolo e selettore per zero/una/più porzioni; transizione da selezione neutra a un’unica porzione locale; conservazione della curva e degli avvisi di conflitto; editor e pannelli mobile; comandi Manuale/Adatta/Applica e relativi blocchi; versione; Conteggi offline e manifest risorse.

Tre nuove regressioni funzionali sono state osservate fallire prima della modifica e passare dopo. L’insieme dei test preesistenti ha inoltre rilevato la necessità di conservare gli avvisi di conflitto quando la selezione delle porzioni non è visibile: la correzione conserva tali avvisi.

Il confronto con la base conferma che i file di codice esterni ai tre punti UI modificati differiscono solo nelle stringhe coordinate della versione. La geometria, il solver e le quantità non sono stati modificati; la suite geometrica completa non è stata rieseguita per questa revisione UI. Il test geometrico residuo, il caso di terreno irregolare e il collaudo reale Chardonnay indicati nella [QA 1.3.14](QA_RELEASE_1.3.14.md) restano aperti.

Il browser headless dell’ambiente non è disponibile e il download del binario non è riuscito. I test DOM non sono dichiarati prove visive su browser reale o dispositivi fisici. Le regole sono circoscritte alla scheda Curvatura e includono modalità chiara/scura, hover, focus e pulsanti disabilitati.

Versione centrale e risorse offline aggiornate alla 1.3.15; 49 risorse Conteggi. Nessuna pubblicazione remota, modifica server, scrittura di progetti cloud o invio di messaggi. Ricevuta: [Verifica_1.3.15.json](docs/ui/Verifica_1.3.15.json). Inventario e hash sono nel manifest.
