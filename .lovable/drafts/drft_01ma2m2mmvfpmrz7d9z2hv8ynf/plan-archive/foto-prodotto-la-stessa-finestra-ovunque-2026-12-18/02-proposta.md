## 2. Cosa cambia

Un tocco sulla foto o sul segnaposto apre sempre la stessa finestra «Foto di *nome prodotto*», con tre scelte in quest'ordine:

```text
┌ Foto di MELE GOLDEN ─────────────────────┐
│ [ Galleria ]  [ Carica ]  [ Scatta ]      │
│                                           │
│ Galleria aperta per prima, con la         │
│ proposta adatta al nome in evidenza       │
│ ▢ ▢ ▢ ▢ ▢ ▢                               │
└───────────────────────────────────────────┘
```

1. **Galleria dell'app**: aperta per prima, con la proposta dal nome come oggi; si salva solo con «Scegli». Non cancella mai nulla.
2. **Carica** dal computer o dal telefono (JPG, PNG, WebP fino a 12 MB, come oggi).
3. **Scatta una foto**: fotocamera sul telefono, webcam sul computer (come oggi).

Se il prodotto ha già una foto propria, «Carica» e «Scatta» chiedono prima **«Sostituire la foto attuale?»**; senza conferma non si salva nulla.

Dopo ogni scelta la finestra si chiude e la foto si aggiorna in tutte le pagine con `refreshProductImageQueries`.

Dove viene usata:

- card della Lista della Spesa (anche prima di creare la Lista, solo articoli propri);
- card dell'Inventario: foto vera, proposta e segnaposto aprono la finestra; sparisce il salvataggio con un solo tocco e, con lui, l'errore che oggi vede l'operatore;
- elenco Prodotti (griglia e cellulare);
- scheda Prodotto: foto e segnaposto aprono la stessa finestra.

Restano come sono: le miniature in aggiunta prodotti alla Lista, Fabbisogno, inventario da valutare e Preparazione; gli articoli del solo fornitore (foto del fornitore, non cliccabile).

Segnaposto senza foto: riquadro tratteggiato con icona neutra e «+», nome accessibile «Aggiungi foto»; la scritta visibile solo nella scheda prodotto.

## 3. Chi può cambiare la foto (decisione di Andrea)

| Comando | Amministratore | Operatore | Trasportatore |
|---|---|---|---|
| Scegli dalla galleria | sì | **sì (nuovo)** | no |
| Carica / Scatta / Sostituisci | sì | **sì (nuovo)** | no |
| «Usa la foto propria» | sì | **sì (nuovo)** | no |
| «Rimuovi» | sì | no | no |
| «Scollega dalla galleria» quando non c'è una foto propria | sì | no | no |

L'ultima riga è l'unico punto che aggiungo io e che devi confermare: quel comando usa la stessa funzione di «Usa la foto propria», ma senza foto propria lascia il prodotto **senza foto**, cioè equivale a «Rimuovi». Per coerenza lo lascio all'amministratore. Se vuoi darlo anche all'operatore, tolgo quel controllo.

L'operatore cambia la foto senza approvazione; ogni cambio resta nel registro dell'azienda con chi l'ha fatto, così l'amministratore può rimetterla.

Sullo schermo: foto e segnaposto sono cliccabili per amministratore e operatore; per il trasportatore restano fermi.

## 4. Modifica al database (da approvare: non la registro senza il tuo ok)

Una sola migrazione, additiva. Accettando la bozza arriva anche nell'app, senza altri passaggi; i dati di questa bozza no.

| Funzione | Cosa cambia | Cosa NON cambia |
|---|---|---|
| `can_change_product_photo(_company_id)` — **nuova** | Risponde sì se chi è collegato è membro **attivo** di quell'azienda con ruolo amministratore **oppure** operatore. `SECURITY DEFINER`, `search_path = public`, eseguibile dagli utenti autenticati. Usa l'utente collegato, mai un'azienda o un utente scelti dal browser. | Non concede nulla da sola: è solo una domanda. |
| `select_product_library_image` — sostituita | Il controllo passa da `is_company_admin` a `can_change_product_photo`. In più: se l'immagine è vuota (scollega), non c'è una foto propria e chi chiede non è amministratore → errore. | Azienda ricavata dal prodotto, blocco della riga, verifica che l'immagine esista, scrittura, registro: identici. |
| `set_product_image` | **Nessuna modifica.** Non ha controlli di ruolo ed è eseguibile solo dal server. | Tutto. |
| `remove_product_image` | **Nessuna modifica.** | Tutto: resta solo amministratore tramite il controllo server. |
| `is_company_admin`, `has_company_role` | Nessuna modifica. | Tutti gli altri comandi dell'app che le usano restano solo amministratore. |
| Regole di lettura di `product_images`, `shared_product_images` e dei due archivi file | Nessuna modifica. | Nessuna scrittura diretta dal browser, come oggi. |

Nel codice server (nessuna migrazione):

- `saveProductImage`: il controllo passa da `is_company_admin` a `can_change_product_photo`, sempre sull'azienda letta dal prodotto.
- `removeProductImage`: invariato, solo amministratore.

Il trasportatore resta escluso ovunque; nessun permesso viene allargato oltre le foto.

Testo della migrazione:

```sql
CREATE OR REPLACE FUNCTION public.can_change_product_photo(_company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_company_role(_company_id, 'amministratore'::public.app_role)
      OR public.has_company_role(_company_id, 'operatore'::public.app_role);
$$;
REVOKE ALL ON FUNCTION public.can_change_product_photo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_change_product_photo(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.select_product_library_image(_product_id uuid, _image_id uuid, _prefer boolean DEFAULT true)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE company uuid;
BEGIN
 SELECT company_id INTO company FROM public.products WHERE id=_product_id FOR UPDATE;
 IF company IS NULL OR NOT public.can_change_product_photo(company) THEN
   RAISE EXCEPTION 'Operazione riservata ad amministratori e operatori dell’azienda'; END IF;
 IF _image_id IS NULL AND NOT public.is_company_admin(company)
    AND NOT EXISTS(SELECT 1 FROM public.product_images WHERE product_id=_product_id) THEN
   RAISE EXCEPTION 'Solo l’amministratore può lasciare il prodotto senza foto'; END IF;
 IF _image_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.shared_product_images WHERE id=_image_id) THEN
   RAISE EXCEPTION 'Immagine non trovata'; END IF;
 PERFORM set_config('app.library_image_rpc','on',true);
 UPDATE public.products SET library_image_id=_image_id,prefer_library_image=(_prefer AND _image_id IS NOT NULL) WHERE id=_product_id;
 INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
 VALUES(company,auth.uid(),'product_image.library_selected','product',_product_id,jsonb_build_object('image_id',_image_id,'prefer',_prefer));
END $$;
```

I due controlli stanno prima della prima scrittura, come richiede la regola del progetto.

## 5. Fuori da questo passo

- «Carica più immagini» della galleria amministratore resta anteprima.
- Nessuna foto esistente toccata, nessuna email, nessun dato reale.
