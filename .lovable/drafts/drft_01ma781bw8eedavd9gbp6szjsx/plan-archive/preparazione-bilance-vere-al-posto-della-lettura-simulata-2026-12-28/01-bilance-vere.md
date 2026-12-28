# Preparazione: bilance vere al posto della lettura simulata

Stessa bozza, solo aggiunte. Nulla viene pubblicato.

## Cosa esiste già e viene riusato

- Bilance dell'azienda (nome, attiva, ordine, «prova») con il comando dell'amministratore: restano come sono.
- Salvataggio della riga pesata: registra già lordo, tara, netto, la bilancia che ha dato il peso e «poi corretto». Non cambia: lo Storico continua a scrivere «letto da Bilancia 1, poi corretto».
- Popup della riga: pulsante «Bilancia», foglio dal basso, «Già tarata in bilancia», tastierino. Si aggiunge solo la vista del peso in diretta.
- Protezione delle chiavi tramogge (chiave casuale lunga, solo impronta in tabella, blocco dopo 10 chiavi errate in 10 minuti per indirizzo, contatore di richieste): stesso meccanismo, con chiavi e contatori separati.
- Porte delle tramogge: non vengono toccate.

Nota: il file `preparation-simulated-reading.ts` non esiste; la lettura simulata vive dentro `preparation.ts` (`preparationSimulatedReading`, `preparationSimulatedHost`, `preparationWeighButtons`) e la modifico lì.

Oggi nessuna bilancia compare sul sito pubblicato: i pulsanti esistono solo in anteprima e il peso è finto.

## 1. Porta nuova

`POST /api/public/bilance/peso`

- Intestazione `Authorization: Bearer <chiave>`. Una chiave per bilancia; azienda e bilancia si ricavano solo dalla chiave, mai dai dati inviati.
- Corpo: `{ "stato": "ok" | "sottocarico" | "sovraccarico" | "non_collegata", "peso_kg": numero o null, "tipo": "lordo" | "netto", "stabile": true | false }`.
  - Con `stato: "ok"` il peso è obbligatorio, tra 0 e 9999,999 kg. Con gli altri stati il peso viene ignorato.
  - Campi sconosciuti o valori non ammessi: risposta 400, niente salvato.
- Risposte: 200 `{ "ok": true, "ricevuto_alle": "<ora del server>" }`; 400 dati non validi; 401 chiave mancante, errata o revocata (o bilancia disattivata); 429 troppi tentativi errati oppure oltre 180 richieste al minuto per chiave; 500 errore temporaneo.
- L'ora della lettura è sempre quella del server.
- Salva solo l'ultima lettura di ogni bilancia (una riga per bilancia, sovrascritta). Nessuno storico. La porta non scrive su ordini, Preparazione, giacenze o Danea.

Attenzione per il tuo programma: 180 al minuto significa al massimo 3 invii al secondo. Se la bilancia cambia più in fretta, il programma deve raggruppare gli invii (consiglio: non più di 2 al secondo), altrimenti riceve 429.

## 2. Impostazioni › Bilance

Per ogni bilancia vera:

- «Crea chiave» quando non c'è; «Rigenera» e «Revoca» quando c'è. La chiave si vede una sola volta, con «Copia». Rigenerare spegne subito la vecchia.
- Stato «Collegata» / «Non collegata», ultimo peso (con lordo o netto, fermo o in movimento) e ora dell'ultimo segnale. Si aggiorna da solo ogni 5 secondi mentre la pagina è aperta.
- «Collegata» = ultimo segnale da meno di 12 secondi e stato diverso da «non collegata».
- Il testo «Il collegamento reale non esiste ancora» viene sostituito.
- Le bilance «prova» non hanno chiave: mostrano solo «prova · solo in anteprima».

## 3. Popup della riga

- Il pulsante di una bilancia vera compare se è attiva e ha una chiave valida, anche sul sito pubblicato.
- Toccandolo si apre il foglio dal basso con il peso grande in diretta e «Fermo» o «In movimento».
- «Usa peso» è acceso solo se: peso fermo, maggiore di zero, aggiornato da meno di 12 secondi, stato «ok». Altrimenti resta spento con il motivo scritto: «In movimento», «Peso a zero», «Peso non aggiornato», «Sovraccarico», «Sottocarico», «Bilancia non collegata».
- Tipo «lordo»: il peso entra nel campo lordo, la tara scelta si toglie come oggi.
- Tipo «netto»: il peso entra e la tara passa a «Già tarata in bilancia», così non viene tolta due volte. Se avevi scelto una tara, una riga lo dice: «Tara già tolta dalla bilancia».
- Prodotti a unità diversa dal kg: stessa conversione usata oggi dalla lettura simulata.
- Dopo «Usa peso» il foglio si chiude; il numero resta correggibile col tastierino e lo Storico segna «poi corretto».
- Il peso si legge una volta al secondo e solo mentre il foglio della bilancia è aperto. Chiuso il foglio, nessuna lettura.

## 4. Mai bloccare

- Se la lettura non arriva o fallisce: «Bilancia non collegata», foglio chiudibile, tastierino come sempre.
- Il peso non conferma mai la riga: serve sempre «Conferma».

## 5. Lettura simulata

- Resta solo per le bilance «prova» e per le tramogge, e solo in anteprima.
- Una bilancia vera non usa mai il peso finto, nemmeno in anteprima: senza chiave non mostra il pulsante.

## 6. Permessi

- Chiavi (crea, rigenera, revoca, stato della chiave): solo amministratore dell'azienda, controllato nel database.
- Lettura del peso: solo chi può preparare per quell'azienda (stessa regola delle bilance oggi).
- Ogni azienda vede solo le proprie bilance e letture. Nessuno legge l'impronta della chiave dal browser.

## 7. Prove

Con dati d'esempio inventati (una bilancia vera «Bizerba 1» nell'azienda di prova e una in una seconda azienda d'esempio):

- Porta: chiave errata, revocata, rigenerata (la vecchia rifiutata), chiave di un'altra azienda (scrive solo sulla sua bilancia, l'altra azienda non vede nulla), dati non validi, oltre 180 al minuto, blocco dopo troppi tentativi errati.
- Popup a 375 × 667: peso fermo, in movimento, zero, vecchio (oltre 12 secondi), sovraccarico, non collegata; lordo con tara; netto già tarato; correzione a mano e Storico.
- Permessi con utenti reali: amministratore, operatore, preparatore, utente di un'altra azienda.
- Controllo che ordini, righe preparate e giacenza siano identici prima e dopo gli invii alla porta.
- Porte tramogge: stessa risposta di prima.
- Test automatici per le regole («Usa peso» acceso/spento, lordo/netto, quali pulsanti compaiono).

Alla fine ti scrivo l'indirizzo completo e il formato esatto, con un esempio pronto da copiare.

## Scelte che ho fatto (dimmi se vuoi diverso)

1. Una sola chiave attiva per bilancia; «Rigenera» sostituisce la precedente.
2. Bilancia disattivata: la porta risponde 401 e il pulsante sparisce; la chiave non viene cancellata.
3. Peso massimo accettato 9999,999 kg; peso negativo con stato «ok» rifiutato (per quello c'è «sottocarico»).
4. Soglia unica di 12 secondi sia per «Usa peso» sia per «Collegata».

## Da sapere

- Indirizzo definitivo dopo la pubblicazione: `https://suitefficio.com/api/public/bilance/peso`. Finché resta in bozza, la porta risponde solo all'indirizzo dell'anteprima della bozza.
- Le chiavi create nella bozza valgono solo per i dati della bozza. Quando accetti la bozza arrivano nell'app la struttura e i comandi, non i dati: la chiave vera la crei tu da Impostazioni › Bilance dopo la pubblicazione.
- Il collaudo con la Bizerba iS20 e con il tuo programma resta da fare da parte tua: io provo la porta inviando gli stessi dati che invierà il programma.

## Dettagli tecnici

- Migrazione additiva:
  - `company_scale_keys` (bilancia, azienda, prefisso unico, impronta, sale, stato attivo/revocato, autore, date, ultimo uso); indice unico «una attiva per bilancia»; RLS attiva, nessuna lettura diretta dal browser.
  - `company_scale_readings` (una riga per bilancia: stato, peso, tipo, stabile, `received_at = now()`); RLS: SELECT con `preparation_actor_allowed(company_id)`, nessuna scrittura diretta.
  - Funzioni SECURITY DEFINER, `search_path = public`: `manage_company_scale_key` (create/rotate/revoke, `is_company_admin`, rifiuta bilance `is_test`, riceve solo prefisso/impronta/sale), `company_scale_status` (admin: stato chiave + ultima lettura), `scale_reading_put` e `scale_key_touch` (solo service_role, contatore `hopper_rate_hit` con secchi `scale:` e `scale-fail:`), `preparation_scale_reading(_scale_id)` (chi prepara: lettura + età in secondi calcolata dal server).
  - `preparation_weighing_bundle`: aggiunge `hasKey` a ogni bilancia; nient'altro cambia. `save_preparation_line_weighed` e `manage_company_scale` invariati.
- Codice:
  - `src/lib/scales.ts` (regole pure: validazione corpo, `scaleReadingUsable`, costanti 12 s / 180) con test; `src/lib/scales.server.ts` (chiave `bil_…`, impronta, autenticazione riusando gli aiuti di `danea-auth.server`); `src/lib/scales.functions.ts` (crea/rigenera/revoca con sessione utente + controllo admin nel DB).
  - `src/routes/api/public/bilance/peso.ts` (solo POST).
  - `preparation.ts`: `preparationWeighButtons` mostra le bilance vere con chiave ovunque, prova e tramogge solo in anteprima.
  - `preparation-line-detail.tsx`: vista in diretta nel foglio «Bilancia» (lettura ogni secondo solo a foglio aperto), «Usa peso», gestione lordo/netto.
  - `preparation-devices-settings.tsx`: chiavi, stato e ultimo peso.
  - `db/seed.sql`: bilancia vera d'esempio. `src/lib/AGENTS.md`: regola aggiornata.
