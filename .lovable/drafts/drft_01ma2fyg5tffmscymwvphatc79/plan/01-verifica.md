# Passo 1 — «Cosa può fare» nella scheda collaboratore

Solo lettura e visualizzazione. Nessuna migrazione, nessuna modifica a ruoli, regole di accesso, inviti o dati, nessuna email.

## 1. Da dove arriva il ruolo (verificato)

| Cosa | Dove sta | Chi lo usa |
|---|---|---|
| Ruoli (sommabili) | `company_member_roles.role`: amministratore, operatore, trasportatore | `has_company_role`, `is_company_admin`, `can_see_amounts`, `preparation_actor_allowed`, `home_visible_blocks`, menu dell'app |
| Stato della persona | `company_members.status`: attivo, disattivato, revocato | Tutte le regole chiedono «attivo»: chi è disattivato non vede e non fa nulla |
| Titolare | `company_ownerships.owner_member_id` (uno per azienda) | `is_company_owner`; vale solo se la persona è attiva e amministratore |

Il titolare non è un ruolo: è un amministratore indicato come responsabile. I ruoli si scrivono solo con le funzioni dei collaboratori.

## 2. Cosa può fare davvero ogni ruolo oggi

**Titolare** — tutto ciò che fa l'amministratore, più:
- invitare collaboratori, reinviare e annullare inviti (solo lui);
- dare o togliere «Amministratore» e disattivare un amministratore (solo lui);
- non può essere disattivato né perdere «Amministratore»;
- spegnere Compro/Vendo (con password).

**Amministratore**
- Vede tutte le pagine, comprese Azienda, Magazzino/Zone, Danea e Tramogge (queste due solo se l'azienda vende).
- Vede l'elenco dei collaboratori; cambia ruoli e disattiva chi non è amministratore.
- Avvia e chiude l'inventario, rettifica le giacenze, gestisce le zone.
- Preferiti e stelle, U.M. di magazzino, confezioni, conversioni, U.M. d'acquisto.
- Crea e modifica fornitori e clienti; gestisce i collegamenti B2B.
- Vede costi d'acquisto e dati del fornitore nei Prodotti; vede Cassa e importi nella Home.
- Annulla la conferma di invio di un ordine; sceglie le foto dei prodotti.
- Riepilogo aziende e Persone e ruoli (solo aziende che amministra).

**Operatore**
- Pagine: Acquisti e Vendite operative, Preparazione, B2B, Account, Personalizzazione. Non vede Azienda, Magazzino/Zone, Danea, Tramogge, Consegne.
- Liste della Spesa: crea, compila, chiude, genera ordini.
- Inventario: conta e aggiunge prodotti al conteggio; non lo avvia né lo chiude.
- Ordini fornitore: modifica, registra l'arrivo merce, corregge una riga caricata in automatico, conferma l'invio di un ordine non B2B.
- Preparazione: prende un ordine, lo lavora, lo rilascia.
- Importi nella Home: sì. Costi d'acquisto nei Prodotti: no. Cassa: no.
- Documenti e saldo: li vede.
- Non crea né modifica fornitori, clienti, collegamenti, preferiti, U.M.
- Non vede l'elenco dei collaboratori.

**Trasportatore**
- Pagine: le stesse operative dell'operatore più Consegne, senza Preparazione.
- Consegne è ancora una pagina vuota («In arrivo»).
- Importi nella Home: no. Nella Home vede solo consegne e grafico consegne.
- Attenzione: oggi il database gli permette comunque, come a qualsiasi membro attivo, di compilare e chiudere liste, generare ordini, contare l'inventario, registrare l'arrivo merce e vedere documenti e prezzi di listino. Non può confermare l'invio di un ordine non B2B né correggere righe caricate in automatico.
- Può essere assegnato anche a un'azienda che non vende: né la finestra né il database lo impediscono.

**Per tutti i membri attivi**: prezzi di listino, ordini, documenti, giacenze e inventari dell'azienda sono leggibili. Sono riservati all'amministratore solo costi d'acquisto, inviti e storico dei collaboratori.

## 3. Cosa NON esiste per singola persona

| Impostazione | Esiste oggi? |
|---|---|
| Prezzi visibili sì/no | No. Decide solo il ruolo (`can_see_amounts`: amministratore e operatore). Nessun campo. |
| Limite ai luoghi di conservazione | No. Le zone non hanno alcun legame con le persone. |
| Limite ad alcune aziende | In parte: ogni persona è membro di ciascuna azienda separatamente, con ruoli propri. Nessun limite più fine. |
| Conferma di liste e inventari | No come scelta personale. Per ruolo: l'inventario lo avvia e lo chiude solo l'amministratore; la lista la chiude qualsiasi membro. |
| Reparti, divieti per singola azione | No: nessuna tabella. Rinviati, come da tua decisione. |

L'unica cosa salvata per persona è l'ordine dei riquadri della Home: è aspetto, non un permesso.
