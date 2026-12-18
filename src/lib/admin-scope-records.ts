/** Read-only records: no operational payloads, email addresses or prices from orders. */
export const ADMIN_RECORD_PAGE_SIZE = 25;
export type AdminRecordKind = "lista" | "inventario" | "azione";
export type AdminScopeRecord = {
  id: string;
  source: string;
  companyId: string;
  companyName: string;
  date: string;
  title: string;
  status: string | null;
  actor: string | null;
  note: string | null;
};
export type AdminRecordsPage = { rows: AdminScopeRecord[]; next: string | null };

export function adminRecordCursor(row: Pick<AdminScopeRecord, "date" | "id">): string {
  return `${row.date}~${row.id}`;
}

export function parseAdminRecordCursor(value: unknown): { date: string; id: string } | null {
  if (typeof value !== "string") return null;
  const [date, id] = value.split("~");
  if (!date || !id || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(date) || !Number.isFinite(Date.parse(date)) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  return { date, id };
}

/** Both sources use the same timestamp/id order; each read contains one extra row. */
export function adminRecordsPage(rows: readonly AdminScopeRecord[]): AdminRecordsPage {
  const micros = (value: string) => Date.parse(value) * 1000 + Number((value.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0").slice(3, 6));
  const ordered = [...rows].sort((a, b) => micros(b.date) - micros(a.date) || b.id.localeCompare(a.id));
  const shown = ordered.slice(0, ADMIN_RECORD_PAGE_SIZE);
  const last = shown.at(-1);
  return { rows: shown, next: ordered.length > ADMIN_RECORD_PAGE_SIZE && last ? adminRecordCursor(last) : null };
}

const ACTIONS: Record<string, string> = {
  "shopping_list.confirm": "Lista confermata",
  "shopping_list.confirmed": "Lista confermata",
  "shopping_list.close": "Lista chiusa",
  "shopping_list.closed": "Lista chiusa",
  "purchase_order.send": "Ordine inviato",
  "purchase_order.share_confirmed": "Invio ordine confermato",
  "purchase_order.send_confirmation_undone": "Conferma invio annullata",
  "goods_receipt.confirmed": "Carico merce confermato",
  "goods_receipt.receive": "Merce ricevuta",
  "inventory_session.close": "Inventario chiuso",
  "company_members.insert": "Collaboratore associato",
  "account.email_change_requested": "Cambio email di accesso richiesto",
  "account.email_change_old_confirmed": "Cambio email confermato dalla vecchia email",
  "account.email_change_new_confirmed": "Cambio email confermato dalla nuova email",
  "account.email_change_completed": "Email di accesso cambiata",
  "account.email_change_rejected": "Cambio email rifiutato dalla vecchia email",
  "customer_link.owner_email_updated": "Email titolare delle associazioni aggiornata",
  "customer_link.owner_email_update_failed": "Email titolare delle associazioni non aggiornata",
  "company_members.update": "Collaboratore aggiornato",
  "company_member_roles.insert": "Ruolo assegnato",
  "company_member_roles.delete": "Ruolo rimosso",
  "company_ownerships.insert": "Titolare assegnato",
  "company_ownerships.update": "Titolare cambiato",
  "collaborator_invitations.insert": "Invito collaboratore creato",
  "collaborator_invitations.update": "Invito collaboratore aggiornato",
  "shopping_list.open": "Lista aperta",
  "shopping_list.cancel": "Lista annullata",
  "shopping_list.delivery_date": "Data consegna della lista aggiornata",
  "shopping_list.coverage_confirmed": "Acquisti della lista confermati",
  "shopping_list.supplier_selected": "Fornitore scelto per la lista",
  "shopping_list.supplier_deselected": "Fornitore deselezionato dalla lista",
  "shopping_list.items_exclude": "Prodotti esclusi dalla lista",
  "shopping_list.items_restore": "Prodotti ripresi nella lista",
  "shopping_list.direct_quota_set": "Quantità di acquisto diretto aggiornata",
  "purchase_order.generated_from_list": "Ordine generato dalla lista",
  "purchase_order.created_from_list": "Ordine creato dalla lista",
  "purchase_order.received_atomic": "Ricezione ordine confermata",
  "purchase_order.auto_closed": "Ordine chiuso automaticamente",
  "purchase_order.cancel": "Ordine annullato",
  "purchase_order.share_link_created": "Link dell’ordine creato",
  "purchase_order.share_link_revoked": "Link dell’ordine revocato",
  "purchase_delivery.declared": "Consegna dichiarata",
  "purchase_delivery.accepted": "Consegna accettata",
  "purchase_delivery.disputed": "Consegna contestata",
  "purchase_delivery.dispute_rettificata": "Consegna rettificata",
  "inventory_session_open": "Inventario aperto",
  "inventory_session_close": "Inventario chiuso",
  "inventory_session_reset": "Inventario azzerato",
  "inventory_session_reopen": "Inventario riaperto",
  "inventory_purchase_take": "Valutazione acquisti iniziata",
  "inventory_purchase_finish": "Valutazione acquisti completata",
  "inventory_drafts_confirm_all": "Conteggi confermati",
  "inventory_adjustment": "Rettifica inventario registrata",
  "product_image.library_selected": "Immagine scelta dalla galleria",
  "product_image.uploaded": "Immagine caricata",
  "product.purchase_units": "Unità di acquisto aggiornate",
  "customer_link.requested": "Associazione aziende richiesta",
  "customer_link.confermata": "Associazione aziende confermata",
  "company.registered": "Azienda registrata",
  "customer_record.create": "Cliente creato",
  "customer_record.update": "Cliente aggiornato",
  "supplier_record.create": "Fornitore creato",
  "supplier_record.update": "Fornitore aggiornato",
  "supplier_record.delete": "Fornitore rimosso",
};
export function adminActionLabel(action: string): string {
  return ACTIONS[action] ?? "Azione registrata";
}

export function adminCompanyIds(memberships: readonly { companyId: string; roles: readonly string[] }[], selected?: string): string[] {
  return memberships.filter((row) => row.roles.includes("amministratore") && (!selected || row.companyId === selected)).map((row) => row.companyId);
}