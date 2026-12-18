## Piano a passi piccoli

Ogni passo si ferma e aspetta il tuo ok. Dove c'è «Sì» in Migrazione o Regole di accesso mi fermo prima di registrare qualunque cosa.

| Ordine | Passo | Cosa ottieni | Migrazione | Nuove regole di accesso | Rischio |
|---|---|---|---|---|---|
| 0 | Dati d'esempio | Gruppo alberghi inventato nella bozza per provare tutto | No | No | Nullo |
| 1 | C1 – Selettore a due livelli (vista) | Azienda → destinazione nel menu; Lista e Inventario filtrati sulla destinazione | No | No | Basso |
| 2 | A – Export Danea con `Delivery*` | Un documento per destinazione con i dati copiati lettera per lettera | Sì | Sì (scrittura dell'abbinamento) | Medio |
| 3 | B – Lista per destinazione | Più liste aperte per azienda, una per destinazione | Sì | No | Alto |
| 4 | C2 – Pagina della destinazione | Lista, Inventario e Ordini veri della destinazione, uguali per amministratore e collaboratore | No | No | Basso |
| 5 | D1 – Destinazioni del collaboratore (vista) | In Persone e ruoli assegni le destinazioni; vede solo quelle | Sì | Sì (nuova tabella) | Basso |
| 6 | E – Luoghi dentro la destinazione | Inventario per destinazione diviso per celle, frigo bar ecc. | Sì | No | Medio |
| 7 | D2 – Limite nel database | Il collaboratore non può leggere né scrivere altre destinazioni | Sì | Sì (letture e salvataggi) | Alto |

### 0 – Dati d'esempio
Aggiungo a questa bozza: Albergo Esempio S.r.l. (P.IVA 00000000001) con sede, «Albergo Esempio» Via Prova 29 e «Bar Esempio» Via Prova 35/B; Hotel Collezione Esempio S.r.l. (00000000002) con una destinazione; Rome Art Esempio S.r.l. (00000000003) con la sede. Luoghi: Sala colazioni, Bar (frigo bar), Cella frigorifera 1 e 2 dentro «Albergo Esempio»; Cucina e Dispensa nella seconda struttura. Persone: cuoco e barista (operatori), responsabile acquisti (amministratore), con la password d'esempio già usata nella bozza. Le assegnazioni alle destinazioni arrivano col passo D1.

### C1 – Selettore a due livelli
Nel menu, sotto l'azienda: «Tutte le destinazioni» oppure una. Riusa il selettore aziende e le destinazioni già lette da `use-site-scope.ts`. In questo passo la scelta filtra soltanto ciò che vedi in Lista e Inventario (prodotti dei luoghi di quella destinazione); la lista resta una per azienda.

### A – Export Danea
Il fornitore abbina ogni destinazione del cliente alla propria destinazione Danea («Locale da abbinare» finché manca). Lo scarico scrive `DeliveryName`, `DeliveryAddress`, `DeliveryPostcode`, `DeliveryCity`, `DeliveryProvince` copiati senza ritocchi; nessun `Delivery*` per la sede. Ordini già scaricati e riscarico restano come oggi.
Da decidere: un ordine con destinazione non abbinata resta fermo (come nell'anteprima) oppure esce con la sola nota come oggi?

### B – Lista per destinazione
Ogni lista porta la sua destinazione; l'azienda può avere una lista aperta per destinazione. Liste esistenti e aziende senza destinazioni restano «senza destinazione» e funzionano come oggi. Home, carrello, semaforo Inventario→Lista→Ordini e memoria fornitori ragionano per destinazione. È il passo più delicato: tocca le funzioni centrali degli acquisti.

### C2 – Pagina della destinazione
Scegliendo una destinazione si apre la sua Lista, il suo Inventario e i suoi Ordini; la stessa pagina che vede il collaboratore.

### D1 – Destinazioni del collaboratore
In Persone e ruoli, insieme ai ruoli: una o più destinazioni; nessuna = tutte. Titolare e amministratore vedono sempre tutto. I prezzi restano una scelta dell'amministratore. Limite solo a schermo.

### E – Luoghi di conservazione
Inventario aperto per destinazione, contato luogo per luogo; totali per destinazione; ordine unico per destinazione. I luoghi abituali restano informativi.

### D2 – Limite nel database
Da fare solo dopo aver usato D1: una regola sbagliata blocca il lavoro di tutti.

## Nota d'ordine, da non costruire ora
Dopo questi passi si riprende «Associa aziende»: P.IVA diverse dello stesso gruppo collegate a un solo account, con il selettore che parte da «Tutte le aziende».

## Regole che restano
Solo aggiunte, niente cancellazioni, nessun invio vero, nessuna email, nessun dato reale. Le migrazioni cambiano solo i dati di questa bozza finché non la accetti.
