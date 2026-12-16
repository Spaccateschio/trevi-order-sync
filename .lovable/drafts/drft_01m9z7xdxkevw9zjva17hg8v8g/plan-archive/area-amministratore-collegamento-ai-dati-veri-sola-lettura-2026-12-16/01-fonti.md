# Area amministratore: collegamento ai dati veri (sola lettura)

Nessuna modifica fatta. Additivo: `/piattaforma-anteprima` diventa reale, il vecchio Pannello e `PlatformShell` restano. Nessuna pubblicazione. Post-it e calendario restano locali; Incassi, coupon, social e assistenti restano anteprima.

## Stato dati per riquadro (verificato sulla struttura di questa bozza)

Da fare adesso
| Riquadro | Fonte | Campi |
|---|---|---|
| Richieste Vendo da approvare | tabella `company_sell_requests` (`platform_sell_requests` è la funzione che la legge, non una tabella) | `status = 'in_attesa'`, più vecchia = min `created_at` |
| Errori Danea | `danea_sync_runs`, `danea_sync_issues`, `danea_auth_failures` | `outcome = 'fallito'` + `finished_at`; `sync_run_id`, `created_at`; `created_at` |
| Assistenza | nessuna tabella | «non ancora disponibile» |
| Avvisi | nessuna tabella per la piattaforma (`notifications` è per azienda: `company_id`) | «non ancora disponibile» |

Come va oggi (giorno di Roma)
| Riquadro | Fonte | Campi e relazioni |
|---|---|---|
| Aziende attive | `companies` + `purchase_orders` | `companies.status = 'attivo'`; «al lavoro oggi» = aziende distinte con un ordine inviato nel giorno, come acquirente (`purchase_orders.company_id`) o venditore (`relation_id` → `supplier_customer_relations.seller_company_id`) |
| Ordini di oggi / grafico 7-30-90 giorni-12 mesi | `purchase_orders` | `sent_at`, `status` diverso da `bozza` e `annullato`; confronto col periodo precedente |
| Nuovi utenti | `profiles` | `created_at` |
| Visite | `platform_usage_events` | `visit_id` distinti, `occurred_at`, `area = 'aziende'` |
| Ultimo aggiornamento Danea | `danea_sync_runs` | max `finished_at` con `outcome = 'completato'`; falliti nelle ultime 24 ore |

Mercato
| Riquadro | Fonte | Campi e relazioni |
|---|---|---|
| Articoli più venduti | `purchase_order_items` → `purchase_orders` (`order_id`) | `product_name` (nome fotografato sulla riga), `unit_code`, `ordered_quantity`; aziende distinte = `purchase_orders.company_id` |
| Prezzo medio per articolo e unità | consegnato: `supplier_delivery_documents.lines` (`description`, `um`, `qty`, `price`) con `doc_date`, `buyer_company_id`, `seller_company_id`; ordinato indicativo accanto: `purchase_order_items.unit_cost` + `price_unit_code` | media pesata su `qty`; mai il prezzo di una sola azienda |
| Zone | `companies` | `delivery_province`, se vuota `province`, dell'azienda acquirente |
| Fornitori attivi | `purchase_orders.relation_id` → `supplier_customer_relations.seller_company_id` | solo conteggio e fasce di ordini ricevuti, mai nomi |
| Uso dell'app | `platform_usage_events` | `page_key`, `event_type`, `device`, `visit_id`, `metric_value`; «dove si fermano» = ultima `page_view` di ogni `visit_id` |

Registro e Ordini nuovi
| Riquadro | Fonte | Campi |
|---|---|---|
| Registro | `platform_audit_log` | `actor_user_id`, `section`, `action`, `details`, `created_at` (già letto da `listPlatformEvents`) |
| Ordini nuovi | `purchase_orders` | `sent_at`; acquirente `company_id` → `companies.legal_name`; fornitore `relation_id` → azienda venditrice, altrimenti `supplier_record_id` → `supplier_records`. Nessun importo, nessuna riga |

Cose che non hanno fonte oggi e restano «non ancora disponibile»: assistenza, avvisi, «chi usa l'app per ruolo» (arriva solo dopo il consenso), pagina Home nell'uso dell'app (non è tra le 11 pagine tracciate).

## Scelte secondarie che ho preso
- «Azienda distinta» per la soglia = azienda acquirente. Nei prezzi resta in più l'avviso «pochi venditori» sotto 3 venditori (tua decisione del 02/12); la soglia a 5 sostituisce il vecchio «solo avviso».
- La soglia vale anche per i totali e per il grafico con confronto; fasce piccole unite alla vicina, come nell'anteprima.
- Articoli raggruppati per nome normalizzato (maiuscole, spazi): tra fornitori diversi non esiste un codice comune. «ZUCCHINE IT» e «ZUCCHINE MAROCCO» restano articoli distinti.
- Unità diverse non si sommano: una riga per articolo e unità.
- Aziende di prova: piccola tabella `platform_test_companies` (oggi nessun campo le distingue), con 3 EMME ROMA SRL dentro; interruttore «Includi aziende di prova».
- «Ordine di oggi» = inviato oggi (`sent_at`), non creato.
