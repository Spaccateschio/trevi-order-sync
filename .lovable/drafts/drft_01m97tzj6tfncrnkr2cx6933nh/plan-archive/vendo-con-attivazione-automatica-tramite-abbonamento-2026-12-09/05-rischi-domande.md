## Rischi

- **Nessun filtro umano all'ingresso.** Chiunque con una partita IVA e una carta diventa venditore. Attenuato dalla rete chiusa (non compare a nessuno senza invito) e da Sospendi/Revoca, ma un venditore può invitare clienti subito.
- **Rimborsi ripetuti** e **prove ripetute** con partite IVA o carte diverse: limitati, non eliminabili.
- **Contestazioni della carta** dopo il pagamento: Stripe addebita una penale; serve decidere se l'azienda viene sospesa.
- **Avviso Stripe in ritardo o perso**: Vendo resta spento anche se la carta è stata inserita; serve un comando «ricontrolla» per la piattaforma.
- **Fatture**: con l'attivazione automatica i pagamenti arrivano senza che tu li veda prima; il promemoria «Fatture da emettere» diventa indispensabile.
- **Testi legali**: recesso, rimborso e rinnovo automatico vanno scritti e verificati da commercialista/legale prima dei pagamenti reali.
- **Regole salvate che cambiano**: «Vendo solo con approvazione» e «riattivare Vendo richiede nuova approvazione» valgono solo a interruttore spento.
- **Limiti dello Stripe gestito** non ancora verificati: se non consente prova con carta, rimborso da server o portale cliente, alcuni punti cambiano.

## Domande per te

1. Rimborso: va bene automatico per il primo pagamento e deciso da te dal secondo in poi? Oppure sempre manuale, o sempre automatico?
2. Dopo un rimborso l'accesso a Vendo finisce subito (io farei così) o resta fino a fine periodo?
3. Il rimborso entro 2 giorni vale per ogni pagamento, rinnovi compresi, o solo per il primo?
4. Chi ha già usato la prova con quella partita IVA: può abbonarsi pagando subito (io farei così) o va bloccato?
5. Chi annulla e torna dopo mesi: si riattiva da solo pagando, senza nuova prova?
6. Un'azienda che oggi solo compra e vuole iniziare a vendere segue lo stesso percorso dal proprio profilo?
7. Vuoi il controllo che la partita IVA esista davvero (VIES) o basta il controllo formale?
8. Limite di aperture della pagina di pagamento al giorno per azienda: quale valore iniziale? (segnaposto modificabile)
9. Riepilogo giornaliero: a quale indirizzo e a che ora? Anche nei giorni senza novità?
10. Un nuovo venditore resta nascosto alla ricerca finché non lo rendi visibile tu, come oggi?
11. Contestazione della carta: sospensione automatica dei nuovi ordini o solo avviso a te?
