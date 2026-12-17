## Dettagli tecnici

### Dati (solo aggiunte, solo nella bozza)
Colonne nuove su `customer_link_group_members`, nessuna tabella nuova e nessuna colonna tolta o rinominata:

- `status` testo, predefinito `in_attesa`; valori ammessi `in_attesa`, `confermata`, `rifiutata`
- `refusal_reason` (`non_mia`, `fornitore_sconosciuto`, `email_sbagliata`, `altro`) e `refusal_note` (massimo 300 caratteri), ammessi solo con `rifiutata`
- `requested_at` (predefinito adesso), `requested_by`, `decided_at`
- `request_count` intero, predefinito 1: quante volte la richiesta è stata rimandata

Le righe già presenti prendono `in_attesa`. Email del titolare e colore restano su `customer_link_groups`.

Accesso: le regole di lettura attuali restano (solo membri dell'azienda fornitrice); nessun permesso di scrittura dal browser.

### Funzioni del database (SECURITY DEFINER, `search_path = public`, `auth.uid()` + `is_company_admin` del fornitore)
- `associate_customer_records` (aggiornata, stessa firma): le aziende nuove o spostate entrano `in_attesa` con `requested_at` e `requested_by`; un'azienda già `confermata` nello stesso gruppo resta confermata.
- `correct_customer_link_request(_group_id, _owner_email)` (nuova): cambia l'email per le aziende non confermate, le riporta `in_attesa`, azzera motivo e `decided_at`, aumenta `request_count`. Se il gruppo ha aziende confermate, le altre passano a un gruppo con la nuova email e le confermate restano dove sono. Nessuna email.
- `unlink_customer_records` e `set_customer_link_group_color`: invariate.
- Nessuna funzione di risposta del cliente in questo passo: nessun percorso può portare a `confermata`, quindi nessuno ottiene accesso.

Regola già in uso: dopo la prima scrittura una funzione si ferma solo con errore, mai a metà.

### Codice
- `src/lib/customer-link-groups.ts`: stato, motivo e date per azienda; regole pure per l'etichetta della riga e per chi può essere corretto (solo non confermate).
- `src/components/companies/customer-records-panel.tsx`: stato reale sulla riga; «Vedi risposta» e «Correggi email e reinvia» sui dati salvati; tolti i due comandi «Simula risposta del cliente»; il gruppo colora la riga anche in attesa.
- `src/components/companies/customer-link-preview-dialogs.tsx`: «Vedi risposta» riceve i dati salvati; testo della finestra di correzione senza promessa di invio.
- Anteprima (`company-link-requests-store`, `/conferma-aziende-anteprima`): invariata.
- `src/components/companies/AGENTS.md` e `roadmap.md`: regola e stato dei quattro passi.

### Prove
- Test delle regole pure: etichetta per ogni stato, motivo solo con rifiuto, correzione solo sulle non confermate, il gruppo non cambia «Collegamento».
- Prova nell'app della bozza con un utente di prova amministratore di un fornitore inventato: associa, ricarica, vedi risposta, correggi email, scollega; un secondo utente non amministratore viene respinto dalle funzioni.
- Dati d'esempio inventati (nomi, P.IVA e codici finti) con un'azienda per ciascuno stato.
- Screenshot di Clienti su computer e cellulare, con «Vedi risposta» aperta.
