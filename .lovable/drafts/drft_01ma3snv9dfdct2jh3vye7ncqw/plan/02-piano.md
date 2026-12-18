## Piano a passi piccoli

Ogni passo si ferma e aspetta il tuo ok. Prove solo con gli utenti d'esempio della bozza.

| Passo | Cosa ottieni | Migrazione | Nuova regola di accesso |
|---|---|---|---|
| 1 | Nella Lista della Spesa vera, filtro «Destinazione / Luogo» come nell'Inventario | No | No |
| 2 | «Genera ordini» propone un ordine per fornitore e per destinazione | No | No |
| 3 | Luoghi assegnati al collaboratore, in Persone e ruoli (vista filtrata) | Sì | Sì (lettura/scrittura della nuova tabella) |
| 4 | Stesso prodotto con quantità diverse per luogo | Sì | Sì (nuova tabella) |
| 5 | Il limite per luogo diventa una regola del database | Sì | Sì (controlli nei salvataggi) |
| 6 | «Lista del gruppo»: più aziende in una schermata, documenti separati | No | No |

### Passo 1 — Filtro per destinazione e luogo nella Lista
La pagina reale usa il filtro già pronto (`onlyProductIds` + regole di `location-scope.ts`): scegli una destinazione o un luogo e vedi solo i prodotti che stanno lì di solito. Senza scelta resta tutto come oggi. I prodotti senza luogo abituale restano visibili sotto «Senza luogo». Solo vista.

### Passo 2 — Ordini divisi per destinazione
Nella finestra «Genera ordini» le righe di ogni fornitore vengono raggruppate per destinazione del luogo principale del prodotto (`product_habitual_locations.is_primary` → `inventory_locations.destination_address_id`). Ogni gruppo diventa un ordine con il suo indirizzo, usando `generate_supplier_order` così com'è. Tu vedi la proposta e puoi spostare un prodotto prima di generare. Prodotti senza luogo → indirizzo della Lista, come oggi.

Decisione tua: oggi i luoghi abituali sono dichiarati «solo informativi». Con questo passo servono anche a proporre la divisione degli ordini (mai a scriverla da soli).

### Passo 3 — Luoghi del collaboratore
Nuova tabella con le coppie persona↔luogo. Nessuna riga = vede tutti i luoghi dell'azienda. Si imposta in Persone e ruoli, nella stessa finestra in cui si danno i ruoli, solo dal titolare o dall'amministratore. Lista e Inventario si aprono già filtrati sui luoghi assegnati. In questo passo il limite è sullo schermo.

### Passo 4 — Quantità per luogo sullo stesso prodotto
Sotto la riga della Lista, una ripartizione facoltativa: «10 kg sala A, 5 kg bar». Il totale della riga resta la somma. In «Genera ordini» le parti con destinazioni diverse vanno in ordini diversi; dentro la stessa destinazione il luogo è scritto nella riga per il fornitore («Porta in: …»). È il passo più delicato perché tocca la creazione degli ordini: va fatto dopo aver usato i passi 1 e 2.

### Passo 5 — Limite per luogo nel database
I salvataggi di Lista e Inventario rifiutano un luogo non assegnato alla persona. Da fare solo quando il passo 3 è stato provato, perché una regola sbagliata blocca il lavoro.

### Passo 6 — Lista del gruppo
Schermata unica per chi amministra più aziende: una sezione per P.IVA, dentro ognuna le destinazioni. Ogni quantità va nella lista della sua azienda; «Genera ordini» lavora un'azienda alla volta. Prima versione consultabile, poi con inserimento.

## Da decidere prima di partire
- Passo 2: confermi che i luoghi abituali possano proporre la divisione degli ordini?
- Passo 3: il limite vale per l'operatore soltanto, o anche per l'amministratore?
- Danea: oggi il luogo arriva solo nelle note dell'ordine. Scrivere i campi di destinazione di Danea è un lavoro separato, non incluso qui.
