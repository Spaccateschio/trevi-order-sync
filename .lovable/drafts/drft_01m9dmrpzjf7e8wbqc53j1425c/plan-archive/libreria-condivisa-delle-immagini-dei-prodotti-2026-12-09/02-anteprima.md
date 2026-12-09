## Cosa costruisco adesso: anteprima con dati finti

Nessuna tabella, nessun file salvato, nessuna lettura dei dati veri. Stato solo nella pagina; ricaricando torna tutto come prima.

### Pagina della piattaforma: «Libreria immagini» (menu Gestione, solo super amministratore)
- Libreria: griglia di immagini con nome, categoria e parole chiave; ricerca e filtro per categoria; scheda dell'immagine con «quanti prodotti la usano»; modifica di nome, categoria e parole chiave; «Sostituisci immagine» con messaggio che mostra quanti prodotti collegati la vedranno aggiornata.
- Proposte: elenco delle immagini proposte dalle aziende con «Approva», «Rifiuta» (motivo obbligatorio) e avviso «possibile doppione» quando il file è identico a uno già in libreria.
- Importazione da Trevi Fruit: riepilogo finto con quanti file, quanti doppioni e quanto spazio si risparmia; elenco dei gruppi di doppioni; pulsante «Importa» che simula soltanto. Testo chiaro: l'importazione copia, non cancella e non modifica le foto esistenti.

### Pagina di prova lato azienda: `/libreria-immagini-anteprima`
- Tre prodotti finti: uno senza foto, uno con foto propria, uno già collegato alla libreria.
- «Scegli dalla libreria» accanto al prodotto: finestra con ricerca e filtro per categoria; la scelta è sempre dell'utente, nessun suggerimento per nome.
- Il prodotto con foto propria la mantiene: la libreria non la sostituisce finché l'utente non lo decide in modo esplicito.
- «Carica una foto»: l'immagine viene ottimizzata davvero nel browser (formato leggero, quadrata, dimensione fissa) e si vede il peso prima e dopo; poi «Proponi alla libreria» con nome, categoria e parole chiave. Nulla viene inviato.

### Immagini dell'anteprima
- Solo riquadri colorati disegnati dall'app con il nome del prodotto: nessuna fotografia presa da fuori, per rispettare la regola sui diritti.

### Stile
- Come le ultime pagine: spiegazioni chiuse e apribili, menu a due livelli, riquadri con i numeri, animazioni brevi, tutto utilizzabile da cellulare.

### Scelte mie da confermare
- Dimensione unica: 512 × 512 punti, WEBP. Adatta alle card; nella scheda del prodotto apparirà più piccola della foto propria (oggi fino a 1600 punti).
- Categorie iniziali: Frutta, Verdura, Erbe aromatiche, Frutta secca, Altro. Le potrai cambiare dalla pagina.
