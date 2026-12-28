## BLOCCO 1 — Regole per unità, peso mancante, tasto X

**Sigle.** Solo per confrontare, mai per riscrivere: cassa = cs; pz = pezzo = nr = n; mazzo = mz; confezione = conf; kg e g sono peso. Se l'unità di vendita è vuota vale quella ordinata.

**Campi del popup**

| Ordinato → venduto | Campi | Card verde quando |
|---|---|---|
| stessa unità non a peso (cs/cs, mz/mz, pz/pz) | «Quanti dati» | dati ≥ ordinato |
| peso/peso (kg/kg) | un solo campo peso | peso ≥ ordinato |
| numero → peso (3 mele, n/kg) | pezzi (obiettivo 3) + peso totale | pezzi ≥ ordinato e peso scritto; senza peso resta «Parziale» |
| unità diverse non a peso (pz→mz, kg→cs) | un campo nell'unità di vendita | alla conferma (vedi decisione 1) |

**Conferma.** Uguale o superiore: la card si chiude verde, «+X» solo informativo. Inferiore: la card non si chiude e compare «Mancano X» con quattro tasti:
1. **Aggiungo altro** — torna al campo e somma la nuova pesata (resta «Prima: … → …»).
2. **È finito** — salva quanto pesato e chiude la riga come «Non ne ho altro»; non entra tra i mancanti di «Ordine pronto». Poi «Dico al cliente che oggi non è disponibile?» con «Sì, avvisa» già scelto e «No».
3. **Riprendo tra poco** — salva il parziale; card gialla con etichetta «Da riprendere»; «Ordine pronto» la elenca tra i mancanti.
4. **Lo cambio con un altro prodotto** — etichetta «Da sostituire» sulla card e tra i mancanti. L'articolo sostitutivo non si aggiunge in questo blocco.

Nessuna tolleranza. Nessuna scelta blocca: si può sempre chiudere il popup e l'ordine.

**Tasto X sulla card.** Non segna più subito «Non disponibile»: apre «È finito?», «Riprendo tra poco», «Lo cambio con un altro prodotto». Dopo «È finito» chiede se avvisare il cliente. Se c'è già una quantità, resta salvata. Ritoccando la X su una riga già chiusa si annulla, come oggi.

**Nel popup anche:** «Non disponibile», «Non ne ho altro» e una nota del preparatore per riga, interna (non la vede il cliente, compare nella stampa interna).

**Avviso al cliente.** Un avviso nella campanella dell'azienda cliente: «Ordine N: Pomodori oggi non disponibili» oppure «…: preparati 3 kg su 5». Un solo avviso per riga, anche se si ripete il gesto. Nessun push, nessuna email. Solo per «È finito»: «Da riprendere», «Da sostituire» e la nota restano interni.

**Dati d'esempio (inventati):** un ordine con mele n/kg, pomodori kg/kg, zucchine cs/cs, basilico pz/mz.

**Prove:** controlli automatici sulle regole per unità e sui quattro esiti; nel browser a 375 e 1280 px con l'account di esempio; avviso letto dalla campanella del cliente di esempio.

### Decisioni che prendo se non mi dici altro
1. **Unità diverse non a peso (pz→mz):** senza una conversione non posso sapere se 2 mazzi bastano per 3 pezzi. Alla conferma la card diventa verde e mostra «Ordinato 3 pz · Dati 2 mz»; decide chi prepara.
2. **Card «Non ne ho altro»:** grigia piena (non tratteggiata, nome non barrato) con «Non ne ho altro · dati 3 kg», distinta da «Non disponibile».
