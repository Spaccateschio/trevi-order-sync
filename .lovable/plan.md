# Scheda «Tramogge» e porta di lettura (prova con lampadine)

Nessuna modifica fatta. Solo aggiunte. Le varianti di articolo sono rimandate e non compaiono in questo piano. Niente pubblicazione; prove solo su 3 EMME.

## Dati reali usati (verificati)
- Ordine: `purchase_orders` (`number`, `status`, `delivery_date`, `origin`). Oggi: 8 `inviato`, 1 `parzialmente_consegnato`, 38 `consegnato`, 24 `annullato`, 1 `bozza`.
- Righe: `purchase_order_items` (`product_name`, `supplier_product_code` = codice articolo del venditore, `purchase_quantity`, `purchase_unit_code`, `notes`, `product_supplier_link_id`).
- Articolo del venditore dietro la riga: `product_supplier_links.b2b_item_id` → `products` (`code`, `description`, `danea_um`). È lo stesso collegamento che usa già la Preparazione.
- «Pronto»: `order_preparations.ready_at` valorizzato.
- Cliente: `companies.legal_name`; nome breve già esistente in `company_settings.display_name`.
- Chiavi: le postazioni Danea salvano `danea_stations.password_hash` + `password_salt` e usano `hashPassword`, `constantTimeEqual` e `danea_auth_failures` in `src/lib/danea-auth.server.ts`. Stesso metodo per la chiave delle tramogge.
- Menu: «Gestionale / Danea» è `impostazioni.gestionale` → `/danea` in `src/lib/navigation.ts`, profilo Vendo e ruolo `amministratore`.
- Porte pubbliche esistenti: `src/routes/api/public/danea`, `integrations`, `jobs`. La nuova è un file a parte.

## Tabelle nuove
- `hopper_read_keys`: `company_id`, `key_prefix` (prime lettere, per riconoscerla), `key_hash`, `key_salt`, `status` (`attivo`/`revocato`), `created_by`, `created_at`, `revoked_at`, `last_used_at`. Una sola chiave attiva per azienda. Il campo `scope` vale sempre «lettura»: una futura chiave di scrittura sarà un'altra riga con un'altra porta, non costruita ora.
- `hoppers`: `company_id`, `name`, `product_id` (articolo del proprio catalogo), `board_code` (codice scheda, es. «T1»), `is_active`. Più tramogge per azienda; lo stesso articolo su più tramogge è ammesso; mai cancellate, solo disattivate.
- `hopper_read_log`: chiave, minuto, richieste, rifiuti. Serve solo ai limiti e al controllo degli accessi.
- Accesso: ogni tabella limitata alla propria azienda; scritture solo tramite funzioni dedicate con controllo di amministratore nel database; `hopper_read_keys` mai leggibile dal browser (si vedono solo prefisso, stato e date).

## Pagina `/tramogge`
- Nuova voce «Tramogge» subito dopo «Gestionale / Danea»: tutti i venditori (profilo Vendo), titolare/amministratore. Chi ha solo Compro non la vede e l'indirizzo diretto viene rifiutato.
- In alto «Porta di lettura per tramogge»: Crea chiave, Rigenera, Revoca. La chiave compare una sola volta con il comando Copia; poi si vedono solo prefisso, data di creazione e ultimo uso. Rigenera e Revoca chiedono conferma.
- Sotto, elenco tramogge: nome, articolo scelto dal proprio catalogo (ricerca per codice o descrizione), codice scheda, interruttore attiva/disattiva. Aggiungi, modifica, disattiva.
- Indirizzo della porta mostrato con Copia e un esempio di risposta, per chi programma l'Arduino.
- Ogni azione sulla chiave e sulle tramogge va nello storico aziendale.

## Porta di lettura
- `GET /api/public/tramogge/prossimo-ordine`, chiave nell'intestazione della richiesta (mai nell'indirizzo). Solo lettura: con quella chiave non è raggiungibile nessuna funzione che scrive ordini, preparazione, giacenze o Danea. In Hub resta solo il registro degli accessi.
- L'azienda si ricava dalla chiave, mai da un dato inviato dal chiamante.
- Cosa restituisce: l'ordine più vecchio fra quelli `inviato` senza `ready_at` e con rapporto attivo, che abbia almeno una riga associata a una tramoggia attiva. Contenuto:
  - numero ordine, data di consegna;
  - cliente: ragione sociale e forma breve (`display_name` se presente, altrimenti ragione sociale accorciata a 20 caratteri);
  - righe: codice articolo, descrizione, quantità, unità, nota (riportata così com'è, mai interpretata), e per ciascuna la tramoggia (`board_code`, nome) oppure «manuale» con il motivo.
- «Manuale»: articolo senza tramoggia attiva; riga a numero (pezzi, casse) su articolo venduto al chilo (`purchase_unit_code` diversa da `danea_um`).
- Tutte le tramogge dell'ordine arrivano nella stessa risposta.
- Nessun ordine da preparare: risposta vuota chiara, non un errore.
- Mai nella risposta: prezzi, listini, trasportatore, giro, incassi, saldi, utenti, indirizzi.
- Hub non viene scritto, quindi l'ordine resta il primo finché in Preparazione non diventa «Pronto». Per la prova a lampadine va bene così; in più la richiesta accetta «dopo l'ordine X» per passare al successivo senza scrivere nulla.

## Sicurezza e limiti
- Chiave lunga generata dal server, salvata solo come hash con sale, confronto a tempo costante.
- 60 richieste al minuto per chiave; oltre, «riprova più tardi».
- 10 chiavi sbagliate in 10 minuti dallo stesso indirizzo: blocco temporaneo, come per le postazioni Danea.
- Chiave revocata: rifiuto immediato.
- Elenco fisso dei campi ammessi in uscita: un campo nuovo non può uscire per errore.

## Test
- Chiave: visibile una sola volta; in tabella solo hash; revocata e rigenerata (vecchia) rifiutate.
- Separazione: la chiave dell'azienda A non vede ordini né tramogge dell'azienda B.
- Selezione: solo `inviato` non «Pronto»; il più vecchio per primo; esclusi `bozza`, `annullato`, `consegnato`, telefonici e ordini senza righe da tramoggia.
- Righe: tramoggia giusta per codice articolo; «manuale» nei due casi; nota riportata identica.
- Risposta: nessun prezzo o dato interno (confronto con l'elenco dei campi ammessi).
- Limiti: 61ª richiesta nel minuto rifiutata; blocco dopo 10 chiavi sbagliate.
- Sola lettura: prima e dopo una serie di chiamate, ordini, righe, preparazione e giacenze identici.
- Menu: congelamento delle voci esistenti; «Tramogge» presente per Vendo + amministratore, assente per solo Compro e per operatore/trasportatore.
- Prova in anteprima solo su 3 EMME, che oggi non ha «Vendo» acceso: vedi domanda 1.

## Cosa non viene toccato
Danea (catalogo, import, postazioni, scarico ordini), ordini e loro stati, DDT e Incassi, ricezione, chiusura automatica, Preparazione (solo letta), import/export, prezzi, giacenze, note per prodotto. Nessuna colonna aggiunta a tabelle esistenti.

## Fasi
1. Mockup con dati finti della pagina «Tramogge» (chiave, elenco, esempio di risposta).
2. Dopo l'ok: tabelle, funzioni, pagina reale.
3. Porta di lettura con limiti e test; prova a lampadine con le tre tramogge (patate, cipolle, melanzane).
4. Più avanti, non ora: porta di scrittura separata per il peso erogato; righe a numero; varianti.

## Domande per Andrea
1. 3 EMME oggi è solo «Compro», quindi non può avere tramogge né ordini ricevuti. Proposta: tu come super admin accendi «Vendo» a 3 EMME per la prova, e un'altra azienda di prova le manda due ordini finti. Va bene, o preferisci un altro modo?
2. Mockup prima della pagina reale, come da regola del progetto? Proposta: sì, è una pagina sola e si fa in fretta.
3. Forma breve del cliente: 20 caratteri vanno bene per il tuo display? Proposta: 20, modificabile dopo.
