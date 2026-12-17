## Modello

```text
Email del proprietario ── vede ──> Azienda (P.IVA) ──> Locale
                                   ALDER SRL            Via delle Muratte 11
                                   RIPOSATI SAS         Via delle Muratte 8
                                   RIPOSATI SRL         Via delle Muratte 11
Locale = nome del cliente  +  soprannome del fornitore (solo fornitore)
         + inventario, giacenza, lista e ordini propri
```

- **Locale**: il cliente gli dà il suo nome; il fornitore ha il proprio soprannome e i dati Danea, che il cliente non vede mai. Un'azienda con un solo locale non vede schede: resta com'è oggi.
- **Nascita dei locali**: proposti al cliente da nome + indirizzo già noti al fornitore; il cliente conferma e rinomina. Creazione a mano per chi non è cliente di Trevi.
- **Si lavora su uno per volta**: Lista, Inventario, Clienti e Fornitori sempre dentro una sola azienda e un solo locale. Ordini mai uniti: un ordine = un locale = un documento Danea.
- **«Collega azienda»** in Clienti: selezionatore + pulsante che associa più partite IVA alla stessa email.
- **Collaboratori**: propria email; l'amministratore assegna una o più aziende/locali; vedono solo quelli. Prezzi nascosti di default, attivabili per singolo collaboratore.

### Danea: nome e indirizzo identici all'anagrafica
1. Il fornitore carica nell'Hub un export Danea dei documenti (lo stesso che hai usato per il 1372). L'Hub legge per ogni codice cliente le coppie distinte `DeliveryName` / `DeliveryAddress` / `DeliveryPostcode` / `DeliveryCity` / `DeliveryProvince` e le salva **così come sono scritte**, carattere per carattere. Nessuno le ridigita.
2. Il fornitore abbina ogni locale del cliente a una di queste destinazioni; una è marcata «Sede operativa».
3. Allo scarico l'ordine scrive i campi `Delivery…` copiati dalla destinazione abbinata; per la sede operativa non scrive nessun campo `Delivery`, come fa Danea.
4. Quello che è stato scritto resta fotografato sull'ordine: i riscarichi ripetono lo stesso testo.
5. **Locale non abbinato**: in Ordini clienti il fornitore vede «Locale da abbinare» con abbinamento in un tocco; quell'ordine resta fuori dallo scarico e compare nell'elenco degli esclusi con il motivo, finché non è abbinato. Meglio un ordine fermo che una fattura alla destinazione sbagliata.
6. Destinazione cambiata in Danea: si ricarica l'export; le destinazioni non più presenti vengono segnalate, mai cancellate.

### Scelte che ho preso io
1. Parto con **uno alla volta** (azienda → locale); la vista «tutte insieme» in sola lettura arriva dopo come Riepilogo.
2. Le destinazioni Danea si leggono da un file caricato, non dai dati di Incassi: lì l'indirizzo è su una riga sola e manca «Sala nuova».
3. «Collega azienda» fatto dal fornitore **non dà accesso da solo**: l'email vede un'azienda solo se ne è già amministratore o se l'amministratore di quell'azienda accetta. Altrimenti un fornitore potrebbe aprire i dati di un cliente a chiunque.
4. Il locale è una cosa nuova, distinta dalle zone di magazzino; la giacenza per locale si ricava dalla zona, senza toccare lo storico.
5. Amministratore e titolare vedono sempre tutti i locali e i prezzi.
6. Ordini già inviati o scaricati restano senza locale, intoccabili. Niente trasferimenti tra locali per ora.

## Fasi
1. **Anteprima, dati finti** (dopo il tuo sì): estendo `/acquisti/locali-anteprima` con le tre aziende d'esempio, scelta azienda → locale, nome cliente e soprannome fornitore, «Collega azienda» in Clienti, collaboratori con aziende/locali e interruttore prezzi, abbinamento a Danea con «Locale da abbinare», esempio del documento con i campi `Delivery`.
2. **Dopo «collega»**, una parte alla volta: locali e abbinamento Danea → lista e ordini per locale → export → inventario e giacenza → collaboratori e prezzi → più aziende per email.
3. **Test reali**, in tre passi:
   - prima nei dati separati di questa bozza: nulla arriva all'app vera;
   - poi su 3 EMME con un cliente di prova in Danea;
   - solo alla fine, e solo con tua conferma esplicita, ALDER e i due Riposati con trevisrl2012@gmail.com.

### Come non sporcare la contabilità
- In Danea: cliente di prova con 2–3 destinazioni, scarico prima su una copia dell'archivio, documenti di prova eliminati subito dopo.
- Nell'Hub: ordini di prova con nota «PROVA», solo verso trevi srl; nessun invio a fornitori esterni, nessuna email.
- Dati reali toccati con ALDER/Riposati: nuovi accessi per quell'email, locali delle tre aziende, ordini di prova visibili in Ordini clienti, Preparazione e tramogge di trevi, numeri progressivi Danea consumati (restano buchi), ordini visibili ai 3 utenti veri. I 51 ordini esistenti non vengono toccati.
- Attenzione: la regola salvata dice «collaudi solo su 3 EMME, mai aziende reali». Il test su ALDER/Riposati la supera: serve il tuo sì esplicito.

## Modifiche previste (solo dopo «collega», tutte additive)
- Nuove tabelle: locali dell'azienda, locali/aziende assegnati al collaboratore (con interruttore prezzi), collegamento email–aziende.
- `customer_destinations`: campi Danea esatti, locale del cliente abbinato, segno «Sede operativa».
- Locale facoltativo su zone, inventari, liste, ordini, acquisti diretti; testo `Delivery` fotografato sull'ordine.
- File: `danea-orders-xml.ts` e funzioni di scarico (legacy invariato), `destination-manager.tsx`, `customer-records-panel.tsx`, `received-orders-panel.tsx`, Lista (`src/components/shopping/*`), Inventario (`src/components/inventory/*`), carico merce, `use-identity.ts`, `app-shell.tsx`, Collaboratori, `role-access-freeze.test.ts`.

## Rischi
- Nome o indirizzo diverso di un solo carattere: Danea crea una destinazione nuova. Coperto dalla copia letterale, da provare.
- Prezzi nascosti: vanno bloccati anche nei dati, non solo a schermo; tocca molte letture.
- Più aziende per utente: mai usato finora con dati veri.
- Storico e giacenza senza locale: serve un conteggio iniziale per locale.
- Più documenti Danea per cliente nello stesso giorno.
- Regole sui giorni di consegna già decise ma non rispettate dal codice (giorno mensile esclusivo, blocco date non servite): dimmi se sistemarle insieme.

## Cosa serve da te
1. Chi approva «Collega azienda»: l'amministratore di ogni azienda, oppure tu come responsabile dell'app.
2. Conferma che ALDER e i due Riposati sono dello stesso proprietario, e il sì esplicito al test su aziende reali.
3. L'export Danea del 1372 (e uno con «Sala nuova») da usare come prova.
4. Nome del cliente di prova in Danea e se puoi usare una copia dell'archivio.
5. Fatture separate per locale o solo DDT separati.
