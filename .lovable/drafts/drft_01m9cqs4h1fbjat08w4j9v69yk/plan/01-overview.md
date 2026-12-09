# Notifiche ordine: anteprima aggiornata e piano della fase reale

**Anteprima aggiornata** `/impostazioni/notifiche-anteprima`: sei tipi, dati finti. Pulsante pronto e ponte Incassi invariati. Niente parte reale o pubblicazione.

## Verifica scritta: da dove nasce «Consegnato»

Il campo decisivo è **`supplier_delivery_documents.consegna_stato = 'consegnato'`**. **`supplier_delivery_documents.consegna_at`** è l’orario della consegna, non una prova autonoma dell’esito: anche `non_consegnato` può avere un orario. Quindi il solo `consegna_at` valorizzato **non** fa partire «Consegnato».

**Sì, arriva da Incassi per i DDT con ORD:** `saveIncassiDocument` copia `consegna.stato` e `consegna.at` nei due campi sopra. Collegamento tramite venditore, codice cliente e ORD univoco. Verificato nel codice, coerente coi quattro DDT già confermati: nessuna nuova chiamata a Incassi o lettura aziendale.

**«In consegna» è distinto:** nasce quando `supplier_delivery_documents.in_carico_at` passa da NULL a valorizzato, su un DDT con `purchase_order_id` e `link_status = 'collegato'`. Un DDT inserito per la prima volta già in carico equivale alla prima acquisizione del fatto, salvo dati storici da escludere al momento dell’attivazione.

## Sei tipi e default

| Avviso | Destinatari iniziali | Evento |
|---|---|---|
| Inserito | Amministratori, operatori | Primo arrivo dell’ordine inviato; esclusi telefonici |
| In preparazione | Amministratori, operatori | Primo `take` o `assign` con preparatore; non semplice apertura |
| Preparato | Trasportatori, amministratori | `ready`, DDT collegato che rende Pronto, oppure creazione del telefonico |
| In consegna | Amministratori | Presa in carico registrata da Incassi |
| Consegnato | Amministratori | Esito Incassi `consegnato` |
| Richiesta di modifica | Amministratori | Nuova richiesta; nessuna nota cliente nel messaggio |

Ruoli sommabili, spegnimenti personali, nessun nuovo ruolo. Titolo cliente, testo evento+numero; mai importi/nota. Autore escluso se identificabile: limite Incassi sotto.

## Come evitare i doppioni di «Preparato»

Tutte le sorgenti usano **lo stesso evento logico `(azienda venditrice, order_id, ordine_preparato)`**, con vincolo UNIQUE e inserimento `ON CONFLICT DO NOTHING`: `ready`→DDT, DDT→`ready`, ritrasmissioni e chiamate simultanee non creano un secondo evento. La chiave non usa il DDT né la sorgente.

Il telefonico genera sempre «Preparato» alla propria creazione. Ha un nuovo `order_id`, quindi non è escluso se il DDT era già in carico o un altro ordine aveva già notificato. Il successivo collegamento del DDT al telefonico usa la stessa chiave e non raddoppia «Preparato». Il vincolo attuale di un ordine telefonico per DDT resta invariato.
