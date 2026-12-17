## 4. Come mostrare «Cosa può fare»

In ogni scheda collaboratore (Persone e ruoli e Azienda → Collaboratori usano lo stesso componente):

```text
Mario Rossi                      [Operatore] [Attivo]
▸ Cosa può fare                              (chiuso)

▾ Cosa può fare
  ✓ Liste della Spesa e ordini ai fornitori
  ✓ Contare l'inventario
  ✓ Registrare l'arrivo della merce
  ✓ Preparazione ordini
  ✓ Vedere gli importi nella Home
  ✕ Avviare e chiudere l'inventario
  ✕ Vedere i costi d'acquisto
  ✕ Fornitori, clienti e collegamenti
  ✕ Impostazioni dell'azienda e collaboratori
```

- Chiusa all'inizio, si apre con un tocco (pagine leggere).
- Dieci-dodici righe al massimo, in italiano semplice, con ✓ verde e ✕ grigio più la parola «può / non può» per chi usa lo screen reader.
- Le righe dipendono da ruoli, titolare, stato e profilo dell'azienda: in un'azienda che compra soltanto non compaiono Preparazione, Consegne, Danea.
- Persona disattivata: una sola riga «Accesso sospeso: non vede e non può fare nulla».
- Titolare: righe in più su inviti e amministratori.
- Nella finestra «Modifica ruoli» e in «Invita» lo stesso elenco si aggiorna mentre spunti i ruoli, prima di salvare.
- La sezione non ha comandi: descrive soltanto. I ruoli si cambiano come oggi.
- Trasportatore tra i ruoli selezionabili solo se l'azienda vende. Se una persona lo ha già in un'azienda che non vende, la casella resta visibile per poterla togliere.

**Chi non è amministratore.** Oggi non può aprire l'elenco dei collaboratori (pagina e lettura sono riservate). Propongo di mostrargli il proprio «Cosa puoi fare» nella pagina Account, in sola lettura, usando i ruoli che l'app ha già caricato. Se preferisci non toccare Account, tolgo questo punto.

## 5. Due cose da decidere (non le tocco in questo passo)

- **Trasportatore:** il riepilogo dirà la verità di oggi, cioè che può lavorare su liste, ordini, inventario e arrivo merce. Restringerlo richiede regole nel database: passo separato, con il tuo ok.
- **Trasportatore solo dove si vende:** in questo passo lo nascondo dalla scelta. Il rifiuto nel database richiede una migrazione: la propongo a parte.

## Dettagli tecnici

Passi, in ordine:
1. `src/lib/role-capabilities.ts` (nuovo): funzione pura `roleCapabilities({ roles, isOwner, status, buys, sells })` che restituisce le righe. Le pagine si ricavano da `authorizedNavItems` di `navigation.ts`, così non possono divergere dal menu; le regole del database verificate qui sopra stanno in una tabella unica con accanto il nome della funzione che le decide. Aggiunta `selectableRoles(sells, current)`.
2. `src/lib/role-capabilities.test.ts` (nuovo): un test per ruolo, per il titolare, per la somma dei ruoli, per la persona disattivata, per azienda che compra soltanto e per il trasportatore selezionabile.
3. `src/components/company/role-capabilities.tsx` (nuovo): elenco apribile con componenti shadcn/ui e colori dei token.
4. `src/components/company/collaborators-panel.tsx`: aggiunta della sezione nella scheda e nelle due finestre; filtro del ruolo Trasportatore. Profilo compra/vende letto dall'identità già caricata.
5. `src/routes/_authenticated/account.tsx`: sezione «Cosa puoi fare» in sola lettura.
6. `src/lib/AGENTS.md`: una riga che lega il riepilogo alle regole del database.

Non cambiano: `navigation.ts`, `collaborators.ts` (regole esistenti), `role-access-freeze.test.ts`, funzioni e tabelle del database, inviti ed email.

Verifica: test nuovi e quelli esistenti; prova in browser su computer e telefono in questa bozza con `gruppo@example.com` (titolare e amministratore) e `operatore.gruppo@example.com` (operatore), senza salvare ruoli. Nessun dato reale.

Limite da sapere: le righe sulle regole del database sono scritte a mano. Se in futuro una regola cambia, il riepilogo va aggiornato insieme.
